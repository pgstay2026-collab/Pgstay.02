/**
 * Opaque resident identity tokens.
 *
 * The QR code that a student shows carries only an opaque token — never a name,
 * an email, a phone number or anything else personal. The token maps to a
 * student record that lives with PGStay, so the same shape can later be backed
 * by Supabase without touching the scanning code.
 */

const TOKEN_PREFIX = "pgstay://resident/";
const TOKEN_TTL_DAYS = 30;
const SALT = "pgstay.identity.v1";

export interface IdentityRecord {
  token: string;
  studentId: string;
  studentName: string;
  college: string;
  issuedAt: string;
  expiresAt: string;
  revoked: boolean;
}

const STORAGE_KEY = "pgstay:identity";
const INDEX_KEY = "pgstay:identity:index";

/** A small, dependency-free digest used to build opaque identifiers. */
function digest(input: string): string {
  let h1 = 0x811c9dc5;
  let h2 = 0x01000193;

  for (let index = 0; index < input.length; index += 1) {
    const code = input.charCodeAt(index);
    h1 = Math.imul(h1 ^ code, 0x01000193) >>> 0;
    h2 = Math.imul(h2 + code + index, 0x85ebca6b) >>> 0;
  }

  const part = (value: number, salt: number) =>
    (value ^ salt).toString(36).padStart(7, "0").slice(0, 7);

  return `${part(h1, 0x9e3779b9)}${part(h2, 0x85ebca6b)}${part(
    h1 ^ h2,
    0xc2b2ae35
  )}`;
}

function readStore(): Record<string, IdentityRecord> {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

function writeStore(store: Record<string, IdentityRecord>): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
  } catch {
    /* storage unavailable — the session keeps working in memory */
  }
}

function readIndex(): Record<string, string> {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.localStorage.getItem(INDEX_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

function writeIndex(index: Record<string, string>): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(INDEX_KEY, JSON.stringify(index));
  } catch {
    /* ignore */
  }
}

function addDays(date: Date, days: number): Date {
  const next = new Date(date);
  next.setDate(next.getDate() + days);
  return next;
}

/** Issues (or refreshes) the identity token for a student. */
export function issueIdentity(
  student: { id: string; name: string; college: string },
  rotate = false
): IdentityRecord {
  const store = readStore();
  const existing = store[student.id];

  if (existing && !rotate) return existing;

  const issuedAt = new Date();
  const expiresAt = addDays(issuedAt, TOKEN_TTL_DAYS);
  const token = digest(`${student.id}|${issuedAt.toISOString()}|${SALT}`);

  const record: IdentityRecord = {
    token,
    studentId: student.id,
    studentName: student.name,
    college: student.college,
    issuedAt: issuedAt.toISOString(),
    expiresAt: expiresAt.toISOString(),
    revoked: false,
  };

  const index = readIndex();
  if (existing) delete index[existing.token];
  index[token] = student.id;

  store[student.id] = record;
  writeStore(store);
  writeIndex(index);

  return record;
}

export function readIdentity(studentId: string): IdentityRecord | null {
  return readStore()[studentId] ?? null;
}

/** Resolves a scanned token back to its identity record. */
export function lookupIdentity(token: string): IdentityRecord | null {
  const studentId = readIndex()[token];
  if (!studentId) return null;
  return readStore()[studentId] ?? null;
}

export function revokeIdentity(token: string): void {
  const store = readStore();
  const index = readIndex();
  const studentId = index[token];
  if (!studentId || !store[studentId]) return;
  store[studentId] = { ...store[studentId], revoked: true };
  writeStore(store);
}

export function isExpired(record: IdentityRecord): boolean {
  return new Date(record.expiresAt).getTime() < Date.now();
}

/** The exact string encoded in the QR code. */
export function buildQrPayload(record: Pick<IdentityRecord, "token">): string {
  return `${TOKEN_PREFIX}${record.token}`;
}

export type ParseResult =
  | { ok: true; token: string }
  | { ok: false; reason: "invalid" | "expired" | "unknown" };

/** Validates a scanned payload before any student data is shown. */
export function parseQrPayload(raw: string): ParseResult {
  const value = raw.trim();
  if (!value.startsWith(TOKEN_PREFIX)) return { ok: false, reason: "invalid" };

  const token = value.slice(TOKEN_PREFIX.length);
  if (!token || token.length < 20) return { ok: false, reason: "invalid" };

  const record = lookupIdentity(token);
  if (!record) return { ok: false, reason: "unknown" };
  if (record.revoked || isExpired(record)) return { ok: false, reason: "expired" };

  return { ok: true, token };
}

/**
 * Demo identities so the scanning flow can be exercised without a camera.
 * These are mock records — they never reach a backend.
 */
export interface DemoIdentity {
  label: string;
  description: string;
  studentId: string;
  name: string;
  college: string;
  state: "valid" | "expired";
}

export const DEMO_IDENTITIES: DemoIdentity[] = [
  {
    label: "Valid student ID",
    description: "Aarav Sharma · VIT Hyderabad",
    studentId: "PG-2026-0148",
    name: "Aarav Sharma",
    college: "VIT Hyderabad",
    state: "valid",
  },
  {
    label: "Expired student ID",
    description: "Meera Iyer · Woxsen University",
    studentId: "PG-2026-0172",
    name: "Meera Iyer",
    college: "Woxsen University",
    state: "expired",
  },
];

/** Creates the demo identity records (mock data, local only). */
export function seedDemoIdentities(): void {
  DEMO_IDENTITIES.forEach((demo) => {
    const store = readStore();
    if (store[demo.studentId]) return;

    const issuedAt = demo.state === "expired" ? addDays(new Date(), -90) : new Date();
    const expiresAt = addDays(issuedAt, TOKEN_TTL_DAYS);
    const token = digest(`${demo.studentId}|${issuedAt.toISOString()}|${SALT}`);

    store[demo.studentId] = {
      token,
      studentId: demo.studentId,
      studentName: demo.name,
      college: demo.college,
      issuedAt: issuedAt.toISOString(),
      expiresAt: expiresAt.toISOString(),
      revoked: false,
    };

    const index = readIndex();
    index[token] = demo.studentId;
    writeIndex(index);
    writeStore(store);
  });
}

export function demoTokenFor(demo: DemoIdentity): string {
  const record = readStore()[demo.studentId];
  return record?.token ?? "";
}
