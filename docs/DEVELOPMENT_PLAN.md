# DFA-Based Food Ordering Kiosk — Development Plan 

*Automata Theory and Formal Language · CS205-2 · Prepared November 23, 2026 · Two-member team ·  Planning document only (no application code)* 

**How to read this plan.** Every statement is tagged where it matters: 

**\[Docs\]** \= from the project  documentation (primary source of truth), 

**\[Wireframe\]** \= read from the provided frontend design, 

**\[Brief\]** \= explicit architectural decision from the planning brief, 

**\[Assumption\]** \= my proposal, needs team  confirmation, 

**\[Open\]** \= unresolved question. Effort figures are focused working hours, not calendar  dates. 

**0\. Executive Summary — What Matters Most** 

1\. **SQLite runs on the main browser thread.** I verified against the official SQLite WASM docs that kvvfs (localStorage) is available only on the main UI thread, supports one database per storage  object, has no cross-tab locking, and has a small storage limit (typically \~5 MB, encoded as text).  This matches the one-tab MVP, but it means we cannot put SQLite in a Web Worker. The  @sqlite.org/sqlite-wasm package supports main-thread use, and COOP/COEP headers are  only needed for OPFS/worker modes, which we do not use. 

2\. **The documentation and the brief disagree on the demo setup.** The user manual says to double click index.html, open Customer and Kitchen in separate tabs, and that both share data "on  the same network." With Vite \+ WASM \+ one tab \+ routes, none of that holds. Per the brief, the  architecture wins; the **user manual must be rewritten** (task D1). 

3\. **The wireframe contains features the documentation never mentions** (per-item checkboxes on  kitchen tickets, an aggregated product/quantity panel, elapsed-time headers, order codes with a  QR "Claim Food" panel, Preparing / Now Serving lists) and **omits things the documentation  requires** (Confirm Order, Cancel, Collect buttons, kitchen login, logout). Section 2.5 lists each  gap with a proposed resolution. 

4\. **Password hashing has a trap.** The Web Crypto API (crypto.subtle) only exists in secure  contexts. http\://localhost qualifies; http\://192.168.x.x over the local network does **not**.  The Kitchen login must be demonstrated on localhost (or over HTTPS). 

5\. **Workload is balanced at about 97 h (Member A) and 98 h (Member B)**, organized by feature,  with no frontend/backend split. 

6\. **A framework decision is needed.** The brief lists Vite, TypeScript, SQLite and Tailwind but no UI  library. I recommend **React** for the UI layer only; all other layers are plain TypeScript, so the  decision can be reversed cheaply (Decision D1 in Section 3). 

# 1\. Project Understanding 

### 1.1 Overview 

A two-sided food-store kiosk. The **Customer side** builds an order and later collects it. The **Kitchen side** sees confirmed orders, prepares them, and marks them ready. The order life cycle is modeled as a   
**Deterministic Finite Automaton** (states, input alphabet, transition function, initial state, accepting  state). Every order action is validated by the DFA, and invalid actions are rejected with the order left  unchanged. 

### 1.2 Objectives 

• Make the DFA the single authority on what an order may do next \[Docs\]. 

• Provide a Customer screen for browsing, cart, confirm, cancel, status and collect \[Docs,  Wireframe\]. 

• Provide a Kitchen screen for incoming orders and approval, behind local staff login \[Docs, Brief\]. • Persist all data in SQLite (WASM) through kvvfs/localStorage, surviving refresh \[Brief\]. • Stay simple enough for a two-person student team to finish and defend. 

### 1.3 Target Users 

Quick-service and fast-casual restaurants \[Docs\]. Two roles: **Customer** (anonymous, public) and **Kitchen  staff** (authenticated, role staff). 

### 1.4 Application Limitations

| Limitation  | Source  | Effect on the plan |
| :---- | :---- | :---- |
| Runs in a PC browser; no internet needed  after page load | Docs  | Static build; no CDN dependencies at  runtime (fonts, QR library bundled) |
| No live server; separate devices cannot  share orders | Docs, Brief  | No sync, no backend |
| "Both views run in the same network  because they share data through   localStorage" | Docs  | **Inaccurate.** localStorage is per browser  profile and per origin, not per network.  Rewrite in the manual |
| One tab, one app instance, routes   /customer and /kitchen | Brief  | Overrides the manual's "open each in  its own tab" |
| DFA only validates action vs. state; no stock  checks, no prep-time estimates | Docs  | No business rules beyond the DFA,  except the small UI rules in 2.6 |
| Staff must approve orders manually and  resolve stuck/abandoned orders | Docs  | Need a way to clear stuck orders  (optional staff Reset, task K9) |
| Simple menu and cart only: no customization, promotions, history reports | Docs  | Schema stays minimal |
| No personal or payment data from  customers | Docs  | No customer PII columns |
| Local auth is a demonstration, not   production security | Brief  | Documented honestly (Section 4.6) |
| Docs sentence "There are staff account,  login, and encryption" is ambiguous | Docs  | **\[Open\]** Likely meant "there are no…".  The brief explicitly requires staff login,  so we implement it and use *hashing*,  not encryption |

### 1.5 Main Workflows 

1\. **Happy path:** Customer adds items → Confirm (Ordering → Preparing) → Kitchen sees ticket,  checks items, presses confirm \= approve (Preparing → Ready) → order code appears under  *Now Serving* → Customer presses Collect (Ready → Picked Up, accepting). 

2\. **Cancel path:** Customer cancels while Ordering or Preparing → Cancelled. Not possible once  Ready. 

3\. **Invalid action:** e.g. collect before approval → "Action not allowed", state unchanged. 4\. **Staff access:** open /kitchen → no session → redirect to /kitchen/login → verify credentials  and role staff → board. Logout ends the session. 

5\. **Persistence:** refresh the page → menu, orders, and staff account remain. 

# 

# 2\. Requirements Analysis 

### 2.1 Functional Requirements

| ID  | Requirement  | Source  | Role |
| :---- | ----- | :---- | :---- |
| FR-01  | Browse menu by category (Fried Chicken, Pasta,  Burgers, Drinks) | Wireframe  | Customer |
| FR-02  | Add item; change quantity with \+ / −; remove at 0; cart badge shows total quantity | Docs ("Add"),  Wireframe | Customer |
| FR-03  | Cart view listing selected items  | Wireframe  | Customer |
| FR-04  | Confirm Order: confirm event, Ordering →  Preparing | Docs  | Customer |
| FR-05  | Cancel: cancel event from Ordering or Preparing  | Docs  | Customer |
| FR-06  | Show the order's code, QR and current status  | Docs,   Wireframe | Customer |
| FR-07  | Side lists: *Preparing* and *Now Serving* order codes  | Wireframe  | Customer |
| FR-08  | Collect: collect event, Ready → Picked Up  | Docs  | Customer |
| FR-09  | Staff login with username and password  | Brief  | Kitchen |

| FR-10  | Protect Kitchen route; allow only role staff; deny  others | Brief  | Kitchen |
| :---- | :---- | :---- | :---- |
| FR-11  | Ticket board of Preparing orders (code, elapsed  time, line items) | Docs,   Wireframe | Kitchen |
| FR-12  | Approve: approve event, Preparing → Ready  | Docs  | Kitchen |
| FR-13  | Aggregated PRODUCT / QTY panel grouped by  category | Wireframe  | Kitchen |
| FR-14  | Per-line checkboxes on tickets; confirm enabled only  when all checked | Wireframe  | Kitchen |
| FR-15  | Reject invalid actions with "Action not allowed";  state unchanged | Docs  | Both |
| FR-16  | All data persists across refresh  | Docs, Brief  | Both |
| FR-17  | Logout  | Brief  | Kitchen |
| FR-18  | Reset stuck/demo data ("if provided")  | Docs  | Kitchen, optional |

### 2.2 Non-Functional Requirements 

• **Environment:** desktop browser, landscape kiosk-style layout. One tab, one origin. • **Offline-capable after load:** no runtime network calls; all assets bundled. 

• **Persistence:** SQLite via kvvfs; failures surface as a clear error screen, never a silent blank page. • **Maintainability:** separate DFA, data access and UI; beginner-readable code; no unnecessary  abstractions. 

• **Testability:** DFA and data layers testable without a browser UI. 

• **Honest security:** salted password hashing, role checks, no claim of production security. • **Static deployable:** vite build output served by any static file server. 

### 2.3 User Roles 

| Role  | Authentication  | Access |
| :---- | :---- | :---- |
| Customer  | None  | /customer |
| Staff (staff)  | Local username \+ password  | /kitchen |
| Any other role value  | Credentials may be valid, but access is denied  | None |

### 2.4 Screen Inventory (from the wireframe) 

The wireframe shows two Customer screens and one Kitchen screen. Customer screens share a  persistent three-panel layout: left status lists, center content, right Claim Food panel.

| Screen  | Contents  | Database operations  | DFA event |
| :---- | :---- | :---- | :---- |
| C-1 Customer  menu | Left: *Preparing* / *Now Serving* lists. Center:  category rail (4), 3-column item grid, "View  your orders" bar with badge. Right: CLAIM  FOOD, QR, order code | Read categories,   items; read orders by  status; write draft   order lines | none (stays  Ordering) |
| C-2 Customer  cart | Item image, name, quantity stepper (+ / 1 /  −); same side panels | Update/delete order  lines | none |
| C-3 Order   status *(not in  wireframe,   needed)* | Status text; Confirm, Cancel, Collect actions  | Update order status  and timestamps | confirm,   cancel,   collect |
| K-0 Kitchen   login *(not in  wireframe,   needed)* | Username, password, error message  | Read staff user  | none |
| K-1 Kitchen   board | Left: PRODUCT/QTY grouped by PASTA,  DRINKS. Right: 3×2 grid of ticket slots; ticket  header shows elapsed time and order code  (red or green); lines "1x Carbonara" with  checkbox; confirm button | Read Preparing orders  and lines; aggregate  quantities; update   prepared counts;   update status | approve |

### 2.5 Inconsistencies, Gaps and Proposed Resolutions

| ID  | Finding  | Impact  | Proposed resolution |
| ----- | :---- | :---- | :---- |
| G-01  | Docs: separate tabs and  index.html; Brief: one  tab, Vite routes | Manual is   wrong for the  build | \[Brief\] wins. Rewrite manual: run via a static  server on localhost |
| G-02  | Opening   dist/index.html by  double-click (file://)  will not work: ES modules  and the .wasm file are  fetched over HTTP | Demo failure   risk | Provide npm run dev and npm run build &&  npm run preview. Note that dev (port 5173\)  and preview (port 4173\) are **different origins  with different databases** |
| G-03  | Wireframe menu uses  placeholder names   ("Something", "Palabok");  Kitchen shows Carbonara,  Palabok, Calamansi, Iced  Tea, which do not appear  on the Customer menu; the three drink tiles are  unnamed and show   identical cola images | Cannot seed a  final menu | **\[Open\]** Team supplies the final menu.  \[Assumption\] Seed the 12 visible items from  the wireframe, name the drinks (Cola,  Calamansi, Iced Tea), and use the same names  on both sides |

| G-04  | Combo items ("w/   Drinks", "w/ Fries and  Drinks") | Kitchen   aggregation by  category is   ambiguous | \[Assumption\] A combo is one menu item  belonging to its main-dish category, with no  drink choice (no customization per Docs) |
| :---: | :---- | :---- | :---- |
| G-05  | No prices anywhere in the  wireframe | Brief's testing  list mentions   "cart   calculations" | \[Assumption\] No prices in MVP; "calculations"  \= line quantities and total item count (badge).  Prices can be added later by migration 002 |
| G-06  | No Confirm Order, Cancel  or Collect controls in the  wireframe | Docs requires  them | \[Assumption\] Add plain text buttons in the  center panel of C-2/C-3 using existing Tailwind  styles; no redesign of the visual language |
| G-07  | No login or logout in the  wireframe | Brief requires  them | \[Assumption\] Minimal login page and a logout  link reusing the Kitchen frame styling; **\[Open\]** confirm with design owner |
| G-08  | Per-line checkboxes and  greyed confirm button  are not in Docs | Extra state to  store | \[Assumption\] Implement as application rule  *outside* the DFA: confirm enabled only when  all lines checked. Persist as prepared\_qty per  order line so a refresh does not lose progress |
| G-09  | Header colors red/green  and times "6:07", "6:010"  (typo) | Meaning not   documented | \[Assumption\] Time \= elapsed mm:ss since  confirmed\_at; red \= lines still unchecked,  green \= all checked. **\[Open\]** confirm (red could  instead mean "overdue") |
| G-10  | QR code purpose   unspecified; no scanner  exists in a one-tab app | QR is   decorative   unless defined | \[Assumption\] QR encodes the order code as  text. Collection is by the Customer pressing  **Collect** (Docs). Scanning is out of scope |
| G-11  | "Now Serving" is not a  DFA state | Possible   confusion of UI  labels and   states | \[Assumption\] *Preparing* list \= orders in  PREPARING; *Now Serving* \= orders in READY. UI  labels only |
| G-12  | Order code format   "G12094" (letter \+ 5   digits) | Needs a   generator | \[Assumption\] Random letter (A–Z, excluding I  and O) \+ 5 digits, UNIQUE in the database,  regenerate on collision |
| G-13  | Wireframe shows the  same order (J34902) in the Preparing list while  still browsing the menu | Timing of code  creation unclear | \[Assumption\] Code is assigned when the draft  order is created and shown in Claim Food immediately; the Preparing list contains only  PREPARING orders |
| G-14  | Kitchen shows six ticket  slots only | Behavior with  more than six  orders is   unspecified | \[Assumption\] Show the six oldest PREPARING orders, plus a "+N waiting" text; no extra  design |
| G-15  | A one-screen kiosk is mid order while others are  waiting; how does a   second customer start an  order? | Multiple   concurrent   orders needed  for the Kitchen  grid | \[Assumption\] After Collect or Cancel the  screen resets to the menu. For demos, the  staff-only demo tool (K9) loads sample orders.  **\[Open\]** whether a "Start new order" button is  wanted while an order is in progress |
| G-16  | Docs table lists cancel for  Ordering and Preparing only | Who cancels   Preparing  orders? | \[Assumption\] Customer, via Cancel in C-3.  Kitchen cancel is not in the wireframe and is  **out of MVP** |
| G-17  | Docs says the table is the  full rule set; a formal DFA  needs δ defined for every  (state, input) pair | Course  correctness | Treat δ as a **partial function**; undefined pairs \=  "reject, stay". Documented in Section 5 |

### 2.6 Assumptions Register (summary) 

A-01 No prices. A-02 Combo \= single item. A-03 Order code format and timing (G-12, G-13). A-04 Item check rule is an application rule, not a DFA transition. A-05 Elapsed time and color semantics (G-09). A 06 QR is a visual claim token only. A-07 Demo staff credentials are *proposed demonstration values* (Section 6.5). A-08 Single in-progress order per kiosk screen (G-15). A-09 Customer-only cancel (G-16). A 10 All repositories are synchronous (Section 7). 

# 

# 3\. Technical Stack 

### 3.1 Required Technologies \[Brief\]

| Technology  | Role  | Justification |
| :---- | ----- | :---- |
| **Vite**  | Dev server and   static build | Fast setup; produces static assets; handles .wasm imports |
| **TypeScript**  | All application code  | Shared types make parallel work safe |
| **SQLite WASM**  (@sqlite.org/sqlitewasm)   | Relational store,   main-thread build, OO1 API | Official wrapper; verified to support main-thread  use |
| **kvvfs via   JsStorageDb('local')** | Persistence into   localStorage | Official mechanism; main-thread only; one  database per storage object |
| **Tailwind CSS**  | Styling  | Matches the wireframe's utility-style layout; v4  with the official Vite plugin (verify at setup) |

### 3.2 Supporting Technologies (small, justified) 

| Technology  | Purpose  | Decision status |
| :---- | :---- | :---- |
| **React \+ React   Router   (HashRouter)** | Components, state,   routing | **Decision D1**, recommended. Cart, steppers, live lists  and ticket grid are state-heavy; hand-rolled DOM  updates would cost more than they save.  HashRouter avoids server rewrite rules for static  hosting (/\#/customer). If the course forbids  frameworks, only .tsx UI files change; domain,  data, auth layers stay identical |
| **Vitest**  | Unit and repository   tests | Native to Vite. Node supports in-memory SQLite  WASM only (no persistence), which is enough for  repository tests |
| **qrcode** (npm)  | Render the order code  as QR offline | Small, no network. Needed by the wireframe's Claim  Food panel |
| **Web Crypto   PBKDF2** | Password hashing  | Built in; no dependency. Needs a secure context  (localhost or HTTPS) |
| **ESLint \+ Prettier**  | Consistency  | Prevents style-only merge conflicts |

**Explicitly not used:** Express or any server, REST API, ORM, state-management library, CSS-in-JS, UI kits,  cloud services. 

### 3.3 Verified SQLite WASM Facts That Shape the Design 

• kvvfs persists only in the **main thread**; one database per storage object (local); storage is  small (typically \~5 MB; each database page is stored as an encoded text record). A full store  makes writes fail. 

• No cross-tab locking; corruption is possible with multiple tabs. This is why one tab is a stated  MVP constraint. 

• Incognito/guest modes may reduce or disable persistence. The demo must use a normal profile. • Keys are stored with the prefix kvvfs-local-, so they coexist with our own small keys (e.g. the  staff session in sessionStorage). 

• Newer SQLite releases (3.52+) extend kvvfs; **the exact package version must be pinned after  the validation spike** and not changed mid-project.  
• Vite needs optimizeDeps.exclude: \['@sqlite.org/sqlite-wasm'\]. COOP/COEP headers  are required only for OPFS modes and are **not** used. 

### 3.4 Browser-Only Architecture Statement 

One Vite application, built to static files. No backend, no API, no server database. The Vite dev server  only serves files in development. Customer and Kitchen are routes of the same app and use the same  SQLite connection. 

# 

# 4\. Application Architecture 

### 4.1 Architecture Diagram 

`┌─────────────────────────────────── Browser tab (one origin) ────────────────────────────────┐`

`│                                                                                  │`

`│      1. UI / Presentation  (React + Tailwind)                                    │` 

`│         features/customer/*     features/kitchen/*     shared/ui/*               |`

`│              │                       │                                           │`

`│  2. Application Logic  (plain TS services)                                       │`

`│     customerOrderService    kitchenService                                       │`

`│            │                       │                                             │`

`│            ├──────────┬────────────┘                                                 │`

`│  3. Domain / DFA   orderDfa.ts (pure)  +  orderWorkflow.ts (apply event, persist)│`

`│                                                                                   │`

`│  4. Auth & Authorization   authService · passwordHasher · session · RequireStaff  │`

`│            │                                                                      │`

`│  5. Data Access  menuRepository · orderRepository · staffRepository               │`

`│            │                                                                      │`

`│  6. SQLite Persistence  db/ (init, migrations, seed, transaction helper)          │`

`│            │                                                                      │`

`│     SQLite WASM (main thread)  ──kvvfs──►  window.localStorage ("kvvfs-local-*")  │`

`└────────────────────────────────────────────────────────────────────────────────────────────────────┘`

Rule of dependency: a layer may call only the layer(s) below it. UI never touches SQL. Repositories never  contain DFA rules. Only orderWorkflow changes an order's status. 

### 4.2 Layer Responsibilities

| Layer  | Responsibility  | Must not |
| :---- | :---- | ----- |
| UI  | Render, collect input, show "Action not allowed"  notices | Run SQL, decide   transitions |
| Application logic  | Orchestrate use cases (add item, confirm, approve);  input checks (empty cart, items checked) | Duplicate DFA rules |
| Domain / DFA  | step(state, event) pure function;   applyEvent(orderId, event) loads, steps, saves  in one transaction | Know about React or  SQL text |
| Auth  | Hash, verify, session, role check, route guard  | Store plaintext   passwords |
| Data access  | One method per query; map rows to typed objects  | Contain business rules |
| Persistence  | Open DB, run migrations, seed, expose Db helper  | Know about orders or UI |

### 4.3 Route Organization 

| Route  | Access  | Component |
| :---- | :---- | :---- |
| /  | Public  | Landing page with two links (Customer, Kitchen) \[Docs:  "Choose a screen"\] |
| /customer  | Public  | CustomerPage (menu, cart, status modes inside one page) |
| /kitchen/login  | Public  | LoginPage |
| /kitchen  | Staff only  | KitchenPage, wrapped by RequireStaff |
| \*  | Public  | Not-found message with a link home |

All five routes are registered in routes.tsx during scaffolding with placeholder pages, so neither  member needs to edit the router again. 

### 4.4 Data Flow (example: Customer presses Confirm) 

1\. UI calls customerOrderService.confirm(orderId). 

2\. Service checks the cart is not empty, then calls orderWorkflow.applyEvent(orderId,  'confirm'). 

3\. Workflow opens a transaction, loads the order, calls orderDfa.step(state, 'confirm'). 4\. If allowed: orderRepository.updateStatus(...) writes the new status and confirmed\_at;  commit. If not allowed: rollback, return { ok: false, reason: 'NOT\_ALLOWED' }. 5\. Service returns the result; UI shows the new status or the "Action not allowed" notice. 6\. Kitchen board and side lists read fresh data through repositories on mount and every few  seconds (Section 10.4). 

### 4.5 SQLite and localStorage Integration 

• **Startup (before React renders):** bootstrap.ts loads the SQLite module, opens new  JsStorageDb('local'), enables PRAGMA foreign\_keys \= ON, runs migrations (tracked with  PRAGMA user\_version), seeds menu and staff only if their tables are empty, then mounts the  app. A single connection lives for the whole session (guard against React Strict Mode and Vite  hot reload creating a second connection). 

• **Refresh behavior:** reopening local finds the existing pages; migrations see the same  user\_version and do nothing; seeding sees non-empty tables and does nothing. Existing orders  are preserved.  
• **Failure handling:** bootstrap.ts returns { ok: false, error } for unsupported storage, private-mode storage block, quota exceeded, or migration failure. The app then renders a full screen error with the cause and a "Retry" action instead of the normal UI. 

• **Reset:** clearing browser site data wipes the database \[Docs troubleshooting\]. A staff-only Reset  (K9) calls the documented kvvfs clear routine and re-initializes. 

### 4.6 Authentication Flow 

| /kitchen ─► RequireStaff ─► session in sessionStorage? ──no──► redirect /kitchen/login                               │yes                                │                  re-read user from SQLite;                 username \+ password                  role \=== 'staff'? ──no──► deny \+ logout          │                               │yes                      PBKDF2(password, salt, iterations)                          render board                    compare to stored hash                               ▲                                   │ match \+ role staff                               └──────── create session ◄────────────┘ |
| :---- |

 • Passwords are stored as **PBKDF2-HMAC-SHA-256** hash \+ random per-user salt \+ iteration count.  Never plaintext. 

• The session is { userId, username, role, issuedAt } in sessionStorage (ends when the  tab closes; logout deletes it earlier). 

• **What this is:** functional credential verification and application-level role checks. 

**What this is not:** security enforcement. Anyone controlling the browser can read the code, edit the  database, or forge the session. This is stated in the manual and the final report. 

# 

# 5\. DFA Design 

### 5.1 Formal Definition 

**M \= (Q, Σ, δ, q₀, F)** 

| Element  | Value  | Source |
| :---- | :---- | :---- |
| **Q** (states)  | Ordering, Preparing, Ready, Picked Up,  Cancelled | Docs |
| **Σ** (input alphabet)  | confirm, approve, collect, cancel  | Docs |
| **q₀** (initial state)  | Ordering  | Docs (the first row of the  table starts at Ordering) |
| **F** (accepting states)  | { Picked Up }  | Docs |
| **δ** (transition function)  | See 5.2  | Docs |

Stored codes: ORDERING, PREPARING, READY, PICKED\_UP, CANCELLED. Display labels are separate  ("Picked Up").

### 5.2 Transition Function 

| Current State  | Input  | Next State |
| :---- | :---- | :---- |
| Ordering  | confirm  | Preparing |
| Preparing  | approve  | Ready |
| Ready  | collect  | Picked Up |
| Ordering  | cancel  | Cancelled |
| Preparing  | cancel  | Cancelled |

**Full matrix** (✕ \= not allowed, order stays in its state): 

| State \\ Input  | confirm  | approve  | collect  | cancel |
| :---- | :---- | :---- | :---- | :---- |
| **Ordering** (start)  | Preparing  | ✕  | ✕  | Cancelled |
| **Preparing**  | ✕  | Ready  | ✕  | Cancelled |
| **Ready**  | ✕  | ✕  | Picked Up  | ✕ |
| **Picked Up** (accepting)  | ✕  | ✕  | ✕  | ✕ |
| **Cancelled**  | ✕  | ✕  | ✕  | ✕ |

### 5.3 State Diagram 

|                     cancel          ┌─────────────────────────────────────────┐          │                                     ▼   ──► (Ordering) ──confirm──► (Preparing) ──cancel──► (Cancelled)                                    │                                 approve                                   ▼                                 (Ready) ──collect──► ((Picked Up))   ( ) state    (( )) accepting state    ──► start arrow on Ordering  |
| :---- |

### 5.4 Design Notes for the Report 

• **δ is a partial function.** A textbook DFA defines δ for every pair; here the documentation defines  only five, and says anything else is rejected with the state unchanged. We implement  "undefined pair → reject, no state change" instead of adding a dead state, because the  documentation forbids moving on invalid input. The report should state this explicitly. 

• **Picked Up** and **Cancelled** are terminal (no outgoing transitions). Only Picked Up is accepting: a  cancelled order *ended* but did not *complete*. 

• **Ready** cannot be cancelled (no Ready \+ cancel row). This is intentional and must be tested. • No states or transitions were added beyond the documentation.

### 5.5 DFA Events ↔ User Actions 

| Event  | UI control  | Actor  | Extra checks *outside* the DFA  | Result on invalid |
| ----- | ----- | :---- | ----- | :---- |
| confirm  | Confirm Order  | Customer  | Cart must have ≥ 1 line   (EMPTY\_CART) | "Action not allowed" /  empty-cart message |
| approve  | Kitchen ticket  confirm  button | Staff  | All lines checked   (ITEMS\_INCOMPLETE); staff  session | "Action not allowed" |
| collect  | Collect  | Customer  | none  | "Action not allowed" |
| cancel  | Cancel  | Customer  | none  | "Action not allowed" |

Adding/removing items, checking lines, logging in and navigating are **not** DFA events; they do not  change order state. 

### 5.6 Invalid Transition Handling 

1\. orderDfa.step(state, event) returns { ok: false } for any undefined pair. 2\. orderWorkflow.applyEvent then performs **no write** and returns NOT\_ALLOWED. 3\. The UI shows the short message **"Action not allowed."** and the displayed status is unchanged. 4\. Buttons are disabled using allowedEvents(state) from the DFA module, as a convenience.  

The service validates again regardless, so a stale screen or direct service call cannot skip a stage.  Tests call the service directly to prove this. 

### 5.7 Where the DFA Lives and How It Is Used 

| Piece  | File  | Notes |
| :---- | :---- | ----- |
| Pure automaton  | src/domain/orderDfa.ts  | INITIAL\_STATE, STATES, ALPHABET,  step, allowedEvents, isAccepting.  No imports from React, SQL or storage |
| Persisting transitions  | src/domain/orderWorkflow.t s | applyEvent(orderId, event): begin  transaction → load → step →   updateStatus \+ timestamp → commit |
| Used by  | customerOrderService,   kitchenService, UI (for   allowedEvents) | Neither Customer nor Kitchen code  contains transition rules |
| Backstop  | SQL CHECK on orders.status  | Prevents invalid *values*; it does not  replace the DFA |

**Rule:** only orderWorkflow may call orderRepository.updateStatus. Enforced by code review and a  test that scans for other callers.

### 5.8 UI Screens vs. DFA States 

| UI element  | Meaning  | DFA state it reflects |
| :---- | ----- | :---- |
| C-1 menu, C-2 cart  | Two views of the same draft  | Ordering (no change   between them) |
| C-3 status view  | Shows current state, offers allowed actions  | Any |
| Kitchen board  | Lists orders  | Preparing |
| *Now Serving* list  | Lists orders  | Ready |
| Kitchen ticket color  | Display aid  | None |

# 6\. Database Design 

### 6.1 Entity Overview 

| Entity  | Purpose |
| :---- | :---- |
| menu\_categories  | Left rail on Customer; grouping headings on Kitchen |
| menu\_items  | Orderable products |
| orders  | One row per order: code, DFA state, timestamps |
| order\_items  | Lines of an order: item, quantity, prepared count |
| staff\_users  | Local staff accounts with hashed passwords and role |

No tables for inventory, promotions, payments, customers or history reports. Finished orders stay in  orders (they are the record of the DFA reaching Picked Up or Cancelled) but there is no reporting  feature. 

### 6.2 Table Definitions 

**menu\_categories** 

| Column  | Type  | Constraints |
| :---- | :---- | :---- |
| id  | INTEGER  | PRIMARY KEY |
| name  | TEXT  | NOT NULL, UNIQUE |
| image\_path  | TEXT  | nullable; path under public/images/ |
| sort\_order  | INTEGER  | NOT NULL DEFAULT 0 |

**menu\_items**

| Column  | Type  | Constraints |
| :---- | :---- | :---- |
| id  | INTEGER  | PRIMARY KEY |
| category\_id  | INTEGER  | NOT NULL, FK → menu\_categories(id) |
| name  | TEXT  | NOT NULL; UNIQUE with category\_id |
| image\_path  | TEXT  | nullable |
| sort\_order  | INTEGER  | NOT NULL DEFAULT 0 |

**orders** 

| Column  | Type  | Constraints |
| :---- | :---- | ----- |
| id  | INTEGER  | PRIMARY KEY AUTOINCREMENT |
| order\_code  | TEXT  | NOT NULL, UNIQUE (e.g. J34902) |
| status  | TEXT  | NOT NULL DEFAULT 'ORDERING', CHECK in the five state codes |
| created\_at  | TEXT  | NOT NULL, ISO-8601 UTC |
| confirmed\_at  | TEXT  | NULL until confirm; drives elapsed time |
| ready\_at  | TEXT  | NULL until approve |
| picked\_up\_at  | TEXT  | NULL until collect |
| cancelled\_at  | TEXT  | NULL until cancel |

Extra index: CREATE UNIQUE INDEX one\_draft ON orders(status) WHERE status \= 'ORDERING' — at most one in-progress draft at a time (matches the single kiosk screen, assumption A-08). **Drafts are  created lazily on the first Add**, so empty orders never exist. 

**order\_items** 

| Column  | Type  | Constraints |
| :---- | :---- | :---- |
| id  | INTEGER  | PRIMARY KEY |
| order\_id  | INTEGER  | NOT NULL, FK → orders(id) ON DELETE CASCADE |
| menu\_item\_id  | INTEGER  | NOT NULL, FK → menu\_items(id) |
| quantity  | INTEGER  | NOT NULL, CHECK (quantity \> 0\) |
| prepared\_qty  | INTEGER  | NOT NULL DEFAULT 0, CHECK (prepared\_qty BETWEEN 0 AND  quantity) |

UNIQUE (order\_id, menu\_item\_id): adding the same item again increases quantity. Reducing to 0  deletes the row. 

**staff\_users**

| Column  | Type  | Constraints |
| :---- | :---- | :---- |
| id  | INTEGER  | PRIMARY KEY |
| username  | TEXT  | NOT NULL, UNIQUE, case-insensitive |
| password\_hash  | TEXT  | NOT NULL (base64 of derived key) |
| password\_salt  | TEXT  | NOT NULL (base64, random per user) |
| kdf\_iterations  | INTEGER  | NOT NULL (stored so the work factor can change later) |
| role  | TEXT  | NOT NULL; **no CHECK**, so tests can create a non-staff account  to prove denial |
| created\_at  | TEXT  | NOT NULL |

### 6.3 Relationships 

menu\_categories 1 ──── \* menu\_items 1 ──── \* order\_items \* ──── 1 orders

staff\_users  (standalone; no foreign keys)

### 6.4 Constraints and Validation 

• PRAGMA foreign\_keys \= ON after every open (SQLite defaults to off). 

• Status values guarded by CHECK; legal *moves* guarded by the DFA. 

• Quantities guarded by CHECK; the service also validates input and returns INVALID\_INPUT before SQL runs. 

• Timestamps are produced in TypeScript through a small injectable clock (testable) and stored as  UTC ISO strings. 

• Order-code uniqueness: generate, insert, retry on UNIQUE failure (bounded retries). 

### 6.5 Initialization, Migrations and Seeding

| Step  | Behavior |
| :---- | :---- |
| Open  | JsStorageDb('local') through db/sqlite.ts |
| Migrate  | Ordered list of migrations; current version in PRAGMA user\_version; each  migration runs in a transaction. Migration 1 creates all tables and indexes |
| Seed menu  | Only if menu\_categories is empty. 4 categories, 12 items from the wireframe  (names finalized under G-03) |
| Seed staff  | Only if staff\_users is empty. Creates one staff account using the real hashing  code |
| Idempotent  | Second launch, refresh and reopen change nothing |
| Failure  | Return a typed failure; app shows the fatal storage screen |

**Proposed demonstration credentials (not production values):** username kitchen, password kitchen demo-2026, role staff. These live in one clearly labeled config file and in the user manual. They are  readable by anyone who opens the source; that is acceptable for a school demo and is stated in the  report. 

### 6.6 Key Queries 

| Need  | Description  | Repository method |
| :---- | ----- | :---- |
| Category rail, item grid  | Categories and items ordered by sort\_order  | listCategories,   listItems |
| Resume the draft  | status \= 'ORDERING' (at most one row)  | findCurrentDraft |
| Order with lines  | Order joined to lines, items and categories  | findById |
| Side lists  | Codes where status \= PREPARING / READY  | codesByStatus |
| Kitchen tickets  | PREPARING orders by confirmed\_at  ascending, six at a time, with lines | listByStatus |
| PRODUCT / QTY panel  | SUM(quantity) grouped by item and  category across PREPARING orders (total  quantity; **\[Open\]** whether "remaining" is  wanted instead) | aggregateByStatus |

### 6.7 Storage Health 

The database layer exposes getStorageUsage() (wrapping the documented kvvfs size routine). If usage  passes \~70% of the roughly 5 MB limit, the app shows a warning; staff Reset clears finished orders. With  a menu of 12 items and short-lived demo orders, growth is expected to be far below the limit. 

# 

# 7\. Application Contracts and Data Access 

There are **no HTTP endpoints**. The contracts below are TypeScript signatures that both members code  against from day one. They are frozen at milestone M1 (Section 11\) and changed afterwards only  through a reviewed pull request. 

### 7.1 Conventions 

• Repositories are **synchronous** (SQLite WASM's OO1 API on the main thread is synchronous) and  return plain typed objects. Only password hashing is asynchronous. 

• Services return Result\<T\> instead of throwing for expected failures. 

• Unexpected failures (storage, corrupt DB) throw a StorageError caught at the app boundary. • Mocks and real implementations share the same interface file.

### 7.2 Shared Types (src/shared/types/) 

| export type OrderState \= 'ORDERING' \| 'PREPARING' \| 'READY' \| 'PICKED\_UP' \| 'CANCELLED';export type OrderEvent \= 'confirm' \| 'approve' \| 'collect' \| 'cancel';export interface MenuCategory { id: number; name: string; imagePath: string \| null; sortOrder: number }export interface MenuItem { id: number; categoryId: number; name: string; imagePath: string \| null }export interface OrderLine {  id: number; menuItemId: number; itemName: string; categoryName: string;  quantity: number; preparedQty: number;}export interface Order {  id: number; code: string; status: OrderState; lines: OrderLine\[\];  createdAt: string; confirmedAt: string \| null; readyAt: string \| null;  pickedUpAt: string \| null; cancelledAt: string \| null;}export interface ProductTotal { categoryName: string; itemName: string; totalQuantity: number }export interface Session { userId: number; username: string; role: string; issuedAt: string }export type AppErrorCode \=  \| 'NOT\_ALLOWED' \| 'NOT\_FOUND' \| 'EMPTY\_CART' \| 'ITEMS\_INCOMPLETE' \| 'INVALID\_INPUT'  \| 'AUTH\_INVALID' \| 'AUTH\_FORBIDDEN' \| 'CRYPTO\_UNAVAILABLE' \| 'STORAGE\_ERROR';export interface AppError { code: AppErrorCode; message: string }export type Result\<T\> \= { ok: true; value: T } \| { ok: false; error: AppError }; |
| :---- |

### 7.3 DFA Contract (src/domain/orderDfa.ts, orderWorkflow.ts) 

| export const INITIAL\_STATE: OrderState; // 'ORDERING' export function step(s: OrderState, e: OrderEvent):  { ok: true; from: OrderState; event: OrderEvent; to: OrderState } \|  { ok: false; from: OrderState; event: OrderEvent }; export function allowedEvents(s: OrderState): OrderEvent\[\]; export function isAccepting(s: OrderState): boolean; // true only for 'PICKED\_UP'  export interface OrderWorkflow {  applyEvent(orderId: number, event: OrderEvent): Result\<Order\>; // NOT\_ALLOWED  leaves DB untouched }  |
| :---- |

### 7.4 Repository Contracts (src/data/) 

| export interface MenuRepository {  listCategories(): MenuCategory\[\];  listItems(categoryId: number): MenuItem\[\];  getItem(id: number): MenuItem \| null;}export interface OrderRepository {  createDraft(code: string): Order;                 // throws on duplicate code  codeExists(code: string): boolean;  findById(id: number): Order \| null;  findCurrentDraft(): Order \| null;  setLineQuantity(orderId: number, menuItemId: number, quantity: number): void; // 0 deletes  setLinePrepared(lineId: number, preparedQty: number): void;  listByStatus(s: OrderState, opts?: { limit?: number }): Order\[\];  // oldest confirmedAt first  codesByStatus(s: OrderState): string\[\];  aggregateByStatus(s: OrderState): ProductTotal\[\];  updateStatus(orderId: number, to: OrderState, atIso: string): void;  // ONLY orderWorkflow calls this}export interface StaffRepository {  findByUsername(username: string): StaffRecord \| null;   // includes hash, salt, iterations  count(): number;  create(u: NewStaffRecord): void;} |
| :---- |

### 7.5 Service Contracts 

| export interface CustomerOrderService {  getCurrentOrder(): Order \| null;                     // draft, or the order this screen is tracking  addItem(menuItemId: number): Result\<Order\>;          // creates the draft on first call  setQuantity(menuItemId: number, qty: number): Result\<Order\>;  confirm(orderId: number): Result\<Order\>;             // EMPTY\_CART \| NOT\_ALLOWED  cancel(orderId: number): Result\<Order\>;  collect(orderId: number): Result\<Order\>;  getStatusBoard(): { preparing: string\[\]; nowServing: string\[\] };}export interface KitchenService {  listTickets(limit: number): Order\[\];                 // PREPARING, oldest first  getProductTotals(): ProductTotal\[\];  setLinePrepared(lineId: number, preparedQty: number): Result\<void\>;  approve(orderId: number): Result\<Order\>;             // ITEMS\_INCOMPLETE \| NOT\_ALLOWED}export interface AuthService {  login(username: string, password: string): Promise\<Result\<Session\>\>; // AUTH\_INVALID \| AUTH\_FORBIDDEN \| CRYPTO\_UNAVAILABLE  logout(): void;  getSession(): Session \| null;  isStaff(): boolean;                                  // re-verifies the user and role in SQLite} |
| :---- |

### 7.6 Database Operation Responsibilities

| Module  | Responsibility  | Owner |
| :---- | :---- | ----- |
| db/sqlite.ts,   db/database.ts | Open, Db helper (run, all, one,  transaction), error mapping | Member B |
| db/migrations/, db/seed/  | Schema and seed content  | Member A (menu) / Member B (staff seed) |
| data/\*Repository.ts  | SQL for one aggregate each  | Menu and order: Member A.  Staff: Member B |
| domain/orderWorkflow.ts  | Transactions around transitions  | Member A |
| Services  | Use cases  | Owner of that feature |

### 7.7 Error Handling Policy 

| Situation  | Handling  | Shown to user |
| :---- | :---- | :---- |
| Invalid DFA move  | NOT\_ALLOWED, no write  | "Action not allowed." |
| Confirm with empty cart  | EMPTY\_CART  | "Add at least one item." |
| Approve with unchecked lines  | ITEMS\_INCOMPLETE  | Button stays disabled; message if  forced |
| Wrong password or unknown  user | AUTH\_INVALID (same  message for both) | "Incorrect username or password." |
| Valid login, role not staff  | AUTH\_FORBIDDEN  | "This account cannot use the   Kitchen." |
| crypto.subtle missing  | CRYPTO\_UNAVAILABLE  | "Open the app on localhost or   HTTPS." |
| Storage full / unavailable /  migration failure | StorageError at   boundary | Full-screen error with Retry |

# 8\. Project File Structure 

One Vite project. No server/, api/ or backend/ folders. Folders are organized so each member mostly  works inside their own feature folder and meets the other only at shared contracts. 

### 8.1 Directory Tree 

| automota-kiosk/├─ index.html├─ package.json├─ tsconfig.json├─ vite.config.ts              \# Vite \+ Tailwind plugin \+ Vitest \+ optimizeDeps.exclude for sqlite-wasm├─ eslint.config.js├─ .prettierrc├─ .gitignore├─ README.md                   \# how to run, build, demo credentials, known limits├─ docs/│  ├─ PROJECT\_PLAN.md          \# this plan│  ├─ DECISIONS.md             \# D1 framework, answers to \[Open\] items, pinned versions│  ├─ SPIKE\_REPORT.md          \# kvvfs validation results (F2)│  ├─ DFA.md                   \# formal definition, diagram, notes for the report│  └─ USER\_MANUAL.md           \# rewritten manual (D1)├─ public/│  └─ images/menu/             \# product and category images (static assets)├─ src/│  ├─ main.tsx                 \# calls bootstrap, then mounts React│  ├─ app/│  │  ├─ App.tsx│  │  ├─ routes.tsx            \# all 5 routes registered once, up front│  │  ├─ bootstrap.ts          \# open DB → migrate → seed → build services│  │  ├─ services.ts           \# composition root; real or mock implementations│  │  └─ LandingPage.tsx│  ├─ shared/│  │  ├─ types/                \# order.ts, menu.ts, auth.ts, result.ts│  │  ├─ contracts/            \# repositories.ts, services.ts (interfaces only)│  │  ├─ ui/                   \# Button, Notice, FatalErrorScreen│  │  └─ utils/                \# clock.ts, orderCode.ts│  ├─ domain/│  │  ├─ orderDfa.ts           \# pure DFA│  │  ├─ orderDfa.test.ts│  │  ├─ orderWorkflow.ts      \# apply event \+ persist in a transaction│  │  └─ orderWorkflow.test.ts│  ├─ db/│  │  ├─ sqlite.ts             \# load WASM module, open JsStorageDb('local') or in-memory│  │  ├─ database.ts           \# Db helper: run, all, one, transaction│  │  ├─ storage.ts            \# usage estimate, clear│  │  ├─ errors.ts             \# StorageError and mapping│  │  ├─ migrations/           \# index.ts (runner), 001\_init.ts│  │  └─ seed/                 \# menuSeed.ts, staffSeed.ts│  ├─ data/│  │  ├─ menuRepository.ts│  │  ├─ orderRepository.ts        \# draft, lines, status, codes (Member A)│  │  ├─ kitchenOrderQueries.ts    \# listByStatus, aggregate, prepared (Member B)│  │  ├─ staffRepository.ts│  │  ├─ index.ts                  \# composes OrderRepository from the two order files│  │  └─ mock/                     \# in-memory repositories for early UI work│  ├─ auth/│  │  ├─ passwordHasher.ts     \# PBKDF2 via Web Crypto│  │  ├─ session.ts            \# sessionStorage read/write/clear│  │  ├─ authService.ts│  │  ├─ authConfig.ts         \# proposed demo credentials, iterations│  │  ├─ RequireStaff.tsx      \# route guard│  │  └─ mock/                 \# always-succeeds mock AuthService│  ├─ features/│  │  ├─ customer/│  │  │  ├─ CustomerPage.tsx│  │  │  ├─ customerOrderService.ts│  │  │  ├─ components/        \# StatusPanel, ClaimPanel, CategoryRail, MenuGrid, CartBar, CartView, OrderStatusView│  │  │  └─ hooks/             \# useCurrentOrder, useStatusBoard│  │  └─ kitchen/│  │     ├─ KitchenPage.tsx│  │     ├─ LoginPage.tsx│  │     ├─ kitchenService.ts│  │     ├─ components/        \# TicketBoard, TicketCard, ProductTotalsPanel│  │     └─ hooks/             \# useTickets│  └─ styles/│     └─ index.css             \# Tailwind import and design tokens (colors from wireframe)└─ tests/   ├─ integration/             \# cross-feature flow tests (Vitest, in-memory DB)   └─ manual/                  \# persistence and browser checklist |
| :---- |

### 

### 8.2 Directory and File Responsibilities

| Path  | Purpose and contents  | Primary owner  | Reviewer |
| ----- | :---- | :---- | :---- |
| vite.config.ts,   tsconfig.json,   eslint.config.js,  package.json | Tooling. Pin the sqlite-wasm  version after F2 | A  | B |
| src/main.tsx, src/app/ | Entry, routing, startup,   composition root. routes.tsx is written once in F1 with  placeholder pages | A  | B |
| src/app/bootstrap.ts | Startup sequence and failure  result (wiring by A; DB calls  from B's layer) | A  | B |
| src/app/services.ts  | Builds real services; switches  to mocks with   VITE\_USE\_MOCKS=true. Each  member edits only their own  lines | Shared  | Both |
| src/shared/types/,  src/shared/contracts/ | Interfaces from Section 7 (no  logic) | Types for order/menu:  A. Auth/result/services:  B | Other member |
| src/shared/ui/  | Button, Notice ("Action not  allowed"), FatalErrorScreen | A  | B |
| src/shared/utils/  | Clock, order-code generator  | A  | B |
| src/domain/  | DFA and workflow only. No React, no SQL text  | A (tests: B)  | B |
| src/db/sqlite.ts,  database.ts,   storage.ts,   errors.ts | Everything that touches the  WASM module and kvvfs | B  | A |
| src/db/migrations/, src/db/seed/menuSeed.ts | Schema 001 and menu seed  | A  | B |
| src/db/seed/staffSeed.ts | Staff seed using the real   hasher | B  | A |
| src/data/menuRepository.ts,   orderRepository.ts | Customer-side SQL  | A  | B |
| src/data/kitchenOrderQueries.ts,   staffRepository.ts | Kitchen-side SQL, staff SQL  | B  | A |
| src/data/mock/,   src/auth/mock/ | In-memory fakes of the   contracts so UI work never  waits | Whoever consumes  them first (A:   order/menu mocks; B:  kitchen queries and  auth mock) | Other member |
| src/auth/  | Hashing, session, auth service,  guard, demo config | B  | A |
| src/features/customer/ | Everything the customer sees  and does | A  | B |
| src/features/kitchen/ | Everything staff see and do,  including login page | B  | A |
| src/styles/index.css | Tailwind import and color  tokens (green, red, gray from  the wireframe) | A  | B |
| docs/DFA.md,   docs/SPIKE\_REPORT.m d | DFA write-up (B), spike results  (B) | B  | A |
| docs/USER\_MANUAL.md , README.md | Rewritten manual and run  instructions | A  | B |
| tests/integration/, tests/manual/  | Cross-feature tests and checklist | Both (see testing plan)  | Both |

### 

### 8.3 Conflict-Prevention Rules 

• Each feature folder has one owner. Editing a file you do not own requires a pull request that the  owner reviews. 

• order repository code is deliberately **split into two files** so Customer and Kitchen SQL never  collide. 

• routes.tsx and services.ts are created once during setup; afterwards they change only to  swap mock → real. 

• Shared UI is limited to three components; feature-specific UI stays in the feature folder (no  premature shared components). 

• Tailwind tokens are defined once in index.css; no per-feature color constants. 

# 9\. Task Assignment 

### 9.1 Ownership Summary 

**Jhervis A — Customer features and the order domain.** Customer route (menu, cart, confirm, cancel,  status lists, claim panel, collect), the DFA module and workflow, schema and menu seed, order/menu  repositories, shared UI and project scaffold. 

**Lars B — Kitchen, authentication and persistence.** Kitchen board, tickets, item checks, product  totals, approve, login, route guard, password hashing, staff account, the SQLite/kvvfs integration and  the independent DFA test suite. 

This follows the brief's suggested split, adjusted for workload: the brief's Customer list is UI-heavy (three-panel kiosk, cart, steppers), while Kitchen plus authentication is logic-heavy. To even them out,  the **DFA/workflow went to Member A** and the **SQLite/kvvfs integration went to Member B**; Member B  also writes the DFA tests, so each member deeply understands the part the other built. Both members  work across UI, application logic, database operations and tests for their features; neither is "the  frontend person" or "the backend person." 

### 9.2 Master Task Table 

Effort is in focused hours, ±30%. Phase numbers refer to Section 11\.

| Task ID  | Feature /   Task | Assigned   Member | Responsibilities  | Estimated   Effort | Dependencies | Deliverable |
| :---- | :---- | :---- | ----- | :---- | :---- | :---- |
| **F1**  | Project   scaffold and  app shell | A (rev. B)  | Vite \+ TS \+   Tailwind \+   React \+   HashRouter; ESLint/Prettier;  folder skeleton;  five routes with  placeholder   pages; color tokens | 5 h  | None  | App runs at  localhost;  all routes   reachable; lint passes |

| F2  | SQLite   WASM \+   kvvfs   validation   spike | B (rev. A)  | Prove init,   create/insert/read/update/delete, refresh   persistence,   reopen, vite  build \+   preview, and   Node in  memory test   path; record   pinned version | 6 h  | None   (scratch   project) | SPIKE\_REPO RT.md with  pass/fail per  check |
| :---- | :---- | :---- | :---- | :---- | :---- | :---- |
| **F3a**  | Domain and  data   contracts | A (rev. B)  | Turn Section   7.2 order/menu  types and   repository   interfaces into  files | 3 h  | None  | shared/types,   shared/contracts/repositories.ts merged |
| **F3b**  | DFA, auth and service  contracts | B (rev. A)  | Result/error   types, auth   types, service  interfaces, DFA  signatures | 3 h  | None  | shared/types/auth.ts ,   result.ts,  contracts/ services.ts merged.   **Milestone   M1** |
| **F4**  | Database   layer | B (rev. A)  | sqlite.ts,   database.ts  (run/all/one/ transaction),  storage.ts,   error mapping,  in-memory variant for tests  | 7 h  | F2  | Typed Db  object; fails  with   StorageError rather   than crashing |

| F5  | Schema   migration   001 and   menu seed | A (rev. B)  | Tables, indexes,  user\_version runner, menu  seed from the  wireframe | 4 h  | F3a; runs on  F4 | Fresh and   refreshed   starts both  correct; Seed idempotent |
| :---- | :---- | :---- | :---- | :---- | :---- | :---- |
| **F6**  | DFA module  and order   workflow | A (rev. B)  | orderDfa.ts  (pure),   orderWorkflow .applyEvent  with   transaction and  timestamps | 9 h  | F3a;   transaction  helper from  F4 (pure   DFA part   has no   dependency ) | All   transitions   in 5.2 work;  invalid ones  rejected   without   writes |
| **F7**  | Order-code  generator   and Notice  component | A  | Letter \+ 5 digits,  uniqueness   retry; "Action   not allowed"   notice | 3 h  | F3a  | Unit-tested  generator;   reusable   notice |
| **F8**  | Fatal   storage   screen and  bootstrap   wiring | A (rev. B)  | bootstrap.ts sequence,   failure screen  with Retry | 3 h  | F4 failure   type | Simulated   storage   failure   shows the   screen |
| **F9**  | Independen t DFA test   suite | B (rev. A)  | Write tests   straight from   the 5.2 matrix,  before reading  A's code | 4 h  | Contract   only | All 20 (state,  input) pairs  covered;   passes   against F6 |
| **C1**  | Customer   page shell | A  | Three-panel   kiosk layout   matching the   wireframe;   mode switching  (menu / cart /  status) | 5 h  | F1  | /customer  shows the   layout with  static data |

| C2  | Menu   browsing | A  | Category rail, 3- column item   grid, images,   repository   wiring | 7 h  | C1, F5   (mock first) | Selecting a  category   shows its   items from  SQLite |
| :---- | :---- | :---- | :---- | :---- | :---- | :---- |
| **C3**  | Cart and   draft order | A  | Add item, \+ / −   stepper, remove at 0, badge total, "View your orders", draft  persists across refresh | 10 h  | C2  | Cart   survives   refresh;   quantities   correct |
| **C4**  | Confirm and  cancel | A  | Confirm (empty-cart   rule), cancel, "Action not allowed" notice, DFA integration | 5 h  | C3, F6  | Valid moves  succeed;   invalid ones  show notice  and change  nothing |
| **C5**  | Status lists  | A  | *Preparing* and  *Now Serving* panels with periodic refresh | 5 h  | C1, F5  | Lists reflect  DB within a  few seconds |
| **C6**  | Claim panel  and collect | A  | QR from order code, code display, status text, Collect,  reset to menu | 6 h  | C4  | Collect   works only  when Ready |
| **C7**  | Customer   tests | A  | Service tests(add, quantity, confirm, cancel, collect) and   component checks | 6 h  | C3–C6  | Customer   tests green |
| **K1**  | Password   hashing | B  | PBKDF2-HMAC SHA-256, random salt, constant-time  compare, iteration benchmark | 4 h  | F3b  | Hash/verify  tests; timing  recorded |

| K2  | Staff   repository   and   AuthService | B  | findByUsername, login, session,isStaff, role  denial | 7 h  | F4, K1  | Valid staff logs in; wrong password and non staff are   refused |
| :---- | ----- | :---- | :---- | :---- | ----- | :---- |
| **K3**  | Login page  | B  | Form, error messages, loading state,redirect on success | 4 h  | K2 (mock   first), F1 | /kitchen/login works  end to end |
| **K4**  | Route guard  and logout | B  | RequireStaff, redirect, logout  control | 3 h  | K2  | /kitchen  unreachable  without   login |
| **K5**  | Kitchen   board | B  | Six-slot grid,ticket card, elapsed timer,  red/green header, "+N   waiting" | 9 h  | F1, F3   (mock   orders first) | Board renders Preparing orders from  SQLite |
| **K6**  | Item checks  | B  | Per-line checkboxes,   prepared\_qty persistence, confirm enable  rule | 6 h  | K5  | Progress   survives   refresh |
| **K7**  | Product   totals panel | B  | Aggregate query, grouped  by category | 5 h  | K5  | Totals match   visible tickets |
| **K8**  | Approve flow | B  | approve Through workflow, notices, ticket  removal, Ready appears under Now Serving  | 4 h  | K6, F6   (mock workflow   first) | Approve works once, never twice |

| K9  | Staff seed,   provisioning  and demo   tools | B  | Seed with real hasher, document credentials,staff-only Reset  and "load sample orders" | 3 h  | K2, F5  | Fresh start has a  working staff login; reset recovers a  stuck state |
| :---- | ----- | :---- | :---- | :---- | :---- | :---- |
| **K10**  | Kitchen,   auth and   database   tests | B  | Login/guard/role tests, kitchen service tests, persistence checklist, storage-failure tests | 7 h  | K2–K9  | Kitchen   tests green;  manual   checklist   signed |
| **I1**  | Integration  wiring | Both (A 4 h,  B 4 h) | Swap mocks for  real services;   verify routes,   DB operations,  role checks | 8 h total  | All feature   tasks | VITE\_USE\_M OCKS  unused in   the final   build |
| **I2**  | Integration  and system  tests | Both (A 5 h,  B 5 h) | Full order flow  tests; invalid   transitions;   persistence on  refresh | 10 h total  | I1  | Section 12   integration  cases pass |
| **I3**  | Cross  review and  bug fixing | Both (A 6 h,  B 6 h) | Each member  reviews and   tests the   other's feature;  fix issues | 12 h total  | I2  | Issue list   closed |
| **D1**  | Documentat ion | A 4 h   (manual,   README) ·  B 4 h (DFA.md,   report   diagrams) | Rewrite manual  for the Vite   build; DFA formalization  | 8 h total  | I1  | Docs   merged |
| **D2**  | Demo   preparation | Both (2 h   each) | Script, sample  data, rehearsal  on a clean   profile | 4 h total  | I2  | Demo script  verified |
| **P1**  | UI   refinement | Both (5 h   each, own   feature) | Match   wireframe   spacing/colors;  empty states | 10 h total  | I1  | Visual check  against the  wireframe |

### 9.3 Member A — Task Breakdown

| Task  | Why it is needed  | Main files  | Acceptance criteria  | How A works   independently |
| :---- | :---- | ----- | ----- | :---- |
| F1  | Everyone needs a  running shell | vite.config.ts,   src/app/\*, index.html | npm run dev and  npm run build  succeed; routes load | Starts day 1; no   dependency |
| F3a  | Freezes the   Customer/Order  shapes | shared/types/order.t s, menu.ts,   contracts/repositori es.ts | Compiles; B has   reviewed | None needed |
| F5  | Defines the   database both   rely on | db/migrations/\*,   db/seed/menuSeed.ts | Tables match Section  6; seed runs once  only | Tests against F2's  in-memory helper  before F4 is   merged |
| F6  | DFA is the core   grading item | domain/orderDfa.ts,  orderWorkflow.ts | Matrix in 5.2 exactly;  rollback on rejection | Pure DFA needs   nothing; workflow  uses an in-memory  Db |
| F7, F8  | Reused by both  features | shared/utils/orderCo de.ts, shared/ui/\*,  app/bootstrap.ts | Codes unique and  well-formed; failure  screen displays | Own files only |
| C1–C6  | The Customer   experience | features/customer/\*\* ,   data/menuRepository. ts, data/orderRepository .ts | Each row of 2.1 FR 01 to FR-08   demonstrable | Uses data/mock/\* until real   repositories   merge; contracts are frozen  |
| C7  | Proves Customer  behavior | features/customer/\*. test.ts | Tests cover Section  12.2 | In-memory DB |

### 9.4 Member B — Task Breakdown

| Task  | Why it is   needed | Main files  | Acceptance   criteria | How B works   independently | Status |
| :---- | :---- | :---- | :---- | :---- | :---- |
| F2  | Removes the   biggest   technical   unknown early | scratch project,   docs/SPIKE\_REPORT.md | All eight checks in  Section 12.4   recorded | Starts day 1 in a   scratch folder | Done |
| F3b  | Freezes auth   and service   shapes | shared/types/auth.ts,  result.ts, contracts/services.ts | Compiles; A has  reviewed | None needed | Done |
| F4  | One safe door  to SQLite | db/sqlite.ts,   database.ts,   storage.ts, errors.ts | Typed helper;   transaction   rollback works | Builds from F2   results | Not yet |
| F9  | Independent   verification of  the DFA | domain/orderDfa.test.ts | Every pair in the  matrix asserted | Written from the  table; does not   need A's code to  be finished | Not Yet |
| K1–K4, K9  | Local   authentication | auth/\*\*,   features/kitchen/LoginPage.tsx,   db/seed/staffSeed.ts | FR-09, FR-10, FR 17 demonstrable | Mock   AuthService and  in-memory staff  repository | Not yet |
| K5–K8  | The Kitchen   experience | features/kitchen/\*\*,  data/kitchenOrderQuer ies.ts | FR-11 to FR-15   demonstrable | Mock orders from  data/mock; mock  workflow until F6  merges | Not yet |
| K10  | Proves Kitchen  and auth   behavior | features/kitchen/\*.te st.ts, auth/\*.test.ts,  tests/manual/ | Tests cover   Sections 12.3 and  12.4 | In-memory DB | Not yet |

### 9.5 Shared Responsibilities and Non-Blocking Rules 

| Shared item  | Primary / reviewer  | Deliverable  | How the other member   proceeds meanwhile |
| :---- | :---- | :---- | :---- |
| Scaffold (F1)  | A / B  | Running shell  | B builds F2 in a scratch project,  then ports files |
| Contracts (F3a,  F3b) | A \+ B / each other  | Interface files (M1)  | Section 7 already contains the  full signatures, so work can  begin from this document |
| Schema (F5)  | A / B  | Migration 001  | B uses the in-memory mocks;  staff table DDL is written by B  inside the same PR |
| DB layer (F4)  | B / A  | Db helper  | A tests with F2's in-memory  helper and mocks |
| DFA/workflow   (F6) | A / B  | step, applyEvent  | B uses a mock workflow that  always succeeds, replaced in I1 |
| Git conventions  | Both  | Section 13  | Agreed in one 30-minute call  at the start |

### 9.6 Workload Comparison 

| Category  | Member A  | Member B |
| :---- | :---- | ----- |
| Foundation and shared (F tasks)  | 27 h (F1 5, F3a 3, F5 4, F6 9, F7  3, F8 3\) | 20 h (F2 6, F3b 3, F4 7, F9 4\) |
| Feature work  | 44 h (C1–C7)  | 52 h (K1–K10) |
| Integration, docs, demo, polish  | 26 h  | 26 h |
| **Total**  | **97 h (49.7%)**  | **98 h (50.3%)** |

Complexity check beyond hours: A carries the largest UI (the three-panel kiosk) and the DFA core; B  carries the technical-risk items (kvvfs, hashing, secure-context issue) and the most testing. If the spike  (F2) reveals more integration trouble than expected, move **C7** (6 h) or **F7** (3 h) from B's attention to A, or  move the staff-only demo tools from K9 to a stretch list. Either adjustment keeps the split within 45– 55%.

# 

# 10\. Independent Development Strategy 

There is no frontend/backend integration step. Integration happens at **three seams**: (1) the shared  contracts, (2) the composition root app/services.ts, and (3) the database schema. If those are stable,  the two members can work in parallel for most of the project. 

### 10.1 Shared Contracts (Milestone M1) 

Before any feature work, the following are merged to main (tasks F1, F3a, F3b, about one working  session for both): 

• Type definitions: Order, OrderLine, MenuItem, ProductTotal, Session, Result, AppError. • Interface files: MenuRepository, OrderRepository, StaffRepository,  

CustomerOrderService, KitchenService, AuthService, OrderWorkflow, and the DFA  function signatures (Section 7). 

• Schema document: Section 6 of this plan is the agreed schema until migration 001 merges. • Routing: all five routes registered with placeholder pages. 

After M1, contract changes follow a short rule: message the other member, open a PR that touches only  the contract and the code that must change with it, get a review. 

### 10.2 Feature Ownership 

See Section 9\. In short: A owns features/customer, domain, order/menu data and schema; B owns  features/kitchen, auth, db engine files, kitchen queries and staff data. Each member completes their  feature through all layers: UI, service, repository, SQL, tests. 

### 10.3 Mocking Strategy 

| Mock  | Location  | Used by  | Replaced when |
| :---- | :---- | :---- | :---- |
| In-memory MenuRepository and  OrderRepository with fixture orders  (some PREPARING, some READY) | src/data/mock/  | Both, from M1  | I1 (or earlier,   once F4 \+ F5   merge) |
| Mock OrderWorkflow (always applies the  event in memory) | src/data/mock/  | B (K8)  | F6 merged |
| Mock AuthService (accepts one fixed  login) | src/auth/mock/  | A (route tests),  B (until K2) | K2 merged |
| In-memory SQLite database (no kvvfs)  | db/sqlite.ts  option | Both, for   repository and  service tests | Never; used   permanently for  tests |

How it works: app/services.ts builds either mock or real implementations depending on  VITE\_USE\_MOCKS. UI code only ever sees the interface. 

**Parity rule:** a single **contract test suite** per repository interface runs against both the mock and the real  implementation. If both pass the same tests, swapping at I1 is low risk.

### 10.4 Keeping Screens Fresh in a One-Tab App 

Only one route is visible at a time, so no cross-tab or storage-event synchronization is needed (explicitly  out of scope). Each screen reads fresh data (a) when it mounts, (b) after every user action, and (c) on a  2-second timer while mounted (side lists, kitchen tickets). The kitchen elapsed-time labels tick once per  second locally from confirmed\_at. Navigating from Customer to Kitchen and back therefore always  shows current data. 

### 10.5 Critical Path and Dependency Management 

| F2 spike ─► F4 DB layer ┬─► F5 schema/seed ────────────┐                         └─► F6 workflow (transaction)─┤F1 scaffold ─► C1..C6 (on mocks) ────────────────────────┼─► I1 integration ─► I2 tests ─► D/PF1 scaffold ─► K1..K9 (on mocks) ────────────────────────┘ |
| :---- |

• **Critical path:** F2 → F4 → F5/F6 → I1. It is mostly Member B early, so B starts F2 on day 1 while A  builds the scaffold. 

• **Features do not wait for the database:** they run on mocks until F4/F5 land. 

• **Waiting rule:** if a task is blocked for more than half a day, switch to the next unblocked task on  your own list, and tell the other member. 

• **Daily 10-minute check-in:** what merged, what is blocked, which contract (if any) changed. 

### 10.6 Integration Approach (I1) 

1\. Confirm both repositories pass the shared contract tests against the real database. 2\. Flip VITE\_USE\_MOCKS off, one service at a time (menu → orders → workflow → auth). 3\. Run the Section 12.5 flow by hand once, then automate it (I2). 

4\. Delete mock wiring from services.ts; keep mock files only for tests. 

# 11\. Development Roadmap 

No calendar dates are given in the project documents, so the roadmap uses **effort** (focused hours) and  ordering only. 

### 11.1 Milestones

| Milestone  | Meaning  | Reached when |
| :---- | :---- | :---- |
| **M0** Plan confirmed  | Decisions D1 and the \[Open\] items   answered | Phase 1 done |
| **M1** Foundation ready  | Scaffold, contracts, routes merged  | F1, F3a, F3b merged |
| **M2** Persistence proven  | SQLite \+ kvvfs validated, DB layer merged  | F2, F4 merged |
| **M3** Features complete on  real or mock data | Customer and Kitchen screens working  | C1–C6, K1–K9 done |
| **M4** Integrated  | Everything on real database and DFA  | I1 done  |
| **M5** Tested  | Test plan passes  | I2, I3 done |
| **M6** Demo-ready  | Docs, polish, rehearsed demo  | D1, D2, P1 done |

### 11.2 Phases

| Phase  | Objectives  | Tasks and   assignment | Deliverables  | Completion  criteria | Dependenci es | Parallel   activities |
| ----- | :---- | :---- | ----- | ----- | :---- | :---- |
| **1\.   Requiremen ts and   planning**  (about 2 h   each,   outside the  97/98 h) | Confirm   requiremen ts,   decisions,   ownership | Both: read   this plan,   answer   \[Open\]   items G-03,  G-07, G-09,  G-15 and   decision D1;  set up the   repository | DECISIONS. md; repo   created | Every   \[Open\] item  has an   answer or a  recorded   default | None  | Both |
| **2\. Technical  validation   and setup**  (A 12 h, B 16  h) | Remove the  SQLite risk;  fix contracts | A: F1, F3a,   F5. B: F2,   F3b, F4 | Running   shell;   contracts;   SPIKE\_REPO RT.md; DB   layer;   migration   001 | M1 and M2  reached; all  spike checks  recorded | F2 before   F4; F5 after  F3a | A builds F1  while B   runs F2 |
| **3\.   Independen t feature   developmen t** (A 59 h, B  56 h) | Build both   features   end to end | A: F6, F7,   F8, C1–C7.   B: F9, K1–  K10 | Customer   and Kitchen  features   with tests | M3   reached;   feature   tests green  on mocks or  real data | M1; C4   needs F6;   K8 needs F6  (mock until  then) | All of it, in   parallel |
| **4\. Feature   integration**  (A 4 h, B 4 h) | Connect   features to  the shared  modules | Both: I1  | Real   services in   services.t s;   navigation   verified | M4   reached; no  feature   depends on  mocks | Phase 3  | Both verify  their own   feature   first, then   swap |
| **5\. System   testing and refinement**  (A 11 h, B 11  h) | Verify the   full system and fix   defects  | Both: I2, I3  | Passing   Integration suite; closed  issue list  | M5 reached  | Phase 4  | A tests   Customer- to-Ready   path; B   tests   Kitchen and  auth paths,  then swap |
| **6\.   Finalization** (A 11 h, B 11  h) | Polish,   document,  rehearse | Both: D1,   D2, P1 | Manual,   README,   DFA.md,   demo script | M6   reached;   Section 15   checklist   complete | Phase 5  | Docs and   polish in   parallel |

**Total:** A 97 h, B 98 h (about 195 h combined, ±30%). 

### 11.3 Suggested Order Inside Phase 3 

| Step  | Member A  | Member B |
| :---- | :---- | :---- |
| 1  | F6 pure DFA, then F7  | F9 DFA tests (from the table), K1 hashing |
| 2  | C1 shell, C2 menu  | K2 AuthService, K3 login page |
| 3  | C3 cart (largest task)  | K4 guard, K5 board (largest task) |
| 4  | F6 workflow, F8, C4 confirm/cancel  | K6 checks, K7 totals |
| 5  | C5 status lists, C6 claim and collect  | K8 approve, K9 seed and demo tools |
| 6  | C7 tests  | K10 tests |

# 12\. Testing Strategy 

**Environment:** one browser tab, one origin. Multi-tab, concurrent access and multi-device testing are **not** part of MVP acceptance. 

**Tooling:** Vitest for unit, repository, service and integration tests using an in-memory SQLite WASM  database (the npm package supports Node only for non-persistent databases, which is enough here).  Persistence through kvvfs is verified in a real browser, by the spike (F2) and a manual checklist  (tests/manual/). Optional stretch: one Playwright smoke test of the happy path. 

### 12.1 DFA Tests (written by B from the matrix, F9; run against A's code)

| ID  | Case  | Expected |
| ----- | :---- | ----- |
| D-01  | Initial state of a new order  | ORDERING |
| D-02  | Each of the five valid transitions in 5.2  | Returns ok with the documented next  state |
| D-03  | All 15 remaining (state, input) pairs  | Returns not-ok (parameterized over the  matrix) |
| D-04  | Happy path confirm → approve → collect  | Ends in PICKED\_UP; isAccepting is  true only here |
| D-05  | Cancel from ORDERING and from PREPARING  | CANCELLED, not accepting |
| D-06  | Cancel from READY  | Rejected |
| D-07  | Skipping stages: ORDERING \+ approve, ORDERING \+  collect, PREPARING \+ collect | Rejected |
| D-08  | Terminal states (PICKED\_UP, CANCELLED) with  every input | Rejected |
| D-09  | allowedEvents for every state  | Matches the matrix exactly |
| D-10  | Workflow with an invalid event  | NOT\_ALLOWED; status and all   timestamps unchanged in the database |
| D-11  | Workflow with a valid event  | Status and the right timestamp updated  in one transaction |
| D-12  | No code outside orderWorkflow calls   updateStatus | Scan test passes |

### 12.2 Customer Tests (Member A, C7)

| ID  | Case |
| :---- | :---- |
| CU-01  | Menu shows 4 categories and the correct items per category |
| CU-02  | First Add creates a draft with a valid, unique code |
| CU-03  | Adding the same item twice gives quantity 2 (one line) |
| CU-04  | Stepper minus to 0 removes the line; badge equals total quantity |
| CU-05  | Refresh keeps the draft and its quantities |
| CU-06  | Confirm with an empty cart is refused (EMPTY\_CART) |
| CU-07  | Confirm moves to PREPARING; the code appears in the Preparing list |
| CU-08  | Cancel in ORDERING and in PREPARING works; cancel in READY shows "Action not  allowed" |

| ID  | Case |
| :---- | :---- |
| CU-09  | Status view displays the right label for each state |
| CU-10  | Collect before Ready is refused; collect when Ready reaches PICKED\_UP and resets the  screen |
| CU-11  | Order codes: format (letter \+ 5 digits), uniqueness on collision |

### 12.3 Kitchen and Authentication Tests (Member B, K10) 

| ID  | Case |
| :---- | :---- |
| AU-01  | Correct staff credentials log in; session created |
| AU-02  | Wrong password refused with the generic message |
| AU-03  | Unknown username gets the **same** message as AU-02 |
| AU-04  | Valid credentials with a non-staff role are denied (AUTH\_FORBIDDEN) |
| AU-05  | Opening /kitchen without a session redirects to /kitchen/login |
| AU-06  | After logout, going back to /kitchen redirects again |
| AU-07  | The database stores no plaintext password; two users with the same password get  different salts and hashes |
| AU-08  | Missing crypto.subtle shows the secure-context message instead of crashing |
| AU-09  | Session role edited to staff in sessionStorage but the database user is not staff:  isStaff() is false (shows the guard re-checks the database; also documents the  limits of client-side security) |
| KI-01  | Board lists exactly the PREPARING orders, oldest first, max six |
| KI-02  | Elapsed time starts from confirmed\_at and survives refresh |
| KI-03  | Confirm stays disabled until every line is checked; checks survive refresh |
| KI-04  | Approve moves the order to READY; it leaves the board and appears in Now Serving |
| KI-05  | Approving an order that is not PREPARING is refused; approving twice is refused |
| KI-06  | Product totals equal the sums of lines across PREPARING orders |

### 12.4 Database Tests (B owns, A reviews)

| ID  | Case |
| :---- | :---- |
| DB-01  | Initialization on an empty storage succeeds |
| DB-02  | Tables created (all five, plus the one\_draft index) |
| DB-03  | Insert works |
| DB-04  | Read returns what was written |
| DB-05  | Update works |
| DB-06  | Delete works |
| DB-07  | **Refresh** the page: data is still there |
| DB-08  | **Close and reopen** the database: data is still there |
| DB-09  | Migration and seeding run twice with no duplicates |
| DB-10  | Foreign keys enforced (inserting a line for a missing order fails); CHECK constraints  reject bad status and quantity |
| DB-11  | Transaction rollback leaves no partial writes |
| DB-12  | Simulated storage failure (throwing storage / quota exceeded) produces the fatal  storage screen |
| DB-13  | Same checks pass on vite build \+ vite preview, not only the dev server |

DB-01 to DB-08 are the validation spike (F2) and must pass **before** features are integrated. 

### 12.5 Integration Tests (both members, I2)

| ID  | Flow |
| :---- | :---- |
| IT-01  | **Full flow:** Customer adds items → confirm → order persisted → Kitchen sees it →  checks all lines → approve → Customer sees it under Now Serving → collect →  PICKED\_UP (accepting) |
| IT-02  | Cancel while ordering; cancel while preparing (Kitchen board no longer shows it) |
| IT-03  | Collect before approve; approve twice; confirm twice — each shows "Action not  allowed", state unchanged |
| IT-04  | Refresh at each state; status is preserved |
| IT-05  | Three orders in progress at once; the board, side lists and totals agree |
| IT-06  | Non-staff and unauthenticated access to /kitchen is blocked through normal  navigation |

### 12.6 Responsibilities and Cross-Review 

Each member writes tests for their own feature, and **reviews and runs** the other's. I3 is a dedicated  hour-block where each member uses the other's feature without reading the code, as a user would. 

# 13\. Git and Collaboration Workflow 

**Model:** one shared repository; main is always runnable; short-lived feature branches; every change  merged by pull request reviewed by the other member. 

### 13.1 Branches 

| Pattern  | Use  | Example |
| :---- | :---- | :---- |
| main  | Always builds and passes tests |  |
| feat/\<area\>-\<topic\>  | A feature or task  | feat/customer-cart,   feat/kitchen-board |
| chore/\<topic\>  | Tooling and setup  | chore/scaffold |
| test/\<topic\>  | Tests only  | test/dfa-suite |
| docs/\<topic\>  | Documentation  | docs/user-manual |
| spike/\<topic\>  | Throwaway experiments  | spike/kvvfs |

Branch from the latest main; keep branches to about one task (F/C/K ID) and merge within a few days. 

### 13.2 Commits 

Format: type(scope): short imperative summary, with the task ID in the body when helpful. 

• Types: feat, fix, test, docs, chore, refactor. 

• Scopes: customer, kitchen, auth, dfa, db, shared, app. 

• Examples: feat(customer): add cart quantity stepper, test(dfa): cover invalid  transitions (F9), fix(db): enable foreign keys on open. 

• Small commits that each build and pass tests. 

### 13.3 Pull Requests and Reviews 

1\. Rebase or merge main into your branch before opening the PR. 

2\. PR description: task ID, what changed, how to check it, screenshots for UI. 

3\. The **other member reviews** (target: within one working day); a review checks the acceptance  criteria in Section 9 and the dependency rule in 4.1. 

4\. Squash-merge into main. Delete the branch. 

5\. PRs that touch shared/contracts, shared/types, db/migrations or routes.tsx get the label  shared and need an explicit approval, not just a glance.

### 13.4 Conflict Prevention 

• Work in your own folders (Section 8.2). Avoid formatting-only changes in files you do not own  (Prettier runs on commit). 

• Pull from main at least daily. 

• Announce migration changes before starting them; **migrations are append-only** after merge  (new file 002\_\*, never edit 001). 

• Tag milestones (m1-foundation, m4-integrated, …) so the team can return to a known good  state. 

### 13.5 Definition of Done (per task) 

Acceptance criteria met; tests added and passing; lint and type-check clean; reviewed and merged; no  leftover debug code; docs updated if behavior or contracts changed. 

# 14\. Risks and Recommendations 

### 14.1 Technical Risks

| ID  | Risk  | Impact  | Likelihood  | Prevention / mitigation |
| :---- | :---- | :---- | :---- | :---- |
| T-01  | SQLite WASM does not  load or behave   correctly under Vite \+  TypeScript (config,   .wasm path,   optimizeDeps) | High: blocks  everything | Medium  | F2 spike first;   optimizeDeps.exclude; verify build \+ preview, not only dev; pin an exact  version; record in SPIKE\_REPORT.md |
| T-02  | kvvfs is main-thread  only, so queries run on  the UI thread | Low at this  scale | Certain  | Accept; keep queries small and  indexed; no workers. Do not try to  move SQLite into a worker |
| T-03  | Browser quirks:   incognito/guest modes  reduce or disable   persistence | Medium:   data loss in  demo | Medium  | Demo on a normal profile; startup  check writes and reads a test value  and shows a warning if persistence  fails |
| T-04  | Storage limit (\~5 MB,  text-encoded pages)  reached | Medium:   writes fail | Low  | Storage-usage check with warning;  staff Reset; no images or blobs in the  database; handle write failure   gracefully |
| T-05  | Database initialization  failure, or two   connections opened by  React Strict Mode / hot reload | High  | Medium  | Initialize once in bootstrap.ts before React mounts; singleton  connection; close on hot-reload  dispose; fatal screen with Retry |

| T-06  | Data loss when site  data is cleared or origin  changes   (localhost:5173 vs  4173, localhost vs  LAN IP) | Medium  | High  | Document in the manual; demo from  one origin; staff demo tool reloads  sample data |
| :---- | :---- | ----- | :---- | :---- |
| T-07  | crypto.subtle  unavailable over plain  HTTP on a LAN address | High for   Kitchen   login | High if   demoed   over LAN | Demo on localhost; clear error  message (CRYPTO\_UNAVAILABLE); if  LAN access is truly needed, serve over  HTTPS locally or accept a pure-JS  PBKDF2 fallback (decision for the  team) |
| T-08  | PBKDF2 at high   iteration counts feels  slow on the demo PC | Low  | Medium  | Benchmark in K1; start at the OWASP recommended count for PBKDF2- HMAC-SHA-256 and lower only with a  recorded reason; iterations stored per  user |
| T-09  | Client-side route guard  mistaken for real   security | Medium:   credibility   in the   defense | Medium  | State plainly in README, manual and  report that the guard is functional  access control, not enforcement; AU 09 documents the limit |
| T-10  | DFA implemented in  two places or bypassed | High:   breaks the   project's   core | Low–  Medium | One module; only orderWorkflow writes status; D-12 scan test; review  checklist |
| T-11  | SQLite WASM version  drift (kvvfs changed in  3.52) | Low–  Medium | Low  | Pin exact versions in package.json;  no upgrades after M2 |
| T-12  | Opening   dist/index.html by  double-click does not  work (as the old   manual says) | Medium:   demo   failure | High  | Manual rewritten; npm run preview script; README troubleshooting |

### 14.2 Collaboration Risks

| ID  | Risk  | Impact  | Likelihood  | Mitigation |
| ----- | :---- | :---- | :---- | :---- |
| C-01  | Uneven workload   (Customer UI larger than  expected, or kvvfs harder  than expected) | Medium  | Medium  | Re-check hours at M2 and M3;  rebalancing options named in 9.6 |
| C-02  | Shared-file merge   conflicts | Medium  | Medium  | Split order repository; routes and  services created once; PRs small |
| C-03  | Unclear ownership  | Medium  | Low  | Section 8.2 table; one owner per  folder |
| C-04  | Late integration surprises  | High  | Medium  | Shared contract tests for mock and  real repositories; swap services one  at a time |
| C-05  | One member blocked by  the other's unfinished task | Medium  | Medium  | Mocks, frozen contracts, waiting rule  (10.5) |
| C-06  | Contract changes without  notice | High  | Medium  | Contract PR rule after M1; shared label |

### 14.3 Scope Risks 

| ID  | Risk  | Mitigation |
| :---- | :---- | :---- |
| S-01  | Adding libraries beyond Section 3 (state  libraries, UI kits, ORMs) | Any new dependency needs a one-line  justification in DECISIONS.md and the other  member's agreement |
| S-02  | Over-building the Kitchen (item checks,  timers) beyond what the wireframe shows | Build exactly what the wireframe shows; extras  go to the future list |
| S-03  | Spending time on multi-tab or multi-device  sync | Explicitly out of scope; no task covers it |
| S-04  | Inventing states or transitions (e.g. a "Ready  cancelled" path) | Only the five documented transitions; changes  need written agreement |
| S-05  | Perfecting visuals before function  | P1 polish is scheduled last |

# 14.4 MVP vs. Future Improvements

| In the MVP  | Future improvements only (no MVP effort) |
| :---- | :---- |
| Customer and Kitchen routes in one app  | Multiple tabs sharing the database; cross-tab sync;  storage events; Web Locks |

| SQLite WASM \+ kvvfs in one tab  | Multiple devices sharing orders; network sync |
| :---- | :---- |
| Local staff login with hashing and role check  | Backend server, REST API, cloud database |
| Five-state DFA with five transitions  | Secure server-side authentication |
| Simple menu and cart  | Payments, inventory, promotions, order-history  reports, menu customization |
| Kitchen cancel is **not** included  | Kitchen-side cancel; a "Start new order" control  while an order is in progress (G-15, G-16) |

# 15\. Final Project Checklist (MVP Deliverables) 

**Architecture and setup** 

• ☐Vite \+ TypeScript \+ Tailwind project builds with npm run build and runs with npm run dev and npm run preview 

• ☐No backend, API server or external service anywhere in the repository 

• ☐SPIKE\_REPORT.md shows DB-01 to DB-08 passing; sqlite-wasm version pinned • ☐Startup handles storage failure with a clear screen 

**DFA** 

• ☐orderDfa.ts matches the matrix in 5.2 exactly; accepting state is Picked Up only • ☐Invalid actions show "Action not allowed" and change nothing 

• ☐Only orderWorkflow writes order status; D-01 to D-12 pass 

**Customer** 

• ☐Menu by category from SQLite; add, stepper, remove, badge 

• ☐Cart persists across refresh 

• ☐Confirm, cancel, status, order code and QR, Preparing and Now Serving lists, collect **Kitchen and authentication** 

• ☐Login with hashed, salted passwords; no plaintext in the database 

• ☐Role staff required; non-staff denied; unauthenticated access redirected • ☐Logout works 

• ☐Ticket board, item checks, product totals, approve 

**Database** 

• ☐Five tables with constraints from Section 6; migrations idempotent; seeds idempotent • ☐Data survives refresh and reopen 

**Testing**  
• ☐DFA, customer, kitchen/auth, database and integration suites pass (Section 12\) • ☐Cross-review (I3) complete; issue list closed 

**Documentation and demo** 

• ☐User manual rewritten for the Vite build (replaces the index.html instructions) • ☐README: run instructions, demo credentials (labeled as demonstration values), limitations • ☐DFA.md with formal definition, diagram, and the partial-δ note 

• ☐Security limitations stated honestly 

• ☐Demo rehearsed on a clean browser profile at localhost, one tab 

# 16\. Final Review and Items to Confirm 

### 16.1 Three-Perspective Review 

**Software architect.** The design uses the four required technologies and adds only React, Vitest and a QR  library. There is no backend. The main technical constraint (kvvfs is main-thread only) was verified  against the official docs and shapes the design instead of being worked around. Layers depend only  downward; the DFA is a pure module used by both features. 

**Project manager.** About 97 h versus 98 h. Estimates carry ±30% uncertainty, concentrated in F2/F4  (kvvfs), C3 (cart) and K5 (board). Re-check at M2 and M3. No calendar dates were invented. 

**Development team member.** Each member owns complete features across UI, service, SQL and tests.  Contracts are written out in Section 7, so work can start immediately on mocks. The remaining coupling  is deliberate and small: contracts, services.ts, and the schema. 

### 16.2 Corrections Applied to Earlier Sections 

Section 9.6 says to rebalance by moving C7 or F7 "from B's attention to A". That wording is wrong: both  tasks already belong to A. The intended rebalancing is the reverse. If B runs over, A takes over **D1's  DFA.md** (4 h) or part of **K10**'s test writing (about 3 h); if A runs over, B takes over **F8** (3 h) or **C7**'s service  tests (about 3 h). 

### 16.3 Decisions and Confirmations Needed Before Phase 2

| \#  | Item  | Default if unanswered |
| :---- | :---- | :---- |
| 1  | **D1:** React \+ React Router (HashRouter) for the UI  layer | Use React |
| 2  | G-03 final menu: names for the three drinks;  remove or add Carbonara, Palabok, Calamansi, Iced  Tea to match the wireframe | Seed the 12 wireframe items with  named drinks |
| 3  | G-07 login and logout visuals (not in wireframe)  | Minimal page using the Kitchen frame  styling |

| \#  | Item  | Default if unanswered |
| :---- | ----- | :---- |
| 4  | G-09 red/green meaning on ticket headers  | Red \= unchecked lines remain, green \=  ready to confirm |
| 5  | G-10 QR purpose  | Visual claim token only; Collect button  completes the order |
| 6  | G-15 "Start new order" while an order is in progress  | Not included; sample orders come  from the staff demo tool |
| 7  | Docs sentence on "staff account, login, and  encryption" | Implement login with hashing (brief  wins) |
| 8  | PRODUCT/QTY panel: total quantity or remaining  quantity | Total quantity |
| 9  | Demo environment: localhost only, or LAN access  (needs HTTPS or a pure-JS hasher) | localhost only |

