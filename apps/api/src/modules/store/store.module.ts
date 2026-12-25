import { Body, Controller, Get, Injectable, Module, Patch, UseGuards } from '@nestjs/common';
import {
  CACHE_TAGS,
  DEFAULT_SETTINGS,
  type SettingsUpdate,
  settingsUpdateSchema,
  type StoreSettings,
} from '@cva/shared';
import { SkipThrottle } from '@nestjs/throttler';
import { ZodPipe } from '../../common/zod.pipe.js';
import { PrismaService } from '../../infrastructure/database/prisma.service.js';
import { WebCacheService } from '../../infrastructure/web-cache/web-cache.service.js';
import { AuthGuard, OwnerGuard } from '../auth/auth.guard.js';

/** Repository encapsulating Prisma key-value persistence for store settings. */
@Injectable()
export class StoreRepository {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Loads all stored setting entries as a key-value map.
   *
   * @returns Record mapping setting keys to stored string values.
   */
  async all(): Promise<Record<string, string>> {
    const rows = await this.prisma.setting.findMany();
    return Object.fromEntries(rows.map((row) => [row.key, row.value]));
  }

  /**
   * Upserts multiple setting entries in a single database transaction.
   *
   * @param values - Key-value pairs to save.
   */
  async saveMany(values: Record<string, string>): Promise<void> {
    await this.prisma.$transaction(
      Object.entries(values).map(([key, value]) =>
        this.prisma.setting.upsert({ where: { key }, create: { key, value }, update: { value } }),
      ),
    );
  }
}

/** Service managing public storefront configuration such as address, hours, map, and WhatsApp. */
@Injectable()
export class StoreService {
  constructor(
    private readonly repository: StoreRepository,
    private readonly webCache: WebCacheService,
  ) {}

  /**
   * Returns store settings merged with default fallback values.
   *
   * @returns Complete store settings object.
   */
  async get(): Promise<StoreSettings> {
    const stored = await this.repository.all();
    const settings = { ...DEFAULT_SETTINGS };
    for (const key of Object.keys(DEFAULT_SETTINGS) as (keyof StoreSettings)[]) {
      if (stored[key] !== undefined) settings[key] = stored[key];
    }
    return settings;
  }

  /**
   * Persists partial store setting updates and revalidates the settings cache.
   *
   * @param changes - Partial settings object; `undefined` fields are ignored.
   * @returns Updated store settings object.
   */
  async update(changes: SettingsUpdate): Promise<StoreSettings> {
    const entries = Object.entries(changes).filter(([, value]) => value !== undefined);
    if (entries.length) await this.repository.saveMany(Object.fromEntries(entries) as Record<string, string>);
    this.webCache.revalidate(CACHE_TAGS.settings);
    return this.get();
  }
}

/** Controller exposing public store settings reads and owner-only updates. */
@Controller()
export class StoreController {
  constructor(private readonly service: StoreService) {}

  /**
   * Returns public store settings for the storefront.
   *
   * @returns Store settings object.
   */
  @Get('settings/public')
  @SkipThrottle()
  get(): Promise<StoreSettings> {
    return this.service.get();
  }

  /**
   * Updates store settings from the owner admin panel.
   *
   * @param body - Validated partial settings update payload.
   * @returns Updated store settings object.
   */
  @Patch('admin/settings')
  @UseGuards(AuthGuard, OwnerGuard)
  update(@Body(new ZodPipe(settingsUpdateSchema)) body: SettingsUpdate): Promise<StoreSettings> {
    return this.service.update(body);
  }
}

@Module({
  controllers: [StoreController],
  providers: [StoreRepository, StoreService],
  exports: [StoreService],
})
export class StoreModule {}
