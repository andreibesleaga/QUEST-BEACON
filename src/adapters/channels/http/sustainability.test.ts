// BEACON — sustainability declaration endpoint tests (FR-14/ADR-020/F18). The fixtures are examples of
// draft-besleaga-sustainability-wellknown-12, copied unchanged from that draft's repository.
import { readFileSync } from 'node:fs';
import { describe, it, expect } from 'vitest';
import {
  handleSustainability,
  SUSTAINABILITY_MEDIA_TYPE,
  SUSTAINABILITY_SETTING,
} from './sustainability.js';

const fixture = (name: string): string =>
  readFileSync(`fixtures/sustainability/${name}.json`, 'utf8');
const ONE = fixture('declaration-draft-introduction');
const SIGNED = fixture('declaration-signed-ed25519');
const MONTHS = fixture('declaration-year-of-months');
const env = (text: string) => ({ [SUSTAINABILITY_SETTING]: text });
const message = (body: unknown): string => JSON.stringify(body);

describe('handleSustainability', () => {
  it('serves the supplied declaration unchanged, with the media type of the draft', () => {
    const res = handleSustainability(env(ONE));
    expect(res.status).toBe(200);
    expect(res.body).toBe(ONE.trim());
    expect(res.headers['content-type']).toBe(SUSTAINABILITY_MEDIA_TYPE);
    expect(res.headers['access-control-allow-origin']).toBe('*');
  });

  it('keeps a signed declaration byte for byte, so its signature still verifies', () => {
    const res = handleSustainability(env(SIGNED));
    expect(res.status).toBe(200);
    expect(res.body).toBe(SIGNED.trim());
    expect((JSON.parse(res.body as string) as { signed: string }).signed).toMatch(/^eyJ/);
  });

  it('serves an array of declaration objects (several periods)', () => {
    const res = handleSustainability(env(MONTHS));
    expect(res.status).toBe(200);
    expect(JSON.parse(res.body as string)).toHaveLength(2);
  });

  it('serves an empty array: an origin that holds no object yet', () => {
    expect(handleSustainability(env('[]')).status).toBe(200);
  });

  it('answers 404 when no declaration is supplied: BEACON invents no figure', () => {
    expect(handleSustainability().status).toBe(404);
    expect(handleSustainability({}).status).toBe(404);
    expect(handleSustainability(env('   ')).status).toBe(404);
  });

  it('reads through one pair of quotes an env-file tool left around the text', () => {
    expect(handleSustainability(env(`'${ONE.trim()}'`)).body).toBe(ONE.trim());
    expect(handleSustainability(env(`"[]"`)).body).toBe('[]');
    // A JSON string is not a declaration, quoted or not.
    expect(handleSustainability(env('"just a string"')).status).toBe(500);
  });

  it('refuses a text that is not JSON, and says so', () => {
    const res = handleSustainability(env('{"updated": '));
    expect(res.status).toBe(500);
    expect(message(res.body)).toContain(
      `${SUSTAINABILITY_SETTING} is not a sustainability declaration`,
    );
    expect(message(res.body)).toContain('not JSON');
  });

  it('refuses an object that misses a mandatory member, and names it', () => {
    const object = JSON.parse(ONE) as Record<string, unknown>;
    delete object.target;
    const res = handleSustainability(env(JSON.stringify(object)));
    expect(res.status).toBe(500);
    expect(message(res.body)).toContain('target');
  });

  it('refuses a value outside a closed set, and names the object of an array', () => {
    const objects = JSON.parse(MONTHS) as Record<string, unknown>[];
    objects[1] = { ...objects[1], 'measurement-method': 'guessed' };
    const res = handleSustainability(env(JSON.stringify(objects)));
    expect(res.status).toBe(500);
    expect(message(res.body)).toContain('object 1: /measurement-method');
  });

  it('refuses the report form of the older draft-05 (the member names changed)', () => {
    const old = {
      version: '1.0',
      updated: '2026-07-05T22:00:00Z',
      capabilities: 'basic',
      provider: 'BEACON (sustain@beacon.local)',
      'measurement-method': 'third-party-modeled',
      'methodology-uri': 'docs/SUSTAINABILITY.md',
      'reporting-period': '2026-07',
      'energy-consumption': 12.5,
    };
    expect(handleSustainability(env(JSON.stringify(old))).status).toBe(500);
  });

  it('sets a strong ETag over the text and a cache lifetime', () => {
    const res = handleSustainability(env(ONE));
    expect(res.headers.etag).toMatch(/^"[0-9a-f]{32}"$/);
    expect(res.headers['cache-control']).toBe('public, max-age=3600');
    expect(handleSustainability(env(SIGNED)).headers.etag).not.toBe(res.headers.etag);
  });

  it('answers 304 with no body when the consumer already holds the declaration', () => {
    const etag = handleSustainability(env(ONE)).headers.etag!;
    for (const header of [etag, `W/${etag}`, `"other", ${etag}`, '*']) {
      const res = handleSustainability(env(ONE), header);
      expect(res.status).toBe(304);
      expect(res.body).toBeNull();
      expect(res.headers.etag).toBe(etag);
    }
    expect(handleSustainability(env(ONE), '"other"').status).toBe(200);
  });
});
