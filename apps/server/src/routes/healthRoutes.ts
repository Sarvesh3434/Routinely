import { Router } from 'express';

export function createHealthRouter(): Router {
  const router = Router();
  router.get('/', (_req, res) => {
    res.status(200).json({
      status: 'ok',
      service: 'routinely-api',
      timestamp: new Date().toISOString(),
    });
  });
  return router;
}
