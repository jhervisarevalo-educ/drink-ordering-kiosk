## D1: UI Framework and Routing
- React 19 + `react-router-dom` (`HashRouter`) for the UI layer only.
- All domain, data, auth, and persistence layers remain plain TypeScript.
- `HashRouter` is used so the static `vite build` output works on any static host without server rewrite rules.

## D2: Pinned SQLite WASM Version & Supporting Dependencies
- `@sqlite.org/sqlite-wasm` is pinned exactly to `3.54.1-build1` (no `^` or `~`) in `package.json`, per `SPIKE_REPORT.md` and Risk T-11.
- `qrcode` (plus `@types/qrcode`) is added per Section 3.2 & Risk S-01 so the Customer **CLAIM DRINK** panel renders order-code QR codes completely offline with no external image/API calls.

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

## D6: Menu Pricing & Order Totals (Migration 002, Supersedes G-05 / A-01)
- Added append-only migration `src/db/migrations/002_add_prices.ts` (`PRAGMA user_version = 2`), adding `menu_items.price_cents` and `order_items.unit_price_cents` (`INTEGER NOT NULL DEFAULT 0 CHECK (... >= 0)`).
- Prices are stored and exchanged in **integer centavos (PHP)** (e.g., `9900` = `₱99.00`) with shared helpers (`formatPrice`, `calculateLineTotalCents`, `calculateOrderTotalCents`) in `src/shared/utils/price.ts`.
- Uses a single base-size price per Fruitas menu item (keeping the no-customization MVP scope): Shakes & Four Seasons `₱99.00` (Medium), Dessert Shakes `₱119.00` (Large), Coco Specials `₱95.00` (500ml), Fresh Fruit Juices `₱85.00` (500ml).
- `order_items.unit_price_cents` is snapshotted from `menu_items.price_cents` on insert so existing orders preserve historical prices; `OrderLine.lineTotalCents` and `Order.totalCents` are computed on read.
- `seedMenuIfEmpty` automatically backfills missing `price_cents` and v1 `order_items.unit_price_cents` (where `0`) for existing `kvvfs` browser databases.

## D7: Optional Local Wi-Fi QR Claim Relay (`vite/claimRelayPlugin.ts`)
- During `npm run dev`, a lightweight Vite dev-server plugin (`server.host: true`) exposes `/api/claim-relay/info`, `/api/claim-relay/serving`, `/api/claim-relay/events` (SSE), and `/claim/:code` so scanning the **CLAIM DRINK** QR code with a smartphone on the same Wi-Fi immediately triggers `customerOrderService.collect()` on the kiosk (`READY` → `PICKED_UP` via `orderWorkflow.ts`).
- The kiosk itself continues to run on `http://localhost:5173` (preserving Web Crypto PBKDF2 and SQLite `kvvfs`), while static builds gracefully fall back to encoding the plain order code with the manual **Collect Drink** button.

## D8: Kitchen Cancel & Customer Thermal Receipt
- Kitchen tickets in `PREPARING` expose a `cancel order` button (`kitchenService.cancel()` → `orderWorkflow.applyEvent(orderId, 'cancel')`, transitioning `PREPARING` → `CANCELLED`).
- Confirming a customer order (`ORDERING` → `PREPARING`) renders and downloads a 100% offline black-and-white thermal receipt PNG (`src/features/customer/receiptImage.ts`) showing the order code, itemized PHP amounts, and order total, then hands off ready orders to the FIFO **CLAIM DRINK** QR queue (`useClaimQueue.ts`).
