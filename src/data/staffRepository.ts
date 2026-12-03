// src/data/staffRepository.ts
import type { Db } from '../db/database';
import type { StaffRepository } from '../shared/contracts/repositories';
import type { NewStaffRecord, StaffRecord } from '../shared/types/auth';

// Raw SQLite row shape for staff_users (snake_case columns from 001_init.ts)
interface StaffRow {
    id:             number;
    username:       string;
    password_hash:  string;
    password_salt:  string;
    kdf_iterations: number;
    role:           string;
    created_at:     string;
}

// Boilerplate row -> domain mapper
function toStaffRecord(row: StaffRow): StaffRecord {
    return {
        id:            row.id,
        username:      row.username,
        passwordHash:  row.password_hash,
        passwordSalt:  row.password_salt,
        kdfIterations: row.kdf_iterations,
        role:          row.role,
        createdAt:     row.created_at,
    };
}

export function createStaffRepository(db: Db): StaffRepository {
    return {
        findByUsername(username: string): StaffRecord | null {
            const row = db.one<StaffRow>(
                `SELECT id, username, password_hash, password_salt, kdf_iterations, role, created_at
                 FROM staff_users
                 WHERE username = ?;`,
                [username],
            );
            return row ? toStaffRecord(row) : null;
        },

        count(): number {
            const row = db.one<{ count: number }>(
                "SELECT COUNT(*) AS count FROM staff_users;"
            );
            return row?.count ?? 0;
        },

        create(u: NewStaffRecord): void {
            db.run(`
                INSERT INTO staff_users
                   (username, password_hash, password_salt, kdf_iterations, role, created_at)
                VALUES (?, ?, ?, ?, ?, ?);`,
                [u.username, u.passwordHash, u.passwordSalt, u.kdfIterations, u.role, u.createdAt],
            );
        },
    };
}
