import type { Response } from 'express';
import type { AuthenticatedRequest } from '../middleware/auth';
import { SyncService } from '../services/syncService';

export class SyncController {
  constructor(private readonly syncService: SyncService) {}

  push = async (req: AuthenticatedRequest, res: Response) => {
    const result = await this.syncService.push(req.auth!.userId, req.body);
    res.status(200).json(result);
  };

  pull = async (req: AuthenticatedRequest, res: Response) => {
    const since =
      typeof req.query.since === 'string' && req.query.since.length > 0
        ? req.query.since
        : null;
    const result = await this.syncService.pull(req.auth!.userId, since);
    res.status(200).json(result);
  };
}
