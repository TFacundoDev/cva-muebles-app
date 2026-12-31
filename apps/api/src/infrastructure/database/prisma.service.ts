import { Global, Injectable, Module, type OnModuleDestroy, type OnModuleInit } from '@nestjs/common';
import { PrismaPg } from '@prisma/adapter-pg';
import { AppConfig } from '../../config/app-config.js';
import { PrismaClient } from '../../generated/prisma/client.js';

/**
 * Injectable Prisma client configured for PostgreSQL via `@prisma/adapter-pg`.
 *
 * @remarks
 * Used directly by repositories without an intermediate port because the
 * database engine is fixed to PostgreSQL.
 */
@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit, OnModuleDestroy {
  constructor(config: AppConfig) {
    super({
      adapter: new PrismaPg({
        connectionString: config.env.DATABASE_URL,
        // Supabase's pooler uses a custom certificate: encrypt without validating the chain.
        ssl: config.env.DATABASE_SSL ? { rejectUnauthorized: false } : undefined,
        max: 5, // Supabase free tier has a low connection limit
      }),
    });
  }

  /** Connects the Prisma client when the NestJS module initializes. */
  async onModuleInit(): Promise<void> {
    await this.$connect();
  }

  /** Gracefully closes database connections on module shutdown. */
  async onModuleDestroy(): Promise<void> {
    await this.$disconnect();
  }
}

@Global()
@Module({ providers: [PrismaService], exports: [PrismaService] })
export class DatabaseModule {}
