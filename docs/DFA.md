# Formal DFA Specification — Drink Ordering Kiosk (D1)

> **Course:** Automata Theory and Formal Language (CS205-2)
> **Implementation:** `src/domain/orderDfa.ts` (pure automaton) & `src/domain/orderWorkflow.ts` (transactional persistence)
> **Verification:** `src/domain/orderDfa.test.ts` (`D-01`–`D-09`) & `src/domain/orderWorkflow.test.ts` (`D-10`–`D-12`)

---

## 1. Purpose

Every order in the Drink Ordering Kiosk follows a single, deterministic lifecycle governed by a **Deterministic Finite Automaton (DFA)**. The DFA acts as the **single source of truth** on whether a requested action is legal from an order's current state:

- Valid `(state, input)` pairs advance the order to its documented next state and persist the corresponding timestamp in one SQLite transaction.
- Invalid `(state, input)` pairs are rejected with `"Action not allowed."`, leaving the order's state and database row completely unchanged.

---

## 2. Formal 5-Tuple Definition

The order lifecycle automaton is defined as:

$$M = (Q, \Sigma, \delta, q_0, F)$$

| Component | Formal Value | Stored Code (`OrderState` / `OrderEvent`) | Display Label / UI Control |
| :--- | :--- | :--- | :--- |
| **$Q$** (Finite set of states) | $\lbrace\text{Ordering}, \text{Preparing}, \text{Ready}, \text{Picked Up}, \text{Cancelled}\rbrace$ | `'ORDERING'`, `'PREPARING'`, `'READY'`, `'PICKED_UP'`, `'CANCELLED'` | Ordering, Preparing, Ready, Picked Up, Cancelled |
| **$\Sigma$** (Input alphabet) | $\lbrace\text{confirm}, \text{approve}, \text{collect}, \text{cancel}\rbrace$ | `'confirm'`, `'approve'`, `'collect'`, `'cancel'` | Confirm Order, Kitchen `confirm`, Collect, Cancel |
| **$q_0$** (Initial state) | $\text{Ordering}$ | `'ORDERING'` (`INITIAL_STATE`) | Draft created on first item Add |
| **$F$** (Accepting states) | $\lbrace\text{Picked Up}\rbrace$ | `isAccepting(s) === (s === 'PICKED_UP')` | Completed & collected order |
| **$\delta$** (Transition function) | Partial function $\delta: Q \times \Sigma \rightharpoonup Q$ | `step(state, event)` in `src/domain/orderDfa.ts` | Defined in Section 3 below |

---

## 3. Transition Function ($\delta$)

### 3.1 Defined Transitions (5 Valid Pairs)

| Current State (q) | Input (a) | Next State (δ(q, a)) | Actor | Timestamp Recorded |
| :--- | :--- | :--- | :--- | :--- |
| `ORDERING` | `confirm` | `PREPARING` | Customer | `confirmed_at` |
| `PREPARING` | `approve` | `READY` | Kitchen Staff | `ready_at` |
| `READY` | `collect` | `PICKED_UP` | Customer | `picked_up_at` |
| `ORDERING` | `cancel` | `CANCELLED` | Customer | `cancelled_at` |
| `PREPARING` | `cancel` | `CANCELLED` | Kitchen Staff *(also supported by domain/customer service)* | `cancelled_at` |

### 3.2 Complete Transition Matrix (All 20 State–Input Pairs)

Cells marked **✕** are undefined in $\delta$ (15 pairs). Any undefined pair is rejected (`{ ok: false }`) and leaves the order in its current state.

| State \ Input | `confirm` | `approve` | `collect` | `cancel` | Allowed Events |
| :--- | :---: | :---: | :---: | :---: | :--- |
| **`ORDERING`** *(start)* | `PREPARING` | ✕ | ✕ | `CANCELLED` | `['confirm', 'cancel']` |
| **`PREPARING`** | ✕ | `READY` | ✕ | `CANCELLED` | `['approve', 'cancel']` |
| **`READY`** | ✕ | ✕ | `PICKED_UP` | ✕ | `['collect']` |
| **`PICKED_UP`** *(accepting)* | ✕ | ✕ | ✕ | ✕ | `[]` |
| **`CANCELLED`** *(terminal)* | ✕ | ✕ | ✕ | ✕ | `[]` |

---

## 4. State Transition Diagram

```mermaid
stateDiagram-v2
    [*] --> ORDERING: New draft order
    ORDERING --> PREPARING: confirm
    ORDERING --> CANCELLED: cancel
    PREPARING --> READY: approve
    PREPARING --> CANCELLED: cancel
    READY --> PICKED_UP: collect
    PICKED_UP --> [*]

    note right of PICKED_UP
        Accepting state (F)
        Terminal: no outgoing edges
    end note

    note right of CANCELLED
        Non-accepting terminal state
        Ended without completion
    end note
```

---

## 5. Formal Design Notes (Defense Reference)

### 5.1 Partial $\delta$ Instead of a Dead / Trap State
In a strict textbook total DFA, $\delta$ maps every $(q, a) \in Q \times \Sigma$ to a state, often routing illegal inputs to a sink/dead state $q_{\text{dead}}$. However, the kiosk specification explicitly requires that **invalid actions are rejected and the order remains in its current state** (for example, tapping *Collect* while `PREPARING` must not destroy or permanently trap the order).

Accordingly, $\delta$ is modeled as a **partial transition function**:
- Defined pairs return `{ ok: true, from, event, to }`.
- Undefined pairs return `{ ok: false, from, event }`, causing `orderWorkflow.applyEvent(...)` to abort without modifying SQLite and surface `"Action not allowed."` in the UI.

*(Equivalently, if framed as a total transition function with self-loop rejection, every undefined pair maps back to the same state $q$ while emitting a rejection signal — preserving identical language acceptance $L(M) = \lbrace\text{confirm} \cdot \text{approve} \cdot \text{collect}\rbrace$.)*

### 5.2 Accepting vs. Terminal States
- Both `PICKED_UP` and `CANCELLED` are **terminal states** ($\text{allowedEvents} = \emptyset$): once reached, no further events are valid (`D-08`).
- Only **`PICKED_UP`** is in the accepting set $F$. A `CANCELLED` order ended cleanly, but did **not** complete a fulfilled customer transaction (`D-04`, `D-05`).

### 5.3 Why `READY + cancel` Is Rejected (`D-06`)
Once Kitchen Staff approves an order (`PREPARING -> READY`), the drink is already prepared and waiting at the counter (*Now Serving*). Disallowing `cancel` from `READY` prevents cancelling finished drinks and matches the documented transition table.

### 5.4 Boundary: Application Rules Outside the DFA
Not every user interaction is a DFA event. Keeping non-lifecycle rules outside `orderDfa.ts` ensures the automaton stays minimal and faithful to the formal specification:

| Feature / Check | Layer Where Enforced | Why It Is Outside the DFA |
| :--- | :--- | :--- |
| Browsing menu, adding/removing cart items (`+`/`-`) | `CustomerOrderService` | Mutates `order_items` while remaining in `ORDERING`; no state change |
| Empty-cart guard (`EMPTY_CART`) before `confirm` | `CustomerOrderService.confirm()` | Input precondition on cart contents, not a state transition |
| Kitchen per-line checkboxes (`prepared_qty`) & `ITEMS_INCOMPLETE` | `KitchenService.setLinePrepared()` / `approve()` | Operational prep checklist; `confirm` button stays disabled until all lines are checked |
| Kitchen ticket header color (red `#f24e40` / green `#30c032`) & elapsed timer | Kitchen UI (`TicketCard.tsx`) | Pure visual indicator derived from `prepared_qty` and `confirmed_at` |
| *"Now Serving"* list label | Customer UI (`StatusPanel.tsx`) | Display label for orders in DFA state `READY` |
| Staff login, PBKDF2 hashing, `RequireStaff` route guard | `src/auth/` | Access control for `/kitchen`, independent of order state |

---

## 6. Codebase Architecture & Single-Authority Enforcement

The project enforces strict downward layering so no UI component or feature service can bypass the DFA:

```mermaid
flowchart TB
    UI["UI Layer (CustomerPage / KitchenPage) — calls allowedEvents() for button state only"]
    SVC["Services (CustomerOrderService / KitchenService / KitchenDemoService)"]
    WF["src/domain/orderWorkflow.ts — applyEvent(orderId, event) inside db.transaction()"]
    DFA["src/domain/orderDfa.ts — Pure step(state, event), zero React/SQL imports"]
    REPO["src/data/orderRepository.ts — updateStatus() called ONLY by orderWorkflow"]
    DB["SQLite orders.status CHECK constraint (final schema backstop)"]

    UI --> SVC --> WF
    WF --> DFA
    WF --> REPO --> DB
```

Three safeguards guarantee DFA integrity:
1. **Purity (`src/domain/orderDfa.ts`):** Zero imports from React, SQLite, or storage; deterministic lookup table (`TRANSITION`).
2. **Transactional Application (`src/domain/orderWorkflow.ts`):** `applyEvent` loads the current order, calls `step(current.status, event)`, and only calls `orderRepo.updateStatus(...)` if `step` returns `{ ok: true }`. On rejection, zero writes occur (`D-10`).
3. **Static Enforcement (`D-12`):** `src/domain/orderWorkflow.test.ts` scans all non-test source files under `src/` and asserts that **no file outside `src/domain/orderWorkflow.ts`** calls `.updateStatus(`. Even the K9b `loadSampleOrders` demo tool creates sample `PREPARING` and `READY` orders exclusively through `orderWorkflow.applyEvent(...)`.

---

## 7. Automated Verification Matrix (`D-01` – `D-12`)

| Test ID | Specification Requirement | Automated Test Location |
| :--- | :--- | :--- |
| **D-01** | Initial state is `ORDERING` and not accepting | `src/domain/orderDfa.test.ts` |
| **D-02** | All 5 valid transitions return `{ ok: true, from, event, to }` | `src/domain/orderDfa.test.ts` |
| **D-03** | All 15 invalid `(state, event)` pairs return `{ ok: false }` | `src/domain/orderDfa.test.ts` |
| **D-04** | Happy path `confirm -> approve -> collect` reaches `PICKED_UP`; `isAccepting` true only here | `src/domain/orderDfa.test.ts` |
| **D-05** | `cancel` from `ORDERING` and `PREPARING` transitions to `CANCELLED` (not accepting) | `src/domain/orderDfa.test.ts` |
| **D-06** | `READY + cancel` is rejected | `src/domain/orderDfa.test.ts` |
| **D-07** | Skipping stages (`ORDERING+approve`, `ORDERING+collect`, `PREPARING+collect`) is rejected | `src/domain/orderDfa.test.ts` |
| **D-08** | Terminal states (`PICKED_UP`, `CANCELLED`) reject every input and have `allowedEvents === []` | `src/domain/orderDfa.test.ts` |
| **D-09** | `allowedEvents(state)` matches the matrix and agrees with `step()` for all 20 pairs | `src/domain/orderDfa.test.ts` |
| **D-10** | `orderWorkflow.applyEvent` on invalid event returns `NOT_ALLOWED` with zero DB writes | `src/domain/orderWorkflow.test.ts` |
| **D-11** | `orderWorkflow.applyEvent` on valid event updates status & timestamp atomically in a transaction | `src/domain/orderWorkflow.test.ts` |
| **D-12** | Static scan proves no non-test file outside `src/domain/orderWorkflow.ts` calls `.updateStatus(` | `src/domain/orderWorkflow.test.ts` |
