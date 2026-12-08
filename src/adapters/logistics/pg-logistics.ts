// BEACON — Postgres ResourceLogisticsPort adapter (plan §0 decisions 14/17; ADR-013, Art. II). The DURABLE
// twin of `memory-logistics.ts`: under FEATURE_STORE=postgres a tasked resource, a registered asset and an
// opened shelter survive a restart. Until this existed, `FEATURE_STORE=postgres` moved the reports/regions/
// sources stores onto Postgres while logistics silently stayed in process memory — so the one configuration
// the live demo runs lost every tasking on restart.
//
// PARITY IS TESTED, NOT PROMISED: both stores are driven through ONE exported contract suite
// (`logistics-contract.test-suite.ts`), so an eligibility rule, an ordering or a lifecycle guard that
// changes on one side and not the other turns the build red instead of diverging in production. The
// shelter objective and the spare-capacity predicate are literally the same functions
// (`shelter-ranking.ts`), not two implementations that agree today.
//
// IDENTITY — the one deliberate difference, and why it is not a semantic one: `resource.id` and
// `resource_task.id` are `uuid` columns while BEACON's runtime ids are not uuids (`task-<boot>-<n>`), so the
// DB mints the surrogate key and the STORED entity is what the caller gets back (`read-models.ts` made the
// same call for `public_report`). The observable contract is unchanged — an unknown id CREATES and must
// start at PROPOSED, a known id ADVANCES exactly one legal hop — because a caller advances the task it was
// handed, which is what the HTTP client already does (`feature-router.ts` POST /resource-tasks).
//
// THE INCIDENT A TASK NAMES (2026-12-08). `resource_task.incident_id` is a uuid foreign key to `incident.id`,
// while every caller names an incident by its domain id (`us-ca-wildfire-demo`, `discovered:ro:…`). This
// store translates in both directions (`natural-keys.ts`, the same resolver the SitRep write uses): the row
// id is what is written, the caller's own id is what is answered. An incident with no stored row is refused
// with NOT_FOUND — a parent row is never invented to make an insert succeed. An existing task is advanced
// only under the incident it is stored against (CONFLICT otherwise), in both stores.
import { eq } from 'drizzle-orm';
import { InvalidTransition, Unauthorized } from '@/domain/errors.js';
import { DomainError } from '@/domain/errors.js';
import type { Resource } from '@/domain/resource.js';
import { transitionResourceTask } from '@/domain/resource-task.js';
import type { ResourceTask, ResourceTaskStatus } from '@/domain/resource-task.js';
import type { IncidentId } from '@/domain/value-objects/ids.js';
import type { BBox } from '@/domain/value-objects/geo.js';
import type { Db } from '@/adapters/persistence/client.js';
import { tryResult } from '@/adapters/persistence/repository.js';
import {
  resourceMapper,
  resourceTaskMapper,
  shelterMapper,
} from '@/adapters/persistence/mappers.js';
import {
  incident,
  region,
  resource,
  resourceTask,
  shelter,
} from '@/adapters/persistence/schema.js';
import { resolveIncidentRowId, resolveRegionRowId } from '@/adapters/persistence/natural-keys.js';
import type { LogisticsAdapter, LogisticsOptions } from './memory-logistics.js';
import { DEFAULT_CAPACITY_MATCH_DIRECTION, rankShelters } from './shelter-ranking.js';

type TaskRow = typeof resourceTask.$inferSelect;

export interface PgLogisticsOptions extends LogisticsOptions {
  readonly db: Db;
  /**
   * Incidents whose triggering source is VERIFIED (Art. XIII / ST1) — INJECTED, exactly as the in-memory
   * seed injects it, so both stores refuse an unverified tasking on identical terms. Deriving it from the
   * report/incident lifecycle is the composition root's job in a real deployment, not this adapter's.
   */
  readonly verifiedIncidents?: readonly IncidentId[];
}

/**
 * The text shape a `uuid` column accepts. An id that is not a uuid cannot name an existing row, so it is
 * treated as "no such task" here rather than handed to Postgres, which would reject the literal (22P02)
 * and turn a plain CREATE into a driver error.
 */
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** `.returning()` yields ≥1 row on a write; guard so a domain mapper never receives `undefined`. */
function firstRow<R>(rows: readonly R[], what: string): R {
  const row = rows[0];
  if (row === undefined) throw new DomainError('PARSE_ERROR', `${what} returned no row`);
  return row;
}

/** The bbox of the region an incident belongs to (by its incident row, or by the region a discovered id encodes). */
async function regionBoxOfIncident(db: Db, incidentId: string): Promise<BBox | null> {
  const encoded = /^discovered:([^:]+):/.exec(incidentId)?.[1];
  const regionRowId =
    encoded !== undefined
      ? await resolveRegionRowId(db, encoded)
      : ((
          await db
            .select({ regionId: incident.regionId })
            .from(incident)
            .where(eq(incident.domainId, incidentId))
            .limit(1)
        )[0]?.regionId ?? null);
  if (regionRowId === null) return null;
  const [row] = await db
    .select({ bbox: region.bbox })
    .from(region)
    .where(eq(region.id, regionRowId))
    .limit(1);
  const bbox = row?.bbox;
  return Array.isArray(bbox) && bbox.length === 4 && bbox.every((n) => typeof n === 'number')
    ? (bbox as unknown as BBox)
    : null;
}

/** A resource with no position is unplaced and belongs to no regional roster. */
function pointInBox(geom: unknown, box: BBox): boolean {
  const c = (geom as { readonly type?: unknown; readonly coordinates?: unknown } | null)
    ?.coordinates;
  if (!Array.isArray(c) || typeof c[0] !== 'number' || typeof c[1] !== 'number') return false;
  return c[0] >= box[0] && c[0] <= box[2] && c[1] >= box[1] && c[1] <= box[3];
}

async function findTaskRow(db: Db, id: string): Promise<TaskRow | undefined> {
  if (!UUID_RE.test(id)) return undefined;
  const [row] = await db.select().from(resourceTask).where(eq(resourceTask.id, id)).limit(1);
  return row;
}

/** The uuid `resource_task.incident_id` must carry for the incident a task names, or a typed refusal. */
async function incidentRowIdOf(db: Db, incidentId: IncidentId): Promise<string> {
  const rowId = await resolveIncidentRowId(db, String(incidentId));
  if (rowId === null) {
    throw new DomainError(
      'NOT_FOUND',
      `incident ${String(incidentId)} has no stored row; a resource task needs one`,
    );
  }
  return rowId;
}

/**
 * A task is advanced only under the incident it is stored against. The verified-source gate is per
 * incident, so without this a caller who knows a task id could move it while naming a different verified
 * incident. Checked BEFORE the update: a refused request changes nothing.
 */
async function assertSameIncident(db: Db, existing: TaskRow, asked: IncidentId): Promise<void> {
  const rowId = await resolveIncidentRowId(db, String(asked));
  if (rowId === null || rowId !== existing.incidentId) {
    throw new DomainError('CONFLICT', `resource task ${existing.id} belongs to another incident`);
  }
}

/** A brand-new task must enter the lifecycle at PROPOSED (its start state, EV9) — the memory guard, verbatim. */
async function createTask(db: Db, task: ResourceTask): Promise<ResourceTask> {
  if (task.status !== 'PROPOSED') {
    throw new InvalidTransition(`a new resource task must start at PROPOSED, got ${task.status}`);
  }
  const incidentRowId = await incidentRowIdOf(db, task.incidentId);
  const rows = await db
    .insert(resourceTask)
    .values({ ...resourceTaskMapper.toRow(task), incidentId: incidentRowId })
    .returning();
  return resourceTaskMapper.fromRow(firstRow(rows, 'resource_task.create'));
}

/**
 * Advance an existing row by exactly one legal forward hop. The DOMAIN machine decides (it throws
 * InvalidTransition on a skip or a backward move) — the guard is never re-expressed in SQL, so the DB CHECK,
 * the domain union and this adapter cannot disagree about what a legal tasking hop is.
 */
async function stepTask(db: Db, existing: TaskRow, to: ResourceTaskStatus): Promise<ResourceTask> {
  const next = transitionResourceTask(resourceTaskMapper.fromRow(existing), to);
  const rows = await db
    .update(resourceTask)
    .set({ status: next.status })
    .where(eq(resourceTask.id, existing.id))
    .returning();
  return resourceTaskMapper.fromRow(firstRow(rows, 'resource_task.advance'));
}

/**
 * Build the durable Postgres logistics store. Same `LogisticsAdapter` surface as `makeLogisticsAdapter`, so
 * it is a drop-in for `HttpFeatureDeps.logistics`. Failure NEVER throws upstream: every op is wrapped in
 * `tryResult`, which maps a driver fault to a typed DomainError (repository.ts).
 */
export function makePgLogisticsStore(options: PgLogisticsOptions): LogisticsAdapter {
  const { db } = options;
  const verified = new Set<string>((options.verifiedIncidents ?? []).map((id) => String(id)));
  const direction = options.capacityMatchDirection ?? DEFAULT_CAPACITY_MATCH_DIRECTION;

  return {
    // incidentId scopes the query; like the memory store this is a REGION-level registry, so every
    // AVAILABLE asset is returned and the HTTP layer applies the org scoping (SPEC §2.2).
    // THE INCIDENT'S REGION IS THE ROSTER (2026-09-14). Resources are a region-level registry; a logistics
    // board for a fire in Butte County must not offer Romania's ambulances, and a discovered incident —
    // which no seeded task ever named — must still see its region's crews. `resource` carries no region
    // column (and the schema is frozen for this release), so the region is applied GEOGRAPHICALLY: a
    // resource whose position lies inside the incident's region bbox belongs to its roster. The region
    // comes from the incident row, or from the region encoded in a `discovered:<region>:…` id. When neither
    // resolves (an unseeded database, a memory-posture id), the whole AVAILABLE roster is returned as
    // before, so the board never goes dark for want of a join.
    listAvailable: (incidentId) =>
      tryResult(async () => {
        const box = await regionBoxOfIncident(db, String(incidentId));
        const rows = await db.select().from(resource).where(eq(resource.status, 'AVAILABLE'));
        return rows
          .filter((r) => box === null || pointInBox(r.geom, box))
          .map(resourceMapper.fromRow);
      }),

    // Eligibility + ordering are deliberately NOT pushed into SQL: `rankShelters`/`hasSpareCapacity` are the
    // single shared definition both stores rank with (see shelter-ranking.ts). A WHERE clause here would be
    // a second copy of the rule, free to drift the moment the objective changes.
    findShelters: (near) =>
      tryResult(async () =>
        rankShelters((await db.select().from(shelter)).map(shelterMapper.fromRow), near, direction),
      ),

    task: (task) =>
      tryResult(async () => {
        if (!verified.has(String(task.incidentId))) {
          throw new Unauthorized(
            `resource task requires a VERIFIED source (Art. XIII/ST1): incident ${String(task.incidentId)}`,
          );
        }
        const existing = await findTaskRow(db, String(task.id));
        if (existing !== undefined) await assertSameIncident(db, existing, task.incidentId);
        const stored =
          existing === undefined
            ? await createTask(db, task)
            : await stepTask(db, existing, task.status);
        // The stored row carries the incident's row uuid; by here it is the row the caller's id names
        // (written so on create, asserted so on advance), and the caller keeps talking in its own id.
        return { ...stored, incidentId: task.incidentId };
      }),

    register: (entity: Resource) =>
      tryResult(async () => {
        const rows = await db.insert(resource).values(resourceMapper.toRow(entity)).returning();
        return resourceMapper.fromRow(firstRow(rows, 'resource.register'));
      }),
  };
}
