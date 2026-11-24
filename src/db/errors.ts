// src/db/errors.ts 

export type StorageErrorKind = 'constraint' | 'full' | 'unavailable' | 'other';

// Primary SQLITE result codes (sqlite.org/rescode.hthml)
// Extended codes keep the primary code in the low 8 bits, so mask with 0xff
const SQLITE_BUSY       = 5;
const SQLITE_READONLY   = 8;
const SQLITE_IOERR      = 10;
const SQLITE_FULL       = 13;
const SQLITE_CANTOPEN   = 14;
const SQLITE_CONSTRAINT = 19;

// Extended code for a UNIQUE violation (19 | 8 << 8)
export const SQLITE_CONSTRAINT_UNIQUE = 2067;

// names of DOMExceptions thrown by localStorage.
// Firefox uses different name for quota error
const QUOTA_NAMES = new Set(['QuotaExceededError', 'NS_ERROR_DOM_QUOTA_REACHED']);

const MESSAGES: Record<StorageErrorKind, string> = {
  constraint:  'A database rule was violated.',
  full:        'Browser storage is full.',
  unavailable: 'Could not access browser storage. It may be full, blocked, or temporarily unavailable.',
  other:       'Unexpected database error.',
};

export class StorageError extends Error {
  readonly kind: StorageErrorKind;
  readonly resultCode: number | null;

  constructor(
    kind:       StorageErrorKind,
    resultCode: number | null = null,
    cause?:     unknown,
  ) {
    super(MESSAGES[kind], { cause });
    this.name = 'StorageError';
    this.kind = kind;
    this.resultCode = resultCode;
  }
}

// Duck-typed: this file never imports the WASM, so it works in Vitest without loading anything.
function readResultCode(e: unknown): number | null {
  if(typeof e === 'object' && e !== null && 'resultCode' in e) {
    const code = (e as { resultCode: unknown }).resultCode;
    return typeof code === 'number' ? code : null;
  }
  return null;
}

function readName(e: unknown): string | null {
  if(typeof e === 'object' && e !== null && 'name' in e) {
    const name = (e as { name: unknown }).name;
    return typeof name === 'string' ? name : null;
  }
  return null;
}

function kindForPrimaryCode(primary: number): StorageErrorKind {
  switch(primary) {
    case SQLITE_CONSTRAINT:
      return 'constraint';
    case SQLITE_FULL:
      return 'full';
    case SQLITE_IOERR:
    case SQLITE_CANTOPEN:
    case SQLITE_READONLY:
    case SQLITE_BUSY:
      return 'unavailable';
    default:
      return 'other'; // includes CORRUPT and NOTADB 
  }
}

export function toStorageError(e: unknown): StorageError {
  if (e instanceof StorageError) return e; // never double-wrap

  const code = readResultCode(e);
  if(code !== null) {
    return new StorageError(kindForPrimaryCode(code & 0xff), code, e);
  }

  const name = readName(e);
  if(name !== null && QUOTA_NAMES.has(name)) {
    return new StorageError('full', null, e);
  }
  if(name === 'SecurityError') {
    return new StorageError('unavailable', null, e);
  }

  return new StorageError('other', null, e);
}

export function isUniqueViolation(e: unknown): boolean {
  return e instanceof StorageError && e.resultCode === SQLITE_CONSTRAINT_UNIQUE;
}

// Boundary policy: constraint errors are expected and handled where they happen
export function isFatalStorageError(e: StorageError): boolean {
  return e.kind !== 'constraint';
}
