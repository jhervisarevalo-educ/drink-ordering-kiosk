// src/domain/orderWorkflow.test.ts
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { Db } from '../db/database';
import { migrate } from '../db/migrations';
import { closeDatabase, openDatabase } from '../db/sqlite';
import type { Order, OrderState } from '../shared/types/order';
import { createFixedClock } from '../shared/utils/clock';
import { createOrderWorkflow } from './orderWorkflow';

const CREATED_AT = '2026-12-03T10:00:00.000Z';
const STEP_AT = '2026-12-03T10:05:00.000Z';

interface OrderRow {
    id: number;
    order_code: string;
    status: OrderState;
    created_at: string;
    confirmed_at: string | null;
    ready_at: string | null;
    picked_up_at: string | null;
    cancelled_at: string | null;
}

const TIMESTAMP_COLUMN: Partial<Record<OrderState, string>> = {
    PREPARING: 'confirmed_at',
    READY: 'ready_at',
    PICKED_UP: 'picked_up_at',
    CANCELLED: 'cancelled_at',
};

let db: Db;

function createSqliteWorkflowRepo(database: Db) {
    return {
        findById(id: number): Order | null {
            const row = database.one<OrderRow>(
                'SELECT id, order_code, status, created_at, confirmed_at, ready_at, picked_up_at, cancelled_at FROM orders WHERE id = ?;',
                [id],
            );
            if (!row) return null;
            return {
                id: row.id,
                code: row.order_code,
                status: row.status,
                lines: [],
                totalCents: 0,
                createdAt: row.created_at,
                confirmedAt: row.confirmed_at,
                readyAt: row.ready_at,
                pickedUpAt: row.picked_up_at,
                cancelledAt: row.cancelled_at,
            };
        },

        updateStatus(orderId: number, to: OrderState, atIso: string): void {
            const col = TIMESTAMP_COLUMN[to];
            if (!col) {
                throw new Error(`No timestamp column mapped for state ${to}`);
            }
            database.run(
                `UPDATE orders SET status = ?, ${col} = ? WHERE id = ?;`,
                [to, atIso, orderId],
            );
        },
    };
}

function insertOrder(code: string, status: OrderState = 'ORDERING'): number {
    return db.run(
        'INSERT INTO orders (order_code, status, created_at) VALUES (?, ?, ?);',
        [code, status, CREATED_AT],
    ).lastInsertedId;
}

beforeEach(async () => {
    const result = await openDatabase('memory');
    db = result.db;
    migrate(db);
});

afterEach(() => {
    closeDatabase();
});

describe('D-10 workflow rejects invalid events without writing', () => {
    it('leaves status and all timestamps unchanged on ORDERING + approve', () => {
        const id = insertOrder('J10001', 'ORDERING');
        const repo = createSqliteWorkflowRepo(db);
        const workflow = createOrderWorkflow(db, repo, createFixedClock(STEP_AT));

        const result = workflow.applyEvent(id, 'approve');

        expect(result).toEqual({
            ok: false,
            error: { code: 'NOT_ALLOWED', message: 'Action not allowed.' },
        });
        expect(repo.findById(id)).toEqual({
            id,
            code: 'J10001',
            status: 'ORDERING',
            lines: [],
            totalCents: 0,
            createdAt: CREATED_AT,
            confirmedAt: null,
            readyAt: null,
            pickedUpAt: null,
            cancelledAt: null,
        });
    });

    it('rejects cancelling a READY order and leaves it unchanged', () => {
        const id = insertOrder('J10002', 'READY');
        const repo = createSqliteWorkflowRepo(db);
        const workflow = createOrderWorkflow(db, repo, createFixedClock(STEP_AT));

        const result = workflow.applyEvent(id, 'cancel');

        expect(result.ok).toBe(false);
        if (!result.ok) {
            expect(result.error.code).toBe('NOT_ALLOWED');
        }
        expect(repo.findById(id)?.status).toBe('READY');
        expect(repo.findById(id)?.cancelledAt).toBeNull();
    });

    it('returns NOT_FOUND when the order does not exist', () => {
        const repo = createSqliteWorkflowRepo(db);
        const workflow = createOrderWorkflow(db, repo, createFixedClock(STEP_AT));

        const result = workflow.applyEvent(9999, 'confirm');

        expect(result.ok).toBe(false);
        if (!result.ok) {
            expect(result.error.code).toBe('NOT_FOUND');
        }
    });
});

describe('D-11 workflow applies valid transitions and timestamps atomically', () => {
    it('runs the full happy path confirm -> approve -> collect with exact timestamps', () => {
        const id = insertOrder('J20001', 'ORDERING');
        const repo = createSqliteWorkflowRepo(db);

        const t1 = '2026-12-03T10:01:00.000Z';
        const t2 = '2026-12-03T10:06:00.000Z';
        const t3 = '2026-12-03T10:10:00.000Z';

        const r1 = createOrderWorkflow(db, repo, createFixedClock(t1)).applyEvent(id, 'confirm');
        expect(r1.ok).toBe(true);
        if (r1.ok) {
            expect(r1.value.status).toBe('PREPARING');
            expect(r1.value.confirmedAt).toBe(t1);
            expect(r1.value.readyAt).toBeNull();
        }

        const r2 = createOrderWorkflow(db, repo, createFixedClock(t2)).applyEvent(id, 'approve');
        expect(r2.ok).toBe(true);
        if (r2.ok) {
            expect(r2.value.status).toBe('READY');
            expect(r2.value.readyAt).toBe(t2);
            expect(r2.value.pickedUpAt).toBeNull();
        }

        const r3 = createOrderWorkflow(db, repo, createFixedClock(t3)).applyEvent(id, 'collect');
        expect(r3.ok).toBe(true);
        if (r3.ok) {
            expect(r3.value.status).toBe('PICKED_UP');
            expect(r3.value.pickedUpAt).toBe(t3);
            expect(r3.value.cancelledAt).toBeNull();
        }
    });

    it('cancels from PREPARING and records cancelledAt', () => {
        const id = insertOrder('J20002', 'PREPARING');
        const repo = createSqliteWorkflowRepo(db);
        const workflow = createOrderWorkflow(db, repo, createFixedClock(STEP_AT));

        const result = workflow.applyEvent(id, 'cancel');

        expect(result.ok).toBe(true);
        if (result.ok) {
            expect(result.value.status).toBe('CANCELLED');
            expect(result.value.cancelledAt).toBe(STEP_AT);
        }
    });

    it('rolls back the transaction if reading back fails after updateStatus', () => {
        const id = insertOrder('J20003', 'ORDERING');
        const realRepo = createSqliteWorkflowRepo(db);
        let reads = 0;

        const failingRepo = {
            findById(orderId: number) {
                reads++;
                if (reads === 2) {
                    throw new Error('simulated failure after write');
                }
                return realRepo.findById(orderId);
            },
            updateStatus: realRepo.updateStatus,
        };

        const workflow = createOrderWorkflow(db, failingRepo, createFixedClock(STEP_AT));

        expect(() => workflow.applyEvent(id, 'confirm')).toThrow('simulated failure after write');
        expect(realRepo.findById(id)?.status).toBe('ORDERING');
        expect(realRepo.findById(id)?.confirmedAt).toBeNull();
    });
});

describe('D-12 only orderWorkflow may call updateStatus', () => {
    it('finds no .updateStatus( calls outside src/domain/orderWorkflow.ts', () => {
        const sources = import.meta.glob<string>('/src/**/*.{ts,tsx}', {
            query: '?raw',
            import: 'default',
            eager: true,
        });

        const offenders: string[] = [];

        for (const [filePath, content] of Object.entries(sources)) {
            if (filePath.endsWith('.test.ts') || filePath.endsWith('.test.tsx')) continue;
            if (filePath.endsWith('/src/domain/orderWorkflow.ts')) continue;

            const withoutLineComments = content.replace(/\/\/.*$/gm, '');
            if (/\.updateStatus\s*\(/.test(withoutLineComments)) {
                offenders.push(filePath);
            }
        }

        expect(offenders).toEqual([]);
    });
});