import { Controller, Get, HttpCode, HttpStatus, Injectable, Logger, Module, Post, Res, UseGuards } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { SkipThrottle } from '@nestjs/throttler';
import type { Response } from 'express';
import { AppConfig } from '../../config/app-config.js';
import { AuthGuard, OwnerGuard } from '../../modules/auth/auth.guard.js';
import { exportBackup, packBackup } from '../backup/backup.js';
import { PrismaService } from '../database/prisma.service.js';
import { BackupStorage } from '../storage/file-storage.port.js';

const BACKUPS_TO_KEEP = 8;

/**
 * Scheduled jobs. Run inside the API only when RUN_JOBS=true:
 * set to false on the standby server (Render) so jobs do not run twice.
 */
@Injectable()
export class JobsService {
  private readonly logger = new Logger(JobsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly backups: BackupStorage,
    private readonly config: AppConfig,
  ) {}

  /**
   * Supabase pauses free projects after 7 days of inactivity.
   * One query every 3 days (at 09:00 UTC) prevents that.
   */
  @Cron('0 9 */3 * *')
  async keepDatabaseAwake(): Promise<void> {
    if (!this.config.env.RUN_JOBS) return;
    try {
      const products = await this.prisma.product.count();
      this.logger.log(`Ping a la base: ${products} productos`);
    } catch (error) {
      this.logger.error(`Falló el ping a la base: ${(error as Error).message}`);
    }
  }

  /** Weekly backup: Sundays at 06:00 UTC. */
  @Cron('0 6 * * 0')
  async weeklyBackup(): Promise<void> {
    if (!this.config.env.RUN_JOBS) return;
    try {
      await this.backupNow();
    } catch (error) {
      this.logger.error(`Falló el backup: ${(error as Error).message}`);
    }
  }

  /**
   * Exports all tables to a gzipped JSON file and saves it to private storage.
   * Replaces the automated backups Supabase only includes on paid plans.
   * Restored via "pnpm db:restore". Returns the file key, or null if backups are disabled.
   */
  async backupNow(): Promise<string | null> {
    if (!this.backups.enabled) {
      this.logger.warn('Backups apagados: falta configurar R2_BACKUP_BUCKET');
      return null;
    }
    const dump = await exportBackup(this.prisma);
    const key = `backups/cva-${dump.createdAt.replace(/[:.]/g, '-')}.json.gz`;
    await this.backups.write(key, await packBackup(dump), 'application/gzip');

    // Keep only the latest backups: names include the timestamp, so lexical sort works.
    const existing = (await this.backups.list('backups/')).sort();
    for (const old of existing.slice(0, Math.max(0, existing.length - BACKUPS_TO_KEEP))) {
      await this.backups.remove(old);
    }
    this.logger.log(`Backup guardado: ${key}`);
    return key;
  }
}

@Controller()
export class OpsController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jobs: JobsService,
  ) {}

  /** Health check endpoint for Fly, Render, and uptime monitoring. */
  @Get('health')
  @SkipThrottle()
  async health(
    @Res({ passthrough: true }) res: Response,
  ): Promise<{ status: 'ok' | 'degraded'; database: boolean }> {
    let database = true;
    try {
      await this.prisma.$queryRaw`SELECT 1`;
    } catch {
      database = false;
    }
    res.status(database ? HttpStatus.OK : HttpStatus.SERVICE_UNAVAILABLE);
    return { status: database ? 'ok' : 'degraded', database };
  }

  /** Manual backup trigger from the admin panel. */
  @Post('admin/backup')
  @HttpCode(200)
  @UseGuards(AuthGuard, OwnerGuard)
  async backup(): Promise<{ file: string | null }> {
    return { file: await this.jobs.backupNow() };
  }
}

@Module({
  controllers: [OpsController],
  providers: [JobsService],
})
export class JobsModule {}
