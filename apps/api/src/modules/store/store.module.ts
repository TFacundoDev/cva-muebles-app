import { Body, Controller, Delete, Get, HttpCode, Injectable, Module, Patch, Post, UseGuards } from '@nestjs/common';
import {
  CACHE_TAGS,
  DEFAULT_SETTINGS,
  type MeDto,
  type RegisterFile,
  registerFileSchema,
  type SettingsUpdate,
  settingsUpdateSchema,
  type StoreSettings,
  type StoreSettingsDto,
  type UploadRequest,
  uploadRequestSchema,
  type UploadTicketDto,
} from '@cva/shared';
import { SkipThrottle, Throttle } from '@nestjs/throttler';
import { ZodPipe } from '../../common/zod.pipe.js';
import { PrismaService } from '../../infrastructure/database/prisma.service.js';
import { WebCacheService } from '../../infrastructure/web-cache/web-cache.service.js';
import { AuthGuard, CurrentUser, OwnerGuard } from '../auth/auth.guard.js';
import { MediaModule } from '../media/media.module.js';
import { MediaService } from '../media/media.service.js';

// Kept beside the settings but out of their schema: only a processed upload can set it.
const LOGO_KEY = 'logoPath';
const LOGO_MAX_SIDE = 512;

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

/** Service managing public storefront configuration such as logo, address, hours, map, and WhatsApp. */
@Injectable()
export class StoreService {
  constructor(
    private readonly repository: StoreRepository,
    private readonly webCache: WebCacheService,
    private readonly media: MediaService,
  ) {}

  /**
   * Returns store settings merged with default fallback values, plus the logo URL.
   *
   * @returns Complete store settings object.
   */
  async get(): Promise<StoreSettingsDto> {
    const stored = await this.repository.all();
    const settings: StoreSettingsDto = {
      ...DEFAULT_SETTINGS,
      logoUrl: stored[LOGO_KEY] ? await this.media.readUrl(stored[LOGO_KEY]) : null,
    };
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
  async update(changes: SettingsUpdate): Promise<StoreSettingsDto> {
    const entries = Object.entries(changes).filter(([, value]) => value !== undefined);
    if (entries.length) await this.repository.saveMany(Object.fromEntries(entries) as Record<string, string>);
    this.webCache.revalidate(CACHE_TAGS.settings);
    return this.get();
  }

  /**
   * Issues a signed upload URL for a new store logo.
   *
   * @param user - Authenticated owner.
   * @param request - Image upload request metadata.
   * @returns Presigned upload ticket.
   */
  createLogoUpload(user: MeDto, request: UploadRequest): Promise<UploadTicketDto> {
    return this.media.createImageUpload(user, request);
  }

  /**
   * Processes an uploaded logo, keeping its proportions and transparency, and replaces the previous one.
   *
   * @param user - Authenticated owner.
   * @param input - Uploaded temporary key.
   * @returns Updated store settings object.
   */
  async setLogo(user: MeDto, input: RegisterFile): Promise<StoreSettingsDto> {
    const path = await this.media.ingestImage(user, input.key, 'store', { maxSide: LOGO_MAX_SIDE });
    try {
      await this.replaceLogo(path);
    } catch (error) {
      await this.media.removeFile(path);
      throw error;
    }
    return this.get();
  }

  /**
   * Goes back to the default mark and deletes the stored logo.
   *
   * @returns Updated store settings object.
   */
  async removeLogo(): Promise<StoreSettingsDto> {
    await this.replaceLogo('');
    return this.get();
  }

  private async replaceLogo(path: string): Promise<void> {
    const previous = (await this.repository.all())[LOGO_KEY];
    await this.repository.saveMany({ [LOGO_KEY]: path });
    this.webCache.revalidate(CACHE_TAGS.settings);
    await this.media.removeFile(previous);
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
  get(): Promise<StoreSettingsDto> {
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
  update(@Body(new ZodPipe(settingsUpdateSchema)) body: SettingsUpdate): Promise<StoreSettingsDto> {
    return this.service.update(body);
  }

  /**
   * Issues a signed upload URL for a new store logo.
   *
   * @param user - Authenticated owner.
   * @param body - Validated image upload request.
   * @returns Presigned upload ticket.
   */
  @Post('admin/settings/logo/upload-url')
  @UseGuards(AuthGuard, OwnerGuard)
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  uploadLogoUrl(
    @CurrentUser() user: MeDto,
    @Body(new ZodPipe(uploadRequestSchema)) body: UploadRequest,
  ): Promise<UploadTicketDto> {
    return this.service.createLogoUpload(user, body);
  }

  /**
   * Sets an uploaded image as the store logo.
   *
   * @param user - Authenticated owner.
   * @param body - Uploaded temporary key.
   * @returns Updated store settings object.
   */
  @Post('admin/settings/logo')
  @HttpCode(200)
  @UseGuards(AuthGuard, OwnerGuard)
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  setLogo(
    @CurrentUser() user: MeDto,
    @Body(new ZodPipe(registerFileSchema)) body: RegisterFile,
  ): Promise<StoreSettingsDto> {
    return this.service.setLogo(user, body);
  }

  /**
   * Removes the store logo.
   *
   * @returns Updated store settings object.
   */
  @Delete('admin/settings/logo')
  @UseGuards(AuthGuard, OwnerGuard)
  removeLogo(): Promise<StoreSettingsDto> {
    return this.service.removeLogo();
  }
}

@Module({
  imports: [MediaModule],
  controllers: [StoreController],
  providers: [StoreRepository, StoreService],
  exports: [StoreService],
})
export class StoreModule {}
