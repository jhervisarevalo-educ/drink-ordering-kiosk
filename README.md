# DFA-Based Drink Ordering Kiosk

A browser-only, two-sided drink ordering kiosk built for **Automata Theory and Formal Language (CS205-2)**.

The **Customer** view lets customers browse the menu, build a cart, confirm or cancel orders, track live *Preparing* / *Now Serving* status with an offline QR code, and collect ready orders. The **Kitchen** view (behind local staff login) displays incoming `PREPARING` tickets, per-item prep checkboxes, aggregated product totals, and order approval.

Every order state transition is strictly governed by a **Deterministic Finite Automaton (DFA)**, and all application data persists locally in **SQLite (WASM)** backed by `kvvfs` (`window.localStorage`) — with **no backend server** required.

---

## Core DFA Model

$$M = (Q, \Sigma, \delta, q_0, F)$$

- **States ($Q$):** `ORDERING` (start $q_0$), `PREPARING`, `READY`, `PICKED_UP` (accepting $F = \\{\\text{PICKED\\_UP}\\}$), `CANCELLED`
- **Events ($\Sigma$):** `confirm`, `approve`, `collect`, `cancel`
- **Valid Transitions (partial $\delta$):**
  - `ORDERING` + `confirm` → `PREPARING`
  - `PREPARING` + `approve` → `READY`
  - `READY` + `collect` → `PICKED_UP`
  - `ORDERING` + `cancel` → `CANCELLED`
  - `PREPARING` + `cancel` → `CANCELLED`
- Any other `(state, event)` pair is rejected with `"Action not allowed."` and leaves the database unchanged. Only `src/domain/orderWorkflow.ts` may write `orders.status`.

---

## Tech Stack

- **Build & Language:** Vite 8 + TypeScript 6
- **UI & Routing:** React 19 + React Router (`HashRouter`) + Tailwind CSS v4
- **Persistence:** `@sqlite.org/sqlite-wasm` (`3.54.1-build1`, pinned) on the main browser thread via `JsStorageDb('local')` (`kvvfs` → `localStorage`)
- **Offline QR & Auth:** `qrcode` (bundled offline QR rendering) + Web Crypto API (`PBKDF2-HMAC-SHA-256`)
- **Testing & Linting:** Vitest 5 (in-memory SQLite WASM in Node) + ESLint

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

### 3. Production Build & Preview
```bash
npm run build
npm run preview
```
Open **http://localhost:4173** in your browser.

> **Important:** Do **not** open `dist/index.html` by double-clicking (`file://`). ES modules and the SQLite `.wasm` binary must be served over HTTP (`npm run dev` or `npm run preview`).

### 4. Tests & Linting
```bash
npm run test:run   # Run the full Vitest suite once
npm run test       # Run Vitest in watch mode
npm run lint       # Run ESLint
```

### Application Routes (`HashRouter`)
| Route | Access | Description |
| :--- | :--- | :--- |
| `/#/` | Public | Landing screen with links to Customer and Kitchen |
| `/#/customer` | Public | Customer 3-panel kiosk (Menu, Cart, Order Status, Claim QR) |
| `/#/kitchen/login` | Public | Kitchen staff login |
| `/#/kitchen` | Staff only | Kitchen ticket board & product totals (protected by `RequireStaff`) |
| `/#/mockUp` | Public | Isolated in-memory mockup preview (Customer, Kitchen, Login with fixture data; does not touch SQLite) |

---

## Demo Staff Credentials *(Demonstration Only)*

- **Username:** `kitchen`
- **Password:** `kitchen-demo-2026`
- **Role:** `staff`

> **Security Note:** These are demonstration credentials for a local classroom project, not production security. Passwords are stored salted and hashed with PBKDF2-HMAC-SHA-256 (`600,000` iterations) and roles are verified against SQLite, but because everything runs client-side in the browser, anyone controlling the browser can inspect code or local storage.

---

## Project File Structure

```text
drink-ordering-kiosk/
├─ index.html
├─ package.json
├─ vite.config.ts               # Vite + Tailwind v4 + Vitest + sqlite-wasm optimizeDeps.exclude
├─ tsconfig.json / tsconfig.app.json / tsconfig.node.json
├─ eslint.config.js
├─ README.md
├─ docs/
│  ├─ DEVELOPMENT_PLAN.md       # Full architecture, DFA spec, schema, contracts, and task breakdown
│  ├─ DECISIONS.md              # Architecture & open-item decisions (D1–D5)
│  ├─ DFA.md                    # Formal 5-tuple DFA specification, state diagram, and defense notes
│  └─ SPIKE_REPORT.md           # SQLite WASM + kvvfs validation results (DB-01..DB-08)
├─ public/
├─ src/
│  ├─ main.tsx                  # Entry point
│  ├─ app/
│  │  ├─ App.tsx                # HashRouter + BootstrapGate + StorageErrorBoundary
│  │  ├─ routes.tsx             # All app routes registered up front (including /mockUp)
│  │  ├─ bootstrap.ts           # Startup: open SQLite -> migrate -> seed -> build real services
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
│  │  └─ utils/                 # clock.ts, orderCode.ts (+ tests)
│  ├─ domain/
│  │  ├─ orderDfa.ts            # Pure 5-state DFA (no React, no SQL)
│  │  ├─ orderDfa.test.ts       # Exhaustive 20-pair DFA test suite (F9)
│  │  ├─ orderWorkflow.ts       # Transactional transition applier (sole status writer)
│  │  └─ orderWorkflow.test.ts  # Workflow + D-12 single-writer scan tests
│  ├─ db/
│  │  ├─ sqlite.ts              # Load WASM module, open JsStorageDb('local') or :memory:
│  │  ├─ database.ts            # Typed Db wrapper (exec, run, all, one, transaction)
│  │  ├─ storage.ts             # kvvfs storage usage, persistence verification, clearStorage
│  │  ├─ errors.ts              # StorageError & SQLite error code mapping
│  │  ├─ migrations/            # index.ts runner, 001_init.ts schema, migrations.test.ts
│  │  └─ seed/                  # menuSeed.ts (7-category Fruitas menu) & staffSeed.ts
│  ├─ data/
│  │  ├─ menuRepository.ts      # Customer menu SQL queries
│  │  ├─ orderRepository.ts     # Customer order SQL queries
│  │  ├─ kitchenOrderQueries.ts # Kitchen board & product-totals SQL queries
│  │  ├─ staffRepository.ts     # Staff user SQL queries
│  │  ├─ index.ts               # Composes repositories
│  │  ├─ repositories.test.ts   # Repository contract parity tests
│  │  └─ mock/                  # In-memory mock repositories (tests & /#/mockUp)
│  ├─ auth/
│  │  ├─ passwordHasher.ts      # Web Crypto PBKDF2-HMAC-SHA-256 + constant-time compare (K1)
│  │  ├─ authService.ts         # Staff login, logout, and SQLite role verification (K2)
│  │  ├─ RequireStaff.tsx       # Kitchen route guard (K4)
│  │  └─ session.ts / authConfig.ts
│  ├─ features/
│  │  ├─ customer/              # CustomerPage, customerOrderService, components/, hooks/
│  │  └─ kitchen/               # KitchenPage, LoginPage, kitchenService, kitchenDemoService, components/
│  └─ styles/
│     └─ index.css              # Tailwind import and wireframe design tokens
└─ tests/
   ├─ integration/              # Cross-feature system integration tests (IT-01..IT-06)
   └─ manual/                   # Browser kvvfs & storage-failure manual checks
```

---

## Known Limitations & Troubleshooting

- **One tab, one origin:** `kvvfs` has no cross-tab locking; run Customer and Kitchen in a single browser tab using the in-app navigation links.
- **Dev vs. Preview have separate databases:** `http://localhost:5173` (`npm run dev`) and `http://localhost:4173` (`npm run preview`) are different browser origins with separate `localStorage` data.
- **Use `localhost` for Kitchen login:** `crypto.subtle` (Web Crypto PBKDF2) is only available in secure contexts (`http://localhost` or HTTPS), not plain HTTP LAN IPs (`http://192.168.x.x`).
- **Normal browser profile required:** Incognito/private modes may restrict or wipe `localStorage`.
- **Resetting local data:** Clear site data for the origin in browser DevTools, or sign in to `/#/kitchen` and use the staff **Reset DB** button.
