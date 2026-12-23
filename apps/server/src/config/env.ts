import dotenv from 'dotenv';

dotenv.config({ path: '../../.env' });
dotenv.config();

export interface ServerConfig {
  port: number;
  nodeEnv: string;
  jwtAccessSecret: string;
  jwtRefreshSecret: string;
  accessTokenTtlSeconds: number;
  refreshTokenTtlDays: number;
  corsOrigin: string;
  googleClientId: string | null;
}

export function loadConfig(): ServerConfig {
  const nodeEnv = process.env.NODE_ENV ?? 'development';
  const accessSecret = process.env.JWT_ACCESS_SECRET;
  const refreshSecret = process.env.JWT_REFRESH_SECRET;

  if (nodeEnv === 'production' && (!accessSecret || !refreshSecret)) {
    throw new Error(
      'JWT_ACCESS_SECRET and JWT_REFRESH_SECRET must be set in production'
    );
  }

  return {
    port: Number(process.env.PORT ?? 4000),
    nodeEnv,
    jwtAccessSecret: accessSecret || 'dev-only-access-secret-change-me',
    jwtRefreshSecret: refreshSecret || 'dev-only-refresh-secret-change-me',
    accessTokenTtlSeconds: Number(
      process.env.ACCESS_TOKEN_TTL_SECONDS ?? 15 * 60
    ),
    refreshTokenTtlDays: Number(process.env.REFRESH_TOKEN_TTL_DAYS ?? 30),
    corsOrigin: process.env.CORS_ORIGIN ?? '*',
    googleClientId: process.env.GOOGLE_CLIENT_ID || null,
  };
}
