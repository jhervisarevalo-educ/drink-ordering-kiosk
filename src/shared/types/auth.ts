// src/shared/types/auth.ts
export interface Session {
  userId:   number; 
  username: string;
  role:     string;
  issuedAt: string; // ISO-8601 UTC
}

export interface StaffRecord {
  id:            number;
  username:      string; 
  passwordHash:  string;
  passwordSalt:  string; 
  kdfIterations: number;
  role:          string;
  createdAt:     string;
}

export type NewStaffRecord = Omit<StaffRecord, 'id'>;
