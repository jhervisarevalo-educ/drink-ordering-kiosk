## D4: Storage failures on kvvfs (T-04 / DB-12)
- Verified in-browser (Firefox, localhost:5173): a localStorage quota failure
  surfaces as SQLITE_IOERR (10) on COMMIT, mapped to kind 'unavailable'.
- The original QuotaExceededError is not reachable from the thrown error, so
  "full" cannot be distinguished from "blocked" via error codes.
  The 'unavailable' message covers both.
- transaction() rolls back cleanly: no partial rows, integrity_check 'ok',
  and the connection accepts writes afterwards (Retry is viable).
- SQLite auto-rolls back after the failed COMMIT, so the explicit ROLLBACK
  fails ("no transaction is active"). The original error kind is preserved.
