# DFA-Based Drink Ordering Kiosk

A browser-only, two-sided drink ordering kiosk built for **Automata Theory and Formal Language (CS205-2)**.

- **Built by:** [@jhervisarevalo-educ](https://github.com/jhervisarevalo-educ) and [@larusu](https://github.com/Larusu)
- **Repository:** [github.com/jhervisarevalo-educ/food-ordering-kiosk](https://github.com/jhervisarevalo-educ/food-ordering-kiosk) *(contains the complete Git history, commit log, and internal design docs alongside the source code)*

The **Customer Kiosk** lets customers browse a 7-category, 40-item Fruitas-inspired drink menu with PHP pricing, view product details, manage a persistent cart, confirm or cancel draft orders, download a black-and-white thermal receipt PNG, monitor live *Preparing* and *Now Serving* boards, and collect ready orders via a FIFO **CLAIM DRINK** offline QR queue (with optional local Wi-Fi smartphone QR claim relay during development).

The **Kitchen Board** (protected by local staff login) displays incoming `PREPARING` tickets oldest-first with live elapsed timers, per-item prep checkboxes (red → green header), aggregated **PRODUCT / QTY** totals, order approval (`confirm`) and cancellation (`cancel order`), plus staff demo utilities (**Load Samples** and **Reset DB**).

Every order state transition is strictly governed by a **Deterministic Finite Automaton (DFA)**, and all application data persists locally in **SQLite (WASM)** backed by `kvvfs` (`window.localStorage`) — with **no backend server** required.

---

## Screenshots

### Landing Screen (`/#/`)
![Landing Screen](screenshots/01-landing.png)

### Customer Kiosk — Menu, Live Status Board & FIFO Claim QR (`/#/customer`)
![Customer Kiosk Menu](screenshots/02-customer-menu.png)

### Customer Cart — Line Subtotals, Order Total & DFA Actions
![Customer Cart](screenshots/03-customer-cart.png)

### Order Confirmed & Downloadable Thermal Receipt
![Order Confirmed Receipt](screenshots/04-order-receipt.png)

### Kitchen Staff Login (`/#/kitchen/login`)
![Kitchen Staff Login](screenshots/05-kitchen-login.png)

### Kitchen Board — Aggregated Totals, Ticket Checklists & Controls (`/#/kitchen`)
![Kitchen Board](screenshots/06-kitchen-board.png)

---

## Core DFA Model

$$M = (Q, \Sigma, \delta, q_0, F)$$

- **States ($Q$):** `ORDERING` (initial state $q_0$), `PREPARING`, `READY`, `PICKED_UP` (sole accepting state $F = \{\text{PICKED\_UP}\}$), `CANCELLED` (non-accepting terminal state)
- **Input Alphabet ($\Sigma$):** `confirm`, `approve`, `collect`, `cancel`
- **Valid Transitions (partial $\delta: Q \times \Sigma \rightharpoonup Q$):**

| Current State ($q$) | Input ($a$) | Next State ($\delta(q, a)$) | Primary UI Control / Actor | Timestamp Recorded |
| :--- | :--- | :--- | :--- | :--- |
| `ORDERING` | `confirm` | `PREPARING` | Customer — **Confirm Order** | `confirmed_at` |
| `PREPARING` | `approve` | `READY` | Kitchen Staff — **confirm** *(all lines checked)* | `ready_at` |
| `READY` | `collect` | `PICKED_UP` | Customer — **Collect Drink** *(or Wi-Fi QR scan)* | `picked_up_at` |
| `ORDERING` | `cancel` | `CANCELLED` | Customer — **Cancel Order** | `cancelled_at` |
| `PREPARING` | `cancel` | `CANCELLED` | Kitchen Staff — **cancel order** *(also supported at service layer)* | `cancelled_at` |

```mermaid
stateDiagram-v2
    [*] --> ORDERING: Add first item
    ORDERING --> PREPARING: confirm
    ORDERING --> CANCELLED: cancel
    PREPARING --> READY: approve
    PREPARING --> CANCELLED: cancel
    READY --> PICKED_UP: collect
    PICKED_UP --> [*]
```

- All other **15** `(state, event)` pairs (including `READY + cancel`, stage-skipping, and any action on terminal states `PICKED_UP` / `CANCELLED`) are rejected with `"Action not allowed."` and leave the database completely unchanged.
- **Single-Authority Enforcement:** Pure transition rules live exclusively in `src/domain/orderDfa.ts`, and only `src/domain/orderWorkflow.ts` may call `orderRepository.updateStatus(...)` (verified by static scan test `D-12`).

---

## Database Schema (SQLite WASM · v2)

All tables run inside client-side SQLite (`@sqlite.org/sqlite-wasm`) persisted to `localStorage` via `kvvfs`, managed with append-only migrations (`PRAGMA user_version = 2`) and `PRAGMA foreign_keys = ON`:

| Table | Purpose | Key Columns |
| :--- | :--- | :--- |
| `menu_categories` | 7 drink categories for the kiosk rail & kitchen groupings | `id`, `name`, `image_path`, `sort_order` |
| `menu_items` | 40 Fruitas drink items with studio photos & PHP pricing | `id`, `category_id` (FK), `name`, `image_path`, `sort_order`, `price_cents` *(Migration 002)* |
| `orders` | Order lifecycle rows (max one `ORDERING` draft via partial unique index) | `id`, `order_code`, `status` (`CHECK` 5 DFA states), `created_at`, `confirmed_at`, `ready_at`, `picked_up_at`, `cancelled_at` |
| `order_items` | Order line items, kitchen prep progress, and price snapshots | `id`, `order_id` (FK), `menu_item_id` (FK), `quantity`, `prepared_qty`, `unit_price_cents` *(Migration 002)* |
| `staff_users` | Local staff accounts with salted PBKDF2 hashes & roles | `id`, `username`, `password_hash`, `password_salt`, `kdf_iterations`, `role`, `created_at` |

- Prices are stored in **integer PHP centavos** (e.g., `9900` = `₱99.00`) via `src/db/migrations/002_add_prices.ts` and formatted by `src/shared/utils/price.ts`.
- `order_items.unit_price_cents` snapshots `menu_items.price_cents` on insert so confirmed orders retain their historical price.

---

## Tech Stack

- **Build & Language:** Vite 8 + TypeScript 6
- **UI & Routing:** React 19 + React Router 7 (`HashRouter`) + Tailwind CSS v4
- **Persistence:** `@sqlite.org/sqlite-wasm` (`3.54.1-build1`, pinned) on the main browser thread via `JsStorageDb('local')` (`kvvfs` → `localStorage`)
- **Offline QR, Receipts & Auth:** `qrcode` (offline QR rendering), HTML5 Canvas B&W thermal receipt PNG export, Web Crypto API (`PBKDF2-HMAC-SHA-256`, `600,000` iterations)
- **Local Dev QR Relay (Optional):** `vite/claimRelayPlugin.ts` (SSE + `/claim/:code` on local Wi-Fi during `npm run dev`)
- **Testing & Linting:** Vitest 5 (21 test files / 180 tests using in-memory SQLite WASM in Node) + ESLint

---

## How to Run

### Prerequisites
- **Node.js 20+** and **npm**
- A modern desktop browser in a **normal profile** (not incognito/guest) opened on **`http://localhost`**

### 1. Install Dependencies
```bash
npm install
```

### 2. Development Server
```bash
npm run dev
```
Open **http://localhost:5173** in your browser.
*(Optional: during `npm run dev`, scanning the **CLAIM DRINK** QR code from a smartphone on the same local Wi-Fi opens `/claim/<CODE>` and immediately collects the serving order on the kiosk via SSE.)*

### 3. Production Build & Preview
```bash
npm run build
npm run preview
```
Open **http://localhost:4173** in your browser.

> **Important:** Do **not** open `dist/index.html` by double-clicking (`file://`). ES modules and the SQLite `.wasm` binary must be served over HTTP (`npm run dev` or `npm run preview`).

### 4. Tests & Linting
```bash
npm run test:run   # Run the full Vitest suite once (21 files, 180 tests)
npm run test       # Run Vitest in watch mode
npm run lint       # Run ESLint
```

### Application Routes (`HashRouter`)
| Route | Access | Description |
| :--- | :--- | :--- |
| `/#/` | Public | Landing screen with links to Customer Kiosk and Kitchen Board |
| `/#/customer` | Public | Customer 3-panel kiosk (Preparing/Now Serving board, Menu/Detail/Cart/Receipt, FIFO Claim Drink QR) |
| `/#/kitchen/login` | Public | Kitchen staff login |
| `/#/kitchen` | Staff only | Kitchen ticket board, product totals, & demo tools (protected by `RequireStaff`) |
| `/#/mockUp` | Public | Isolated in-memory mockup preview with fixture data (does not touch SQLite) |

---

## Demo Staff Credentials *(Demonstration Only)*

- **Username:** `kitchen`
- **Password:** `kitchen-demo-2026`
- **Role:** `staff`

> **Security Note:** These are demonstration credentials for a local classroom project, not production security. Passwords are stored salted and hashed with PBKDF2-HMAC-SHA-256 (`600,000` iterations) and roles are re-verified against SQLite, but because everything runs client-side in the browser, anyone controlling the browser can inspect code or local storage.

---

## Project File Structure

```text
food-ordering-kiosk/
├─ index.html
├─ package.json
├─ vite.config.ts               # Vite + Tailwind v4 + Vitest + claimRelayPlugin + sqlite-wasm config
├─ tsconfig.json / tsconfig.app.json / tsconfig.node.json
├─ eslint.config.js
├─ README.md
├─ screenshots/                 # Application screenshots embedded in this README
├─ vite/
│  └─ claimRelayPlugin.ts       # Optional dev-mode local Wi-Fi QR claim relay (SSE + /claim/:code)
├─ public/
│  ├─ favicon.svg / icons.svg
│  └─ images/menu/              # 47 studio menu images (7 categories + 40 Fruitas drinks)
├─ src/
│  ├─ main.tsx                  # Entry point
│  ├─ app/
│  │  ├─ App.tsx                # HashRouter + BootstrapGate + StorageErrorBoundary
│  │  ├─ routes.tsx             # All app routes registered up front
│  │  ├─ bootstrap.ts           # Startup: open SQLite -> migrate (v2) -> seed -> build services
│  │  ├─ services.ts            # Composition root (real SQLite services + isolated mock services)
│  │  ├─ serviceContext.ts      # React context for injected services
│  │  ├─ BootstrapGate.tsx      # Loading / fatal startup error screen gate
│  │  ├─ StorageErrorBoundary.tsx
│  │  ├─ LandingPage.tsx
│  │  ├─ MockUpPage.tsx         # In-memory fixture preview switcher at /#/mockUp
│  │  └─ RoutePlaceholders.tsx  # 404 NotFoundPage
│  ├─ shared/
│  │  ├─ types/                 # order.ts, menu.ts, auth.ts, result.ts
│  │  ├─ contracts/             # repositories.ts, services.ts (TypeScript interfaces)
│  │  ├─ ui/                    # Button.tsx, Notice.tsx, FatalErrorScreen.tsx
│  │  └─ utils/                 # clock.ts, orderCode.ts, price.ts (+ tests)
│  ├─ domain/
│  │  ├─ orderDfa.ts            # Pure 5-state DFA (no React, no SQL)
│  │  ├─ orderDfa.test.ts       # Exhaustive 20-pair DFA test suite
│  │  ├─ orderWorkflow.ts       # Transactional transition applier (sole status writer)
│  │  └─ orderWorkflow.test.ts  # Workflow + D-12 single-writer scan tests
│  ├─ db/
│  │  ├─ sqlite.ts              # Load WASM module, open JsStorageDb('local') or :memory:
│  │  ├─ database.ts            # Typed Db wrapper (exec, run, all, one, transaction)
│  │  ├─ storage.ts             # kvvfs storage usage, persistence verification, clearStorage
│  │  ├─ errors.ts              # StorageError & SQLite error code mapping
│  │  ├─ migrations/            # index.ts runner, 001_init.ts, 002_add_prices.ts, migrations.test.ts
│  │  └─ seed/                  # menuSeed.ts (7 categories / 40 items + v1 backfill) & staffSeed.ts
│  ├─ data/
│  │  ├─ menuRepository.ts      # Customer menu SQL queries
│  │  ├─ orderRepository.ts     # Customer order & price snapshot SQL queries
│  │  ├─ kitchenOrderQueries.ts # Kitchen board & product-totals SQL queries
│  │  ├─ staffRepository.ts     # Staff user SQL queries
│  │  ├─ index.ts               # Composes repositories
│  │  ├─ repositories.test.ts   # Repository contract parity tests
│  │  └─ mock/                  # In-memory mock repositories (tests & /#/mockUp)
│  ├─ auth/
│  │  ├─ passwordHasher.ts      # Web Crypto PBKDF2-HMAC-SHA-256 + constant-time compare
│  │  ├─ authService.ts         # Staff login, logout, and SQLite role verification
│  │  ├─ RequireStaff.tsx       # Kitchen route guard
│  │  └─ session.ts / authConfig.ts
│  ├─ features/
│  │  ├─ customer/              # CustomerPage, customerOrderService, receiptImage, menuDescriptions, components/, hooks/
│  │  └─ kitchen/               # KitchenPage, LoginPage, kitchenService, kitchenDemoService, components/, hooks/
│  └─ styles/
│     └─ index.css              # Tailwind v4 import and touchscreen kiosk design tokens
└─ tests/
   ├─ integration/              # Cross-feature system integration tests (IT-01..IT-06)
   ├─ manual/                   # Browser kvvfs & storage-failure manual checks
   └─ claimRelayPlugin.test.ts  # Local Wi-Fi claim relay unit tests
```

---

## Known Limitations & Troubleshooting

- **One tab, one origin:** `kvvfs` has no cross-tab locking; run Customer and Kitchen in a single browser tab using the in-app navigation links.
- **Dev vs. Preview have separate databases:** `http://localhost:5173` (`npm run dev`) and `http://localhost:4173` (`npm run preview`) are different browser origins with separate `localStorage` data.
- **Use `localhost` for Kitchen login:** `crypto.subtle` (Web Crypto PBKDF2) is only available in secure contexts (`http://localhost` or HTTPS), not plain HTTP LAN IPs (`http://192.168.x.x`).
- **Normal browser profile required:** Incognito/private modes may restrict or wipe `localStorage`.
- **Resetting local data:** Clear site data for the origin in browser DevTools, or sign in to `/#/kitchen` and use the staff **Reset DB** button.
