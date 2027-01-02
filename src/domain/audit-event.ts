// BEACON — AUDIT_EVENT entity (E1·T-083). Append-only, tamper-evident hash chain (ADR-017/ADR-022, D-27).
// Pure domain: no framework/HTTP/DB imports (F9). NB: NO node:crypto here — the link is SHA-256 over
// canonical JSON from @noble/hashes (pure TypeScript, no I/O), so the chain verifies in any runtime.
import { sha256 } from '@noble/hashes/sha2.js';
import { bytesToHex, utf8ToBytes } from '@noble/hashes/utils.js';
import type { AuditEventId, AppUserId } from './value-objects/ids.js';
import { InvariantViolation } from './errors.js';

// Enum mirrors schema.sql audit_event.model_tier CHECK (nullable — only set on AI/adapter calls).
export const MODEL_TIERS = ['CLOUD', 'LOCAL', 'DETERMINISTIC', 'VISION'] as const;
export type ModelTier = (typeof MODEL_TIERS)[number];

// Cost attribution (ADR-022) — all nullable; present only on LLM/vision/adapter events (§9.3: no PII/content).
export interface CostAttribution {
  readonly costTokensIn?: number;
  readonly costTokensOut?: number;
  readonly costUsd?: number;
  readonly modelTier?: ModelTier;
}

// The semantic payload that the hash chain commits to. Excludes `hash`/`prevHash` themselves and the
// surrogate id, so the chain binds the MEANING of the event, not its storage identity.
export interface AuditPayload extends CostAttribution {
  readonly actorId?: AppUserId;
  readonly action: string;
  readonly target: string;
  readonly at: string; // ISO-8601 UTC
  /**
   * Content address of a bulky evidence record held BESIDE the chain (governance ledger, ADR-034 §5).
   * The chain therefore binds the evidence cryptographically while staying small and PII-free (Art. XIV):
   * mutating the stored evidence no longer matches this digest. Optional and last, and `canonicalize`
   * omits `undefined` keys (`:64`), so every pre-existing chain and every committed golden hash is
   * byte-identical when it is absent — the extension is provably non-breaking (verified by test).
   */
  readonly evidenceDigest?: string;
}

export interface AuditEvent extends AuditPayload {
  readonly id: AuditEventId;
  readonly prevHash?: string; // absent for the genesis event
  readonly hash: string; // = linkHash(prevHash, payload)
}

export interface MakeAuditEventInput extends AuditPayload {
  readonly id: AuditEventId;
  readonly prevHash?: string;
}

// ---- SHA-256 of a string, as 64 hex characters -----------------------------------------------
// Until January 2027 this was a 32-bit FNV-1a checksum, which catches accidents but not an attacker: a
// matching forgery takes seconds to compute. A chain written before that date does not verify here; the
// stores leave its rows as they are and start a new chain after it (`canContinueChain`).
// What the chain still cannot show: a rewrite of the WHOLE chain by someone with write access to the store.
// That needs the latest hash kept somewhere else.
function digest(input: string): string {
  return bytesToHex(sha256(utf8ToBytes(input)));
}

// Canonical JSON with recursively sorted keys → identical payloads always hash identically,
// regardless of key insertion order (a chain must be reproducible on read).
function canonicalize(value: unknown): string {
  if (value === null || typeof value !== 'object') return JSON.stringify(value ?? null);
  if (Array.isArray(value)) return `[${value.map(canonicalize).join(',')}]`;
  const obj = value as Record<string, unknown>;
  const keys = Object.keys(obj)
    .filter((k) => obj[k] !== undefined) // omit undefined so optional cost fields don't change the hash
    .sort();
  return `{${keys.map((k) => `${JSON.stringify(k)}:${canonicalize(obj[k])}`).join(',')}}`;
}

/**
 * Deterministically derive an event's chain hash from its predecessor's hash and its payload.
 * hash = SHA256( prevHash ?? '' || '|' || canonicalJSON(payload) ). Genesis events pass prevHash undefined.
 */
export function linkHash(prevHash: string | undefined, payload: AuditPayload): string {
  return digest(`${prevHash ?? ''}|${canonicalize(payload)}`);
}

/**
 * Whether a new event may be chained onto this stored hash: only if this version's digest wrote it (64 hex
 * characters). After an older, 8-character tail a new chain starts, so each chain verifies as a whole.
 */
export function canContinueChain(tailHash: string | null | undefined): tailHash is string {
  return typeof tailHash === 'string' && /^[0-9a-f]{64}$/.test(tailHash);
}

function toPayload(input: AuditPayload): AuditPayload {
  return {
    action: input.action,
    target: input.target,
    at: input.at,
    ...(input.actorId !== undefined ? { actorId: input.actorId } : {}),
    ...(input.costTokensIn !== undefined ? { costTokensIn: input.costTokensIn } : {}),
    ...(input.costTokensOut !== undefined ? { costTokensOut: input.costTokensOut } : {}),
    ...(input.costUsd !== undefined ? { costUsd: input.costUsd } : {}),
    ...(input.modelTier !== undefined ? { modelTier: input.modelTier } : {}),
    ...(input.evidenceDigest !== undefined ? { evidenceDigest: input.evidenceDigest } : {}),
  };
}

/**
 * Canonical JSON of any value: recursively key-sorted, `undefined` keys omitted. Exported so a caller that
 * needs to CONTENT-ADDRESS an evidence record uses the chain's own canonicalizer instead of a second,
 * subtly-different one (`JSON.stringify` key order is insertion order, so it is not content-addressable).
 */
export function canonicalJson(value: unknown): string {
  return canonicalize(value);
}

/**
 * Deterministic digest of an arbitrary evidence record, using the SAME hash primitive as the chain link.
 * Pairs with `AuditPayload.evidenceDigest`.
 */
export function evidenceDigest(value: unknown): string {
  return digest(canonicalize(value));
}

export function makeAuditEvent(input: MakeAuditEventInput): AuditEvent {
  if (input.action.trim().length === 0)
    throw new InvariantViolation('AuditEvent.action must be non-empty');
  if (input.target.trim().length === 0)
    throw new InvariantViolation('AuditEvent.target must be non-empty');
  if (Number.isNaN(Date.parse(input.at)))
    throw new InvariantViolation(`AuditEvent.at must be a valid instant: ${input.at}`);
  if (input.modelTier !== undefined && !MODEL_TIERS.includes(input.modelTier)) {
    throw new InvariantViolation(
      `AuditEvent.modelTier must be one of ${MODEL_TIERS.join('|')}, got ${String(input.modelTier)}`,
    );
  }

  const payload = toPayload(input);
  const hash = linkHash(input.prevHash, payload);
  return {
    id: input.id,
    ...payload,
    ...(input.prevHash !== undefined ? { prevHash: input.prevHash } : {}),
    hash,
  };
}

/**
 * Verify one link in the chain: recompute this event's hash from `prevHash` + its payload and
 * confirm it matches the stored hash (fail-closed on any gap/tamper — schema.sql: verified on read).
 */
export function verifyAuditLink(event: AuditEvent, prevHash: string | undefined): boolean {
  if (event.prevHash !== prevHash) return false; // the recorded predecessor must match the actual predecessor
  const payload: AuditPayload = toPayload(event);
  return linkHash(prevHash, payload) === event.hash;
}
