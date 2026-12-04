# Manual Browser Persistence & Auth Verification Checklist (K10)

> Covers real-browser test cases from `docs/DEVELOPMENT_PLAN.md` Sections 12.3 and 12.4 that require a live browser `kvvfs` (`localStorage`) + `sessionStorage` environment (`DB-07`, `DB-08`, `DB-12`, `DB-13`, `AU-05`, `AU-06`, and `K9b`).

---

## Pre-Flight Environment Rules

- Use a **normal browser profile** (not Incognito/Guest mode, which may block or restrict `localStorage`).
- Keep **one browser tab** open for the kiosk (kvvfs has no cross-tab locking).
- Test on **`http://localhost:5173`** (`npm run dev`) first, then separately on **`http://localhost:4173`** (`npm run build && npm run preview`). Remember that `5173` and `4173` are **different browser origins** with separate SQLite databases.
- Demo staff credentials (from `src/auth/authConfig.ts`): username **`kitchen`**, password **`kitchen-demo-2026`**.

---

## 1. Dev Server Checks (`npm run dev` on `http://localhost:5173`)

### Staff Auth & Route Guard (`AU-05`, `AU-06`)
- [ ] **AU-05 (Unauthenticated redirect):** Open `http://localhost:5173/#/kitchen` in a fresh tab (no session) -> immediately redirects to `/#/kitchen/login`.
- [ ] **AU-02 / AU-03 (Invalid credentials):** Submit wrong password (`kitchen` / `wrong`) and unknown user (`nobody` / `wrong`) -> both display the exact same message: `"Incorrect username or password."`.
- [ ] **AU-01 (Valid login):** Sign in with `kitchen` / `kitchen-demo-2026` -> redirects to `/#/kitchen` and shows `Staff: kitchen` in the header.
- [ ] **AU-06 (Logout revokes access):** Click **Logout** -> redirects to `/#/kitchen/login`. Manually navigate to `/#/kitchen` -> redirects back to `/#/kitchen/login`.

### Refresh & Reopen Persistence (`DB-07`, `DB-08`, `KI-02`, `KI-03`)
- [ ] **Customer draft survives refresh (`DB-07`):** Open `/#/customer`, add 2+ items to the cart, and press `F5` -> draft order code, QR, cart badge, and line quantities remain intact.
- [ ] **Kitchen checkboxes & timer survive refresh (`DB-07`, `KI-02`, `KI-03`):** Confirm the customer order, sign in to `/#/kitchen`, check **some** (not all) line items on the ticket, note the `m:ss` elapsed time, and press `F5` -> checked boxes remain checked, header stays red (`#f24e40`), `confirm` remains disabled, and elapsed time continues from `confirmed_at`.
- [ ] **Approve -> Now Serving -> Collect:** Check all remaining lines -> header turns green (`#30c032`) and `confirm` activates -> click `confirm` -> ticket leaves Kitchen board -> navigate to `/#/customer` -> order appears under **Now Serving** -> click **Collect** -> reaches `Picked Up` and resets the screen.
- [ ] **Close and reopen browser tab (`DB-08`):** Confirm a new order, close the tab completely, open a new tab to `http://localhost:5173/#/customer` -> confirmed order still appears under **Preparing**; sign in to `/#/kitchen` -> ticket is still on the board.

### Staff Demo Tools (`K9b`)
- [ ] **Load Samples:** On `/#/kitchen` (with no active customer draft), click **Load Samples** -> success notice reports `Loaded 9 sample orders (6 preparing, 3 ready).`, 6 tickets render on the scrollable Kitchen board, `PRODUCT / QTY` aggregates dynamically, and `/#/customer` shows the 3 ready orders under **Now Serving**.
- [ ] **Active-draft guard:** On `/#/customer`, add 1 item without confirming (leaving an `ORDERING` draft). Return to `/#/kitchen` and click **Load Samples** -> error notice appears and the customer draft is untouched.
- [ ] **Reset DB:** Click **Reset DB** -> inline confirmation banner appears -> click **Confirm Reset** -> page reloads cleanly onto `/#/kitchen` (staff remains signed in), Kitchen board is empty, and `/#/customer` status lists are empty even after another `F5`.

### Storage Failure Screen (`DB-12`)
- [ ] **Simulated storage failure:** Confirm that when storage writes fail (or via DevTools Application -> Storage quota block / `bootstrap.test.ts` DB-12), `FatalErrorScreen` displays the cause and a **Retry** button instead of a blank screen. *(Previously verified in-browser on Firefox per `docs/DECISIONS.md` D4.)*

---

## 2. Production Build Checks (`npm run build && npm run preview` on `http://localhost:4173`)

- [ ] **DB-13a (Build & clean startup):** Run `npm run build && npm run preview` and open `http://localhost:4173/`. Verify both `/#/customer` and `/#/kitchen/login` load with zero console or network errors (offline static assets only).
- [ ] **DB-13b (Auth & Persistence on preview origin):** Log in with `kitchen` / `kitchen-demo-2026`, click **Load Samples**, check a line on one ticket, and press `F5` -> tickets, checked line, and product totals survive refresh on `http://localhost:4173`.
- [ ] **DB-13c (Approve & Collect on preview origin):** Approve one green ticket on `/#/kitchen`, switch to `/#/customer`, confirm it appears under **Now Serving**, and verify Reset DB restores a clean seeded state.

---

## Sign-Off

| Check Group | Tested By | Date | Browser & Version | Result |
| :--- | :--- | :--- | :--- | :--- |
| Dev Server (`localhost:5173`) | | | | Pending |
| Preview Build (`localhost:4173`) | | | | Pending |
