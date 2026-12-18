import { randomBytes } from 'node:crypto';

// An in-memory stand-in for a Mongoose model, so the tests need no database.
// It supports only the calls and operators reports-service uses, and fails loudly on anything else.
type Doc = Record<string, any>;
type Filter = Record<string, any>;

const same = (a: unknown, b: unknown) =>
  a instanceof Date || b instanceof Date ? new Date(a as Date).getTime() === new Date(b as Date).getTime() : a === b;

function matches(doc: Doc, filter: Filter = {}): boolean {
  return Object.entries(filter).every(([key, want]) => {
    if (want === null || typeof want !== 'object' || want instanceof Date) return same(doc[key], want);
    return Object.entries(want as Doc).every(([op, value]) => {
      if (op === '$in') return (value as unknown[]).some((v) => same(doc[key], v));
      if (op === '$lt') return doc[key] < value;
      if (op === '$gte') return doc[key] >= value;
      throw new Error(`memory model: ${op} is not supported`);
    });
  });
}

// find(...).sort(...).limit(...).exec(), like a Mongoose query.
function query<T>(run: () => T) {
  let rows = run as () => any;
  const self = {
    sort(order: Record<string, 1 | -1>) {
      const before = rows;
      rows = () =>
        [...before()].sort((a: Doc, b: Doc) => {
          for (const [key, dir] of Object.entries(order)) {
            const av = a[key] ?? -Infinity;
            const bv = b[key] ?? -Infinity;
            if (av < bv) return -dir;
            if (av > bv) return dir;
          }
          return 0;
        });
      return self;
    },
    limit(n: number) {
      const before = rows;
      rows = () => before().slice(0, n);
      return self;
    },
    exec: async () => structuredClone(rows()) as T,
  };
  return self;
}

export function createMemoryModel(defaults: Doc = {}) {
  const docs: Doc[] = [];
  // Each new document gets a later time, so "newest first" is never a tie inside one test.
  let clock = Date.parse('2026-12-18T08:00:00.000Z');
  const now = () => new Date((clock += 1000));

  const apply = (doc: Doc, change: Doc) => {
    for (const [op, fields] of Object.entries(change)) {
      if (op === '$set') Object.assign(doc, fields);
      else if (op === '$inc') for (const [k, v] of Object.entries(fields as Doc)) doc[k] = (doc[k] ?? 0) + v;
      else throw new Error(`memory model: update ${op} is not supported`);
    }
    doc.updatedAt = now();
  };
  const insert = (fields: Doc) => {
    const at = now();
    const doc = { ...structuredClone(defaults), ...fields, _id: randomBytes(12).toString('hex'), createdAt: at, updatedAt: at };
    docs.push(doc);
    return doc;
  };

  return {
    docs,
    async create(fields: Doc) {
      return structuredClone(insert(fields));
    },
    find: (filter?: Filter) => query(() => docs.filter((d) => matches(d, filter))),
    findById: (_id: string) => query(() => docs.find((d) => d._id === _id) ?? null),
    findByIdAndUpdate: (_id: string, change: Doc) =>
      query(() => {
        const doc = docs.find((d) => d._id === _id);
        if (doc) apply(doc, change);
        return doc ?? null;
      }),
    findByIdAndDelete: (_id: string) =>
      query(() => {
        const at = docs.findIndex((d) => d._id === _id);
        return at >= 0 ? docs.splice(at, 1)[0] : null;
      }),
    deleteOne: (filter: Filter) =>
      query(() => {
        const at = docs.findIndex((d) => matches(d, filter));
        if (at >= 0) docs.splice(at, 1);
        return { deletedCount: at >= 0 ? 1 : 0 };
      }),
    updateOne: (filter: Filter, change: Doc) =>
      query(() => {
        const doc = docs.find((d) => matches(d, filter));
        if (doc) apply(doc, change);
        return { matchedCount: doc ? 1 : 0 };
      }),
    findOneAndUpdate: (filter: Filter, change: Doc, options: { upsert?: boolean } = {}) =>
      query(() => {
        let doc = docs.find((d) => matches(d, filter));
        if (!doc && options.upsert) doc = insert({ ...filter });
        if (doc) apply(doc, change);
        return doc ?? null;
      }),
  };
}

export type MemoryModel = ReturnType<typeof createMemoryModel>;
