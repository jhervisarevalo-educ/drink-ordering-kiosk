## D1: UI Framework and Routing
- React 19 + `react-router-dom` (`HashRouter`) for the UI layer only.
- All domain, data, auth, and persistence layers remain plain TypeScript.
- `HashRouter` is used so the static `vite build` output works on any static host without server rewrite rules.

## D2: Pinned SQLite WASM Version & Supporting Dependencies
- `@sqlite.org/sqlite-wasm` is pinned exactly to `3.54.1-build1` (no `^` or `~`) in `package.json`, per `SPIKE_REPORT.md` and Risk T-11.
- `qrcode` (plus `@types/qrcode`) is added per Section 3.2 & Risk S-01 so the Customer **CLAIM FOOD** panel renders order-code QR codes completely offline with no external image/API calls.

## D3: Resolved Open Items (Section 16.3 Defaults)
- **G-03 (Menu):** Use the 7-category Fruitas menu seeded in `src/db/seed/menuSeed.ts` (*One-Fruit Shakes*, *Two-Fruit Shakes*, *Seasonal Fruit Specials*, *Four Seasons*, *Dessert Shakes*, *Coco Specials*, *Fresh Fruit Juices*).
- **G-07 (Login/Logout UI):** Minimal page and logout control reusing the Kitchen frame styling.
- **G-09 (Ticket header colors):** Red = unchecked lines remain; green = all lines checked and ready to confirm.
- **G-10 (QR code):** Visual claim token encoding the order code; the **Collect** button completes the order.
- **G-15 (Start new order):** Not included in MVP; sample orders come from the staff demo tool.
- **PRODUCT/QTY panel:** Displays total quantity across `PREPARING` orders.
- **Demo environment:** `localhost` only (secure context for Web Crypto PBKDF2), single browser tab, normal profile.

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


## D5: PBKDF2-HMAC-SHA-256 Iteration Count Benchmark (K1 / T-08)
- Kept the OWASP recommended minimum of `600_000` iterations (`DEFAULT_KDF_ITERATIONS` in `src/auth/passwordHasher.ts`).
- Benchmarked via `src/auth/passwordHasher.test.ts` on Linux (Node 24 Web Crypto): **86 ms** per hash — well within interactive login UX limits, so no reduction is needed.
- Iteration count is stored per user in `staff_users.kdf_iterations` so future adjustments remain backward-compatible.
