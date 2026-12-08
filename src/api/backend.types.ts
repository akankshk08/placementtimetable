import type { TableName } from "./types";

export type FilterOp = "eq" | "neq" | "gte" | "lte" | "lt" | "gt" | "is";
export type Filter = [column: string, op: FilterOp, value: string | number | boolean | null];

export interface Query {
  filters?: Filter[];
  order?: { col: string; asc?: boolean }[];
  limit?: number;
}

export interface AuthUser {
  id: string;
  email: string;
}

export type AuthEvent = "SIGNED_IN" | "SIGNED_OUT" | "PASSWORD_RECOVERY" | "USER_UPDATED" | "OTHER";

export interface Backend {
  auth: {
    getUser(): Promise<AuthUser | null>;
    onChange(cb: (user: AuthUser | null, event: AuthEvent) => void): () => void;
    signUp(email: string, password: string): Promise<{ needsConfirmation: boolean }>;
    signIn(email: string, password: string): Promise<void>;
    signOut(): Promise<void>;
    signOutOthers(): Promise<void>;
    resendVerification(email: string): Promise<void>;
    requestPasswordReset(email: string): Promise<void>;
    updatePassword(password: string): Promise<void>;
  };
  select<T>(table: TableName, q?: Query): Promise<T[]>;
  insert<T>(table: TableName, rows: Record<string, unknown>[]): Promise<T[]>;
  update<T>(table: TableName, id: string, patch: Record<string, unknown>): Promise<T>;
  remove(table: TableName, id: string): Promise<void>;
  deleteMyAccount(): Promise<void>;
}

/** Error with a message that is safe and friendly to show to the user. */
export class UserFacingError extends Error {}
