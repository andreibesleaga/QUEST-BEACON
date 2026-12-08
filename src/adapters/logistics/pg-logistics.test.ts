// BEACON — Postgres ResourceLogisticsPort adapter tests (FR-8, EV9, Art. XIII/ST1).
//
// The behavioural claims come from the SHARED contract suite that also drives the in-memory store, so the
// two implementations cannot answer the same question differently without turning the build red. What is
// added here is pg-specific: the DB-minted surrogate key, the exact SQL the store issues, and that a driver
// fault becomes a typed Result rather than an exception.
//
// No live DB: a stateful driver mock stands in for the drizzle query builder (the read-models.test.ts
// approach, extended to remember writes so a create→advance round trip is real). It EVALUATES the `eq(...)`
// predicates the store issues — a fake that ignored `where` would let a store that forgot its filter pass.
import { describe, expect, it } from 'vitest';
import { isErr, isOk } from '@/domain/shared/result.js';
import { makeResource } from '@/domain/resource.js';
import { asId } from '@/domain/value-objects/ids.js';
import type { IncidentId, ResourceId, ResourceTaskId } from '@/domain/value-objects/ids.js';
import type { Db } from '@/adapters/persistence/client.js';
import {
  incident,
  region,
  resource,
  resourceTask,
  shelter,
} from '@/adapters/persistence/schema.js';
import { makePgLogisticsStore } from './pg-logistics.js';
import {
  CONTRACT_FIXTURE,
  CONTRACT_INCIDENT,
  describeLogisticsContract,
} from './logistics-contract.test-suite.js';
import type { LogisticsContractFixture } from './logistics-contract.test-suite.js';

type Row = Record<string, unknown>;

/**
 * The `eq(column, value)` pairs of a drizzle where-clause, read off the SQL object's query chunks
 * (`[StringChunk(''), Column, StringChunk(' = '), Param, StringChunk('')]`). The store only ever filters on
 * `id` and `status`, whose column name and field name coincide, so the db name indexes the row directly; a
 * future snake_case filter would match nothing here and fail loudly rather than pass silently.
 */
function eqPairs(where: unknown): Array<readonly [string, unknown]> {
  const chunks = (where as { queryChunks?: readonly unknown[] } | undefined)?.queryChunks;
  if (!Array.isArray(chunks)) return [];
  const pairs: Array<readonly [string, unknown]> = [];
  for (let i = 0; i + 2 < chunks.length; i++) {
    const col = chunks[i] as { name?: unknown };
    const op = chunks[i + 1] as { value?: unknown };
    const param = chunks[i + 2] as { value?: unknown };
    if (typeof col.name === 'string' && Array.isArray(op.value) && op.value[0] === ' = ') {
      pairs.push([col.name, param.value]);
    }
  }
  return pairs;
}

const matches = (where: unknown, row: Row): boolean =>
  eqPairs(where).every(([column, value]) => row[column] === value);

/** Nullable columns the DDL fills with NULL, so a hydrated row has every key its mapper reads. */
const NULL_COLUMNS = new Map<unknown, Row>([
  [resource, { org: null, geom: null }],
  [resourceTask, { shelterId: null, target: null, edxlRmRef: null }],
  [shelter, { org: null }],
]);

/** Deterministic stand-in for `gen_random_uuid()` — sequential, valid uuid text, no randomness. */
function uuidMinter(): () => string {
  let n = 0;
  return () => `00000000-0000-4000-8000-${String(++n).padStart(12, '0')}`;
}

interface FakeDb {
  readonly db: Db;
  readonly rows: Map<unknown, Row[]>;
  readonly inserts: Array<{ table: unknown; values: Row }>;
}

function makeFakeDb(seeded: Map<unknown, Row[]>, onWrite?: () => void): FakeDb {
  const rows = seeded;
  const inserts: Array<{ table: unknown; values: Row }> = [];
  const nextId = uuidMinter();
  const rowsFor = (t: unknown): Row[] => {
    const existing = rows.get(t);
    if (existing) return existing;
    const fresh: Row[] = [];
    rows.set(t, fresh);
    return fresh;
  };

  const selectFrom = (t: unknown) => {
    let where: unknown;
    const result = (): Promise<Row[]> =>
      Promise.resolve(rowsFor(t).filter((r) => matches(where, r)));
    const builder = {
      where: (w: unknown) => {
        where = w;
        return builder;
      },
      limit: (n: number) => result().then((r) => r.slice(0, n)),
      then: (res: (r: Row[]) => unknown, rej?: (e: unknown) => unknown) => result().then(res, rej),
    };
    return builder;
  };

  const db = {
    select: () => ({ from: selectFrom }),
    insert: (t: unknown) => ({
      values: (v: Row) => {
        const row: Row = { ...NULL_COLUMNS.get(t), ...v, id: nextId() };
        return {
          returning: () => {
            onWrite?.();
            inserts.push({ table: t, values: v });
            rowsFor(t).push(row);
            return Promise.resolve([row]);
          },
        };
      },
    }),
    update: (t: unknown) => ({
      set: (s: Row) => ({
        where: (w: unknown) => ({
          returning: () => {
            onWrite?.();
            const hit = rowsFor(t).filter((r) => matches(w, r));
            for (const r of hit) Object.assign(r, s);
            return Promise.resolve(hit);
          },
        }),
      }),
    }),
  };
  return { db: db as unknown as Db, rows, inserts };
}

/** The fixture, as the rows a real `resource`/`shelter` table would hold. */
function seededRows(fixture: LogisticsContractFixture): Map<unknown, Row[]> {
  return new Map<unknown, Row[]>([
    [
      resource,
      fixture.resources.map((r) => ({
        id: r.id,
        kind: r.kind,
        status: r.status,
        org: r.orgId ?? null,
        geom: r.geom ?? null,
      })),
    ],
    [
      shelter,
      fixture.shelters.map((s) => ({
        id: s.id,
        geom: s.geom,
        capacity: s.capacity,
        occupancy: s.occupancy,
        status: s.status,
        org: s.orgId ?? null,
      })),
    ],
    [resourceTask, []],
    // One stored row per incident the fixture verifies: a task is written against the incident's ROW, so an
    // incident with no row cannot be tasked (the rows carry both the DB column name `eq` matches and the
    // camelCase field the store reads, as the region rows further down do).
    [
      incident,
      fixture.verifiedIncidents.map((id, n) => ({
        id: `00000000-0000-4000-8000-00000000f${String(n).padStart(3, '0')}`,
        domain_id: String(id),
        domainId: String(id),
      })),
    ],
  ]);
}

const pgStore = (fixture: LogisticsContractFixture) =>
  makePgLogisticsStore({
    db: makeFakeDb(seededRows(fixture)).db,
    verifiedIncidents: fixture.verifiedIncidents,
    ...(fixture.capacityMatchDirection !== undefined
      ? { capacityMatchDirection: fixture.capacityMatchDirection }
      : {}),
  });

describeLogisticsContract('makePgLogisticsStore', pgStore);

// ── 2026-12-08: a task names its incident by the DOMAIN id; the column holds the row's uuid ──────────────
//
// `resource_task.incident_id` is a uuid foreign key to `incident.id`, while the page, the API and the domain
// name an incident by its natural key (`us-ca-wildfire-demo`, `discovered:ro:…`). The store handed the
// natural key to the uuid column, so on a real PostgreSQL every "Task" click was refused with a driver
// error (22P02). The fake above accepts any text in any column, which is why no test saw it: these tests
// therefore assert on WHAT IS WRITTEN, not only on the answer.
describe('makePgLogisticsStore — a task is stored against the incident’s row', () => {
  const INCIDENT_ROW = '00000000-0000-4000-8000-0000000000a1';
  const DOMAIN_ID = asId<IncidentId>('us-ca-wildfire-demo');
  const rowsWithIncident = (): Map<unknown, Row[]> => {
    const m = seededRows(CONTRACT_FIXTURE);
    m.set(incident, [
      { id: INCIDENT_ROW, domain_id: String(DOMAIN_ID), domainId: String(DOMAIN_ID) },
    ]);
    return m;
  };
  const propose = (incidentId: IncidentId) => ({
    id: asId<ResourceTaskId>('task-1754-1'),
    resourceId: asId<ResourceId>('res-1'),
    incidentId,
    status: 'PROPOSED' as const,
  });

  it('writes the incident ROW id (a uuid), never the domain id, and answers with the domain id', async () => {
    const fake = makeFakeDb(rowsWithIncident());
    const store = makePgLogisticsStore({ db: fake.db, verifiedIncidents: [DOMAIN_ID] });
    const created = await store.task(propose(DOMAIN_ID));
    if (!isOk(created)) throw new Error(`expected ok, got ${created.error.message}`);
    const written = fake.inserts.find((i) => i.table === resourceTask)?.values;
    expect(written?.['incidentId']).toBe(INCIDENT_ROW);
    // The caller keeps talking in its own id: the next request it sends names the same incident.
    expect(String(created.value.incidentId)).toBe(String(DOMAIN_ID));
  });

  it('advancing that task keeps answering with the domain id', async () => {
    const fake = makeFakeDb(rowsWithIncident());
    const store = makePgLogisticsStore({ db: fake.db, verifiedIncidents: [DOMAIN_ID] });
    const created = await store.task(propose(DOMAIN_ID));
    if (!isOk(created)) throw new Error('expected ok');
    const advanced = await store.task({
      ...propose(DOMAIN_ID),
      id: created.value.id,
      status: 'TASKED',
    });
    if (!isOk(advanced)) throw new Error(`expected ok, got ${advanced.error.message}`);
    expect(advanced.value.status).toBe('TASKED');
    expect(String(advanced.value.incidentId)).toBe(String(DOMAIN_ID));
  });

  it('refuses, with NOT_FOUND and no write, a verified incident that has no stored row', async () => {
    const fake = makeFakeDb(seededRows(CONTRACT_FIXTURE)); // holds no row for this incident
    const store = makePgLogisticsStore({ db: fake.db, verifiedIncidents: [DOMAIN_ID] });
    const refused = await store.task(propose(DOMAIN_ID));
    expect(isErr(refused)).toBe(true);
    if (isErr(refused)) expect(refused.error.code).toBe('NOT_FOUND');
    expect(fake.inserts.filter((i) => i.table === resourceTask)).toHaveLength(0);
  });
});

describe('makePgLogisticsStore — durable-store specifics', () => {
  it('lets the DB mint the surrogate uuid PK and returns the STORED entity', async () => {
    const fake = makeFakeDb(seededRows(CONTRACT_FIXTURE));
    const store = makePgLogisticsStore({ db: fake.db, verifiedIncidents: [CONTRACT_INCIDENT] });
    const registered = await store.register(
      makeResource({
        id: asId<ResourceId>('res-not-a-uuid'),
        kind: 'MEDICAL',
        status: 'AVAILABLE',
      }),
    );
    expect(isOk(registered)).toBe(true);
    if (isOk(registered)) expect(registered.value.id).toMatch(/^[0-9a-f]{8}-/);
    // The write itself never carries the caller's id — the column is a uuid the DB owns.
    const written = fake.inserts.find((i) => i.table === resource)?.values;
    expect(written).toBeDefined();
    expect(written).not.toHaveProperty('id');
  });

  it('survives a "restart": a second store over the SAME rows sees the earlier tasking', async () => {
    // The whole point of FEATURE_STORE=postgres — the in-memory twin cannot make this promise.
    const rows = seededRows(CONTRACT_FIXTURE);
    const first = makePgLogisticsStore({
      db: makeFakeDb(rows).db,
      verifiedIncidents: [CONTRACT_INCIDENT],
    });
    const created = await first.task({
      id: asId('t-restart'),
      resourceId: asId('res-1'),
      incidentId: CONTRACT_INCIDENT,
      status: 'PROPOSED',
    });
    expect(isOk(created)).toBe(true);
    if (!isOk(created)) return;
    const second = makePgLogisticsStore({
      db: makeFakeDb(rows).db,
      verifiedIncidents: [CONTRACT_INCIDENT],
    });
    const advanced = await second.task({
      id: created.value.id,
      resourceId: asId('res-1'),
      incidentId: CONTRACT_INCIDENT,
      status: 'TASKED',
    });
    expect(isOk(advanced) && advanced.value.status).toBe('TASKED');
  });

  it('never queries Postgres for a non-uuid task id (a malformed literal is not an error to raise)', async () => {
    const fake = makeFakeDb(seededRows(CONTRACT_FIXTURE));
    const store = makePgLogisticsStore({ db: fake.db, verifiedIncidents: [CONTRACT_INCIDENT] });
    const created = await store.task({
      id: asId('task-1754-1'),
      resourceId: asId('res-1'),
      incidentId: CONTRACT_INCIDENT,
      status: 'PROPOSED',
    });
    // Treated as a brand-new task and CREATED, rather than sent to a uuid column that would reject it.
    expect(isOk(created) && created.value.status).toBe('PROPOSED');
    expect(fake.inserts.filter((i) => i.table === resourceTask)).toHaveLength(1);
  });

  it('a driver fault becomes a typed Result, never an exception (Art. XVI)', async () => {
    const boom = () => {
      throw Object.assign(new Error('connection reset'), { code: '08006' });
    };
    const fake = makeFakeDb(seededRows(CONTRACT_FIXTURE), boom);
    const store = makePgLogisticsStore({ db: fake.db, verifiedIncidents: [CONTRACT_INCIDENT] });
    const r = await store.register(
      makeResource({ id: asId<ResourceId>('res-x'), kind: 'CREW', status: 'AVAILABLE' }),
    );
    expect(isErr(r)).toBe(true);
    if (isErr(r)) expect(r.error.code).toBe('PARSE_ERROR');
  });

  it('returns an empty ranking when no shelter row is eligible (never a dead-end)', async () => {
    const rows = seededRows({ ...CONTRACT_FIXTURE, shelters: [] });
    const store = makePgLogisticsStore({ db: makeFakeDb(rows).db });
    const r = await store.findShelters([0, 0]);
    expect(isOk(r) && r.value).toEqual([]);
  });
});

// ── 2026-09-14: the incident's region is the roster ───────────────────────────────────────────────────
//
// `resource` carries no region column, so the region is applied geographically: a resource whose point
// lies inside the incident's region bbox belongs to its roster. The fake returns RAW rows, so the rows
// below carry both the DB column name (what `eq` matches) and the camelCase field (what the store reads).
describe('makePgLogisticsStore — listAvailable is the incident’s REGION roster', () => {
  const RO_ROW = '00000000-0000-4000-8000-0000000000e0';
  const CA_ROW = '00000000-0000-4000-8000-0000000000ca';
  const rowsWithRegions = (): Map<unknown, Row[]> => {
    const m = seededRows(CONTRACT_FIXTURE);
    m.set(region, [
      { id: RO_ROW, domain_id: 'ro', domainId: 'ro', bbox: [20.2, 43.6, 29.8, 48.3] },
      { id: CA_ROW, domain_id: 'us-ca', domainId: 'us-ca', bbox: [-124.5, 32.5, -114.1, 42.0] },
    ]);
    m.set(incident, [
      {
        domain_id: 'ro-flood-demo',
        domainId: 'ro-flood-demo',
        region_id: RO_ROW,
        regionId: RO_ROW,
      },
    ]);
    m.set(resource, [
      {
        id: 'res-ro',
        kind: 'MEDICAL',
        status: 'AVAILABLE',
        org: null,
        geom: { type: 'Point', coordinates: [28.03, 45.43] },
      },
      {
        id: 'res-ca',
        kind: 'ENGINE',
        status: 'AVAILABLE',
        org: null,
        geom: { type: 'Point', coordinates: [-121.6, 39.7] },
      },
      {
        id: 'res-ro-busy',
        kind: 'CREW',
        status: 'ASSIGNED',
        org: null,
        geom: { type: 'Point', coordinates: [28.1, 45.4] },
      },
      { id: 'res-nowhere', kind: 'SUPPLY', status: 'AVAILABLE', org: null, geom: null },
    ]);
    return m;
  };

  it('a discovered Romanian incident sees Romania’s available resources only — not California’s, not the unplaced one', async () => {
    const store = makePgLogisticsStore({ db: makeFakeDb(rowsWithRegions()).db });
    const r = await store.listAvailable(asId('discovered:ro:WILDFIRE:102:182'));
    if (!isOk(r)) throw new Error('expected ok');
    expect(r.value.map((x) => String(x.id))).toEqual(['res-ro']);
  });

  it('a seeded incident resolves its region through its incident row', async () => {
    const store = makePgLogisticsStore({ db: makeFakeDb(rowsWithRegions()).db });
    const r = await store.listAvailable(asId('ro-flood-demo'));
    if (!isOk(r)) throw new Error('expected ok');
    expect(r.value.map((x) => String(x.id))).toEqual(['res-ro']);
  });

  it('an incident whose region cannot be resolved falls back to the whole AVAILABLE roster (never a dark board)', async () => {
    const store = makePgLogisticsStore({ db: makeFakeDb(rowsWithRegions()).db });
    const r = await store.listAvailable(asId('unknown-incident'));
    if (!isOk(r)) throw new Error('expected ok');
    expect(r.value.map((x) => String(x.id)).sort()).toEqual(['res-ca', 'res-nowhere', 'res-ro']);
  });
});
