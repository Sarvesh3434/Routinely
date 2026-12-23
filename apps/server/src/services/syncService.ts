import type { SyncPushRequest } from '@routinely/shared';
import type { SyncRepository } from '../repositories/syncRepository';

export class SyncService {
  constructor(private readonly syncRepo: SyncRepository) {}

  push(userId: string, body: SyncPushRequest) {
    return this.syncRepo.processPushOperations(userId, body.operations);
  }

  pull(userId: string, since: string | null) {
    return this.syncRepo.pullChangesSince(userId, since);
  }
}
