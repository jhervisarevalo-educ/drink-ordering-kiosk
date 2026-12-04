// src/app/bootstrap.ts
import { StorageError, toStorageError } from '../db/errors';
import { migrate } from '../db/migrations';
import { seedMenuIfEmpty } from '../db/seed/menuSeed';
import { seedStaffIfEmpty } from '../db/seed/staffSeed';
import {
  closeDatabase,
  openDatabase,
  type OpenResult,
  type StorageMode,
} from '../db/sqlite';
import {
  createMockServices,
  createRealServices,
  type AppServices,
} from './services';

export type BootstrapResult =
  | {
      ok: true;
      services: AppServices;
      persistenceOk: boolean;
      mode: 'kvvfs' | 'memory' | 'mock';
    }
  | {
      ok: false;
      error: StorageError;
    };

export interface BootstrapOptions {
  useMocks?: boolean;
  storageMode?: StorageMode;
  openDb?: (mode: StorageMode) => Promise<OpenResult>;
}

export async function bootstrap(
  options: BootstrapOptions = {},
): Promise<BootstrapResult> {
  const useMocks =
    options.useMocks ?? import.meta.env.VITE_USE_MOCKS === 'true';

  if (useMocks) {
    return {
      ok: true,
      services: createMockServices(),
      persistenceOk: true,
      mode: 'mock',
    };
  }

  const mode: StorageMode = options.storageMode ?? 'kvvfs';
  const open = options.openDb ?? openDatabase;

  try {
    const { db, persistenceOk } = await open(mode);
    migrate(db);
    seedMenuIfEmpty(db);
    await seedStaffIfEmpty(db);

    const services = createRealServices(db);
    return {
      ok: true,
      services,
      persistenceOk,
      mode,
    };
  } catch (error) {
    try {
      closeDatabase();
    } catch {
      // Preserve the original startup error.
    }
    return {
      ok: false,
      error: toStorageError(error),
    };
  }
}
