import { PrismaClient } from '@prisma/client';
import { createApp } from './app';
import { loadConfig } from './config/env';
import { PrismaAuthRepository } from './repositories/authRepository';
import { PrismaSyncRepository } from './repositories/syncRepository';

async function main() {
  const config = loadConfig();
  const prisma = new PrismaClient();
  await prisma.$connect();

  const authRepo = new PrismaAuthRepository(prisma);
  const syncRepo = new PrismaSyncRepository(prisma);
  const app = createApp({ config, authRepo, syncRepo });

  const server = app.listen(config.port, () => {
    console.log(`Routinely API listening on port ${config.port}`);
  });

  const shutdown = async () => {
    server.close();
    await prisma.$disconnect();
    process.exit(0);
  };

  process.on('SIGINT', () => void shutdown());
  process.on('SIGTERM', () => void shutdown());
}

main().catch((err) => {
  console.error('Failed to start Routinely API:', err);
  process.exit(1);
});
