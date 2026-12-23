import { Router } from 'express';
import { syncPushRequestSchema } from '@routinely/shared';
import { SyncController } from '../controllers/syncController';
import { requireAuth, validateBody } from '../middleware/auth';

export function createSyncRouter(
  controller: SyncController,
  jwtAccessSecret: string
): Router {
  const router = Router();
  router.use(requireAuth(jwtAccessSecret));

  router.post(
    '/push',
    validateBody(syncPushRequestSchema),
    controller.push
  );
  router.get('/pull', controller.pull);

  return router;
}
