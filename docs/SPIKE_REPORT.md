# SPIKE REPORT: SQLite WASM + kvvfs validation 

## 1. Purpose
 
Prove, before any feature work depends on it, that SQLite WASM can persist a database in `localStorage` through kvvfs in a Vite + TypeScript project, in both the dev server and the production build, and that an in-memory database works under Vitest in Node for tests.

## 2. Environment
 
| Item | Value |
|---|---|
| `@sqlite.org/sqlite-wasm` | **3.54.1-build1** (pinned exactly, no `^` or `~`) |
| Vite | 8.3.8 |
| Vitest | 5.1.1 |
| Language | TypeScript (`tsc && vite build`) |
| Browser | Zen-browser v1.23.4b |
| OS | Linux |
| Browser profile | _TODO: normal profile (not incognito or guest)_ |
| Dev origin | http://localhost:5173 |
| Preview origin | http://localhost:4173 |
 
SQLite 3.54 is newer than 3.52, so the extended ("version 2") kvvfs APIs are available. The project only needs the basic `JsStorageDb('local')` usage.

## 3. Results
 
### 3.1 Validation checks (DB-01 to DB-08), dev server (localhost:5173)
 
| ID | Check | Result | Notes |
|---|---|---|---|
| DB-01 | Initialization on empty storage succeeds | PASS | `new sqlite3.oo1.JsStorageDb('local')` opens without error |
| DB-02 | Tables created | PASS | Two test tables created and confirmed via `sqlite_master` |
| DB-03 | Insert works | PASS | Five rows inserted; count verified as 5 |
| DB-04 | Read returns what was written | PASS | String `"hello"` written and read back |
| DB-05 | Update works | PASS | Updated one row; new value read back |
| DB-06 | Delete works | PASS | See limitation L1 |
| DB-07 | Data survives a page refresh | PASS | Row written in an earlier page load was found on the next load |
| DB-08 | Close and reopen keeps data | PASS | `db.close()`, new `JsStorageDb('local')`, same data read back |

### 3.2 Production build, `vite build` + `vite preview` (DB-13)
 
| Check | Result | Notes |
|---|---|---|
| `npm run build` (`tsc && vite build`) | PASS | Built without errors |
| DB-01 to DB-08 on http://localhost:4173 | PASS | Same eight checks passed on the built app |

### 3.3 Node in-memory test path (Vitest)
 
| Check | Result | Notes |
|---|---|---|
| In-memory `new sqlite3.oo1.DB(':memory:')` under Vitest: create, insert, read | PASS | 1 test passed. This is the path used for repository, service and integration tests |

### 3.4 Version pinning
 
`package.json` contains `"@sqlite.org/sqlite-wasm": "3.54.1-build1"` and `npm ls @sqlite.org/sqlite-wasm` reports `3.54.1-build1`. This version is not to be changed after milestone M2.

### 4. Findings and gotchas 

1. **kvvfs is main-thread only.** The SQLite connection runs on the UI thread. No web worker is used and none is needed for this project.
2. **Avoid top-level `await`.** The spike wraps all code in `async function main()`. The real `bootstrap.ts` should do the same, because top-level `await` can fail under Vite's production build target.
3. **Dev and preview use separate databases.** `localhost:5173` and `localhost:4173` are different origins, so each has its own localStorage and its own data. This matches risk T-06 in the plan. Testing persistence means testing on one origin and refreshing on that same origin.4. **Statements need terminators.** Each statement passed to `db.exec([...])` ends with `;`.
5. **Idempotent setup.** `CREATE TABLE IF NOT EXISTS` is required, because data persists across page loads and a plain `CREATE TABLE` fails on the second load.
6. **Persistence evidence comes from a previous load.** DB-07 prints only when data from an earlier page load exists. On the very first run of a fresh origin it prints nothing, which is expected.

## 5. Limitations of this spike

- **L1:** DB-06 (delete) is only meaningful on a repeat run. On a fresh database the table is already empty before the delete. The real F4 tests should insert a row, delete it, then assert it is gone.
- **L2:** DB-02 used two simple test tables, not the real schema from Section 6 of the plan. The five production tables, the `one_draft` partial unique index, `PRAGMA foreign_keys = ON`, and `CHECK` constraints have not been run against kvvfs yet. They are covered by F5 and DB-09, DB-10 and DB-11.
- **L3:** Only one tab was used. Multi-tab behavior is out of scope (kvvfs has no cross-tab locking).
- **L4:** Incognito/guest behavior and the ~5 MB storage limit were not tested.

## 6. Conclusion
 
All eight validation checks (DB-01 to DB-08) pass on the dev server and on the production build and preview. The in-memory test path works in Node under Vitest. The package version is pinned.

