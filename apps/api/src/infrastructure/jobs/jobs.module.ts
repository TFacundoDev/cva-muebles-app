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
 * Scheduled background maintenance service.
 *
 * @remarks
 * Cron handlers only execute when `RUN_JOBS=true` so standby replicas do not
 * duplicate scheduled work.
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
   * Queries the database every 3 days at 09:00 UTC to prevent Supabase free-tier auto-pausing.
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

  /** Runs the weekly database backup every Sunday at 06:00 UTC. */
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
   * Exports all tables to a gzipped JSON archive in private backup storage and prunes older snapshots.
   *
   * @remarks
   * Restorable via `pnpm db:restore`.
   *
   * @returns Storage key of the created backup, or `null` if backup storage is disabled.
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

/** Operational controller exposing health check and manual backup endpoints. */
@Controller()
export class OpsController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jobs: JobsService,
  ) {}

  /**
   * Checks database connectivity for platform health probes and uptime monitoring.
   *
   * @param res - Express response used to set HTTP 200 or 503 status.
   * @returns Health status and database reachability flag.
   */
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

  /**
   * Triggers an immediate database backup from the owner admin panel.
   *
   * @returns Object containing the created backup key, or `null` if backups are disabled.
   */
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
