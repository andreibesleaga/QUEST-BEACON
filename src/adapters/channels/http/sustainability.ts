// BEACON — GET /.well-known/sustainability-data (FR-14, ADR-020). A STANDALONE, non-blocking plugin
// endpoint: it does NOT touch the core, the envelope, or the compliance proxy.
//
// It serves the operator's own sustainability declaration, as draft-besleaga-sustainability-wellknown-12
// defines it. BEACON computes no figure and holds no default one: the operator supplies the whole
// declaration (signed or not) in the SUSTAINABILITY_DECLARATION setting, and BEACON serves that text
// unchanged. With the setting absent the well-known URI answers 404, which is what "this origin
// publishes no declaration" looks like to a consumer.
//
// The text is checked against the draft's own JSON Type Definition schema (RFC 8927), copied unchanged
// into schemas/sustainability-data.jtd.json. When a later revision changes the schema, replace that one
// file. The rules a schema cannot state (for example "a start before its end") are checked by the
// draft's publisher and consumer libraries, which is where a declaration is made and verified.
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import AjvJtd from 'ajv/dist/jtd.js';
import type { ValidateFunction } from 'ajv';
import type { HttpResponse } from './http-types.js';
import { channelErrorEnvelope } from './error-mapping.js';

/** The media type the draft registers for a declaration. */
export const SUSTAINABILITY_MEDIA_TYPE = 'application/sustainability-data+json';
/** The one setting: the declaration's JSON text (one object, or an array of them). */
export const SUSTAINABILITY_SETTING = 'SUSTAINABILITY_DECLARATION';
const SCHEMA_PATH = 'schemas/sustainability-data.jtd.json';

export type SustainabilityEnv = Readonly<Record<string, string | undefined>>;

type Loaded =
  | { readonly ok: true; readonly text: string; readonly etag: string }
  | { readonly ok: false; readonly reason: string };

let compiled: ValidateFunction | undefined;
/** The schema describes one declaration object; an array is checked object by object. */
function objectValidator(): ValidateFunction {
  compiled ??= new AjvJtd({ allErrors: true }).compile(
    JSON.parse(readFileSync(SCHEMA_PATH, 'utf8')) as object,
  );
  return compiled;
}

function check(text: string): Loaded {
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch {
    return { ok: false, reason: 'it is not JSON' };
  }
  const validate = objectValidator();
  const objects: readonly unknown[] = Array.isArray(value) ? value : [value];
  for (const [index, object] of objects.entries()) {
    if (validate(object)) continue;
    const where = Array.isArray(value) ? `object ${index}: ` : '';
    const errors = (validate.errors ?? [])
      .map((e) => `${e.instancePath || '(root)'} ${e.message ?? ''}`.trim())
      .join('; ');
    return { ok: false, reason: `${where}${errors}` };
  }
  // A strong ETag over the exact text served (RFC 9110, Section 8.8.3).
  const etag = `"${createHash('sha256').update(text).digest('hex').slice(0, 32)}"`;
  return { ok: true, text, etag };
}

// The setting does not change while the process runs, so the last text is checked once.
let last: { readonly text: string; readonly loaded: Loaded } | undefined;
function load(text: string): Loaded {
  if (last?.text !== text) last = { text, loaded: check(text) };
  return last.loaded;
}

const ERROR_HEADERS = { 'content-type': 'application/json' } as const;

/**
 * Build the response for the well-known URI. `ifNoneMatch` is the request's If-None-Match header, when it
 * carries one: a consumer that already holds the current declaration gets 304 and no body.
 */
export function handleSustainability(
  env: SustainabilityEnv = {},
  ifNoneMatch?: string,
): HttpResponse {
  const text = unquoted(env[SUSTAINABILITY_SETTING]?.trim() ?? '');
  if (text === '') {
    // No declaration supplied: the path answers like any unknown path.
    return {
      status: 404,
      body: channelErrorEnvelope('NOT_FOUND', 'no such route'),
      headers: ERROR_HEADERS,
    };
  }
  const loaded = load(text);
  if (!loaded.ok) {
    // Never serve a text that is not a declaration; say why, so the operator can correct the setting.
    return {
      status: 500,
      body: channelErrorEnvelope(
        'INTERNAL_ERROR',
        `${SUSTAINABILITY_SETTING} is not a sustainability declaration: ${loaded.reason}`,
      ),
      headers: ERROR_HEADERS,
    };
  }
  const headers = {
    'content-type': SUSTAINABILITY_MEDIA_TYPE,
    'cache-control': 'public, max-age=3600',
    etag: loaded.etag,
    // A declaration is public data for any consumer, a page in a browser included.
    'access-control-allow-origin': '*',
  };
  if (ifNoneMatch !== undefined && etagListHas(ifNoneMatch, loaded.etag)) {
    return { status: 304, body: null, headers };
  }
  // The body is the operator's text, unchanged: number forms and a `signed` member stay as supplied.
  return { status: 200, body: loaded.text, headers };
}

/**
 * Some tools that read an env file keep the quotes written around a value (Docker's `--env-file` does);
 * a declaration begins with `{` or `[`, so one pair of quotes around the whole text is never part of it.
 */
function unquoted(text: string): string {
  const wrapped = /^'[^]*'$/.test(text) || /^"[^]*"$/.test(text);
  return wrapped && /^.\s*[[{]/.test(text) ? text.slice(1, -1).trim() : text;
}

/** If-None-Match is `*` or a comma-separated list of entity tags, compared weakly (RFC 9110, 13.1.2). */
function etagListHas(header: string, etag: string): boolean {
  return header
    .split(',')
    .map((tag) => tag.trim().replace(/^W\//, ''))
    .some((tag) => tag === '*' || tag === etag);
}
