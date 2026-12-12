import express, { type Express } from 'express';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import { pinoHttp } from 'pino-http';
import type { Logger } from 'pino';
import type { Env } from './config/env';
import type { Db } from './lib/prisma';
import { errorHandler } from './middleware/errorHandler';
import { createHealthRouter } from './modules/health/health.router';
import { AppError } from './lib/errors';

export interface AppDeps {
  env: Env;
  prisma: Db;
  logger: Logger;
  version?: string;
}

export function createApp({ env, prisma, logger, version = '0.1.0' }: AppDeps): Express {
  const app = express();

  app.set('trust proxy', 1);
  app.use(helmet());
  app.use(
    pinoHttp({
      logger,
      autoLogging: env.NODE_ENV !== 'test',
    }),
  );
  app.use(express.json({ limit: '1mb' }));
  app.use(cookieParser());

  // Development CORS when Vite runs on a separate port
  if (env.NODE_ENV === 'development') {
    app.use((req, res, next) => {
      res.header('Access-Control-Allow-Origin', env.WEB_ORIGIN);
      res.header('Access-Control-Allow-Credentials', 'true');
      res.header('Access-Control-Allow-Headers', 'Content-Type, X-CSRF-Token');
      res.header('Access-Control-Allow-Methods', 'GET, POST, PATCH, DELETE, OPTIONS');
      if (req.method === 'OPTIONS') {
        res.sendStatus(204);
        return;
      }
      next();
    });
  }

  app.use('/api/v1/health', createHealthRouter(prisma, version));

  app.use('/api/v1', (_req, _res, next) => {
    next(new AppError('NOT_FOUND'));
  });

  app.use(errorHandler);
  return app;
}
