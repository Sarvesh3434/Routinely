import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import type { ServerConfig } from './config/env';
import { AuthController } from './controllers/authController';
import { SyncController } from './controllers/syncController';
import { errorHandler } from './middleware/auth';
import { generalRateLimiter } from './middleware/rateLimit';
import type { AuthRepository } from './repositories/authRepository';
import type { SyncRepository } from './repositories/syncRepository';
import { createAuthRouter } from './routes/authRoutes';
import { createHealthRouter } from './routes/healthRoutes';
import { createSyncRouter } from './routes/syncRoutes';
import { AuthService } from './services/authService';
import { SyncService } from './services/syncService';

export function createApp(options: {
  config: ServerConfig;
  authRepo: AuthRepository;
  syncRepo?: SyncRepository;
  disableRateLimit?: boolean;
}) {
  const app = express();

  app.use(
    helmet({
      // Allow cross-origin fetches from Expo Web (which sets COEP: credentialless for SQLite WASM)
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    })
  );
  app.use(
    cors({
      origin: options.config.corsOrigin === '*' ? true : options.config.corsOrigin,
      credentials: true,
    })
  );
  app.use(express.json({ limit: '2mb' }));

  if (!options.disableRateLimit) {
    app.use(generalRateLimiter);
  }

  const authService = new AuthService(options.authRepo, options.config);
  const authController = new AuthController(authService);

  app.use('/api/v1/health', createHealthRouter());
  app.use(
    '/api/v1/auth',
    createAuthRouter(
      authController,
      options.config.jwtAccessSecret,
      !options.disableRateLimit
    )
  );

  if (options.syncRepo) {
    const syncService = new SyncService(options.syncRepo);
    const syncController = new SyncController(syncService);
    app.use(
      '/api/v1/sync',
      createSyncRouter(syncController, options.config.jwtAccessSecret)
    );
  }

  app.use(errorHandler);
  return app;
}
