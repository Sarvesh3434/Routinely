import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import type { ServerConfig } from './config/env';
import { AuthController } from './controllers/authController';
import { errorHandler } from './middleware/auth';
import { generalRateLimiter } from './middleware/rateLimit';
import type { AuthRepository } from './repositories/authRepository';
import { createAuthRouter } from './routes/authRoutes';
import { createHealthRouter } from './routes/healthRoutes';
import { AuthService } from './services/authService';

export function createApp(options: {
  config: ServerConfig;
  authRepo: AuthRepository;
  disableRateLimit?: boolean;
}) {
  const app = express();

  app.use(helmet());
  app.use(
    cors({
      origin: options.config.corsOrigin === '*' ? true : options.config.corsOrigin,
      credentials: true,
    })
  );
  app.use(express.json({ limit: '1mb' }));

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

  app.use(errorHandler);
  return app;
}
