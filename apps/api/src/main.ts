import 'reflect-metadata';
import { resolve } from 'node:path';
import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import express from 'express';
import helmet from 'helmet';
import { AppModule } from './app.module.js';
import { AppConfig, corsOrigins } from './config/app-config.js';

/**
 * Bootstraps the NestJS HTTP server with security headers, CORS, optional
 * local file serving in dev mode, and graceful shutdown hooks.
 */
async function bootstrap(): Promise<void> {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);
  const { env } = app.get(AppConfig);

  // Behind Fly/Render proxy so the rate limiter sees the real client IP.
  app.set('trust proxy', 1);
  // Photos and models are served to a different origin (the web frontend).
  app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
  app.enableCors({
    origin: corsOrigins(env),
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'],
  });

  if (env.STORAGE_DRIVER === 'local') {
    // Development only: the API accepts uploads and serves files from disk.
    app.use('/storage/local/upload', express.raw({ type: () => true, limit: '110mb' }));
    app.use('/files', express.static(resolve(env.STORAGE_LOCAL_DIR), { maxAge: '1h' }));
  }

  app.enableShutdownHooks();
  await app.listen(env.PORT, '0.0.0.0');
  new Logger('Inicio').log(
    `API en el puerto ${env.PORT} · login: ${env.AUTH_MODE} · archivos: ${env.STORAGE_DRIVER} · tareas: ${env.RUN_JOBS ? 'sí' : 'no'}`,
  );
}

await bootstrap();
