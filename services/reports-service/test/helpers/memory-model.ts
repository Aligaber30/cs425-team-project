import { randomBytes } from 'node:crypto';

// An in-memory stand-in for a Mongoose model, so the tests need no database.
// It supports only the calls and operators these services use, and fails loudly on anything else.
type Doc = Record<string, any>;
type Filter = Record<string, any>;
type Order = Record<string, 1 | -1>;

const same = (a: unknown, b: unknown) =>
  a instanceof Date || b instanceof Date ? new Date(a as Date).getTime() === new Date(b as Date).getTime() : a === b;
// Like MongoDB, { tags: 'x' } matches a document whose tags array contains 'x'.
const has = (value: unknown, want: unknown) => (Array.isArray(value) ? value.some((v) => same(v, want)) : same(value, want));
const isOperators = (want: unknown) => want !== null && typeof want === 'object' && !(want instanceof Date) && !Array.isArray(want);

function matches(doc: Doc, filter: Filter = {}): boolean {
  return Object.entries(filter).every(([key, want]) => {
    if (!isOperators(want)) return has(doc[key], want);
    return Object.entries(want as Doc).every(([op, value]) => {
      const mine = doc[key];
      if (op === '$in') return (value as unknown[]).some((v) => has(mine, v));
      if (op === '$ne') return !has(mine, value);
      // Like MongoDB, a missing or null field never matches a comparison.
      if (mine === null || mine === undefined) return false;
      if (op === '$lt') return mine < value;
      if (op === '$lte') return mine <= value;
      if (op === '$gte') return mine >= value;
      throw new Error(`memory model: ${op} is not supported`);
    });
  });
}

function sorted(rows: Doc[], order: Order): Doc[] {
  return [...rows].sort((a, b) => {
    for (const [key, dir] of Object.entries(order)) {
      const av = a[key] ?? -Infinity;
      const bv = b[key] ?? -Infinity;
      if (av < bv) return -dir;
      if (av > bv) return dir;
    }
    return 0;
  });
}

// find(...).sort(...).limit(...).exec(), like a Mongoose query.
function query<T>(run: () => T) {
  let rows = run as () => any;
  const self = {
    sort(order: Order) {
      const before = rows;
      rows = () => sorted(before(), order);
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

function duplicateKey(fields: string[]) {
  return Object.assign(new Error(`E11000 duplicate key error (${fields.join(', ')})`), { code: 11000 });
}

// unique: the unique indexes of the real schema, for example [['childId', 'day']].
export function createMemoryModel(defaults: Doc = {}, options: { unique?: string[][] } = {}) {
  const docs: Doc[] = [];
  // Each new document gets a later time, so "newest first" is never a tie inside one test.
  let clock = Date.parse('2026-12-18T08:00:00.000Z');
  const now = () => new Date((clock += 1000));

  const apply = (doc: Doc, change: Doc) => {
    for (const [op, fields] of Object.entries(change)) {
      for (const [k, v] of Object.entries(fields as Doc)) {
        if (op === '$set') doc[k] = v;
        else if (op === '$inc') doc[k] = (doc[k] ?? 0) + v;
        else if (op === '$push') doc[k] = [...(doc[k] ?? []), v];
        else if (op === '$max') doc[k] = doc[k] === undefined || doc[k] === null || doc[k] < v ? v : doc[k];
        else if (op === '$addToSet') doc[k] = has(doc[k], v) ? doc[k] : [...(doc[k] ?? []), v];
        else throw new Error(`memory model: update ${op} is not supported`);
      }
    }
    doc.updatedAt = now();
  };
  const insert = (fields: Doc) => {
    for (const keys of options.unique ?? []) {
      if (docs.some((d) => keys.every((k) => same(d[k], fields[k])))) throw duplicateKey(keys);
    }
    const at = now();
    const doc = { ...structuredClone(defaults), ...fields, _id: randomBytes(12).toString('hex'), createdAt: at, updatedAt: at };
    docs.push(doc);
    return doc;
  };
  // The plain values of a filter become the fields of a document made by an upsert.
  const fieldsOf = (filter: Filter) => Object.fromEntries(Object.entries(filter).filter(([, v]) => !isOperators(v)));
  const first = (filter: Filter, order?: Order) => {
    const found = docs.filter((d) => matches(d, filter));
    return (order ? sorted(found, order) : found)[0];
  };

  return {
    docs,
    async create(fields: Doc) {
      return structuredClone(insert(fields));
    },
    find: (filter?: Filter) => query(() => docs.filter((d) => matches(d, filter))),
    findOne: (filter: Filter) => query(() => first(filter) ?? null),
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
    deleteMany: (filter: Filter) =>
      query(() => {
        const before = docs.length;
        for (let i = docs.length - 1; i >= 0; i--) if (matches(docs[i], filter)) docs.splice(i, 1);
        return { deletedCount: before - docs.length };
      }),
    updateOne: (filter: Filter, change: Doc) =>
      query(() => {
        const doc = docs.find((d) => matches(d, filter));
        if (doc) apply(doc, change);
        return { matchedCount: doc ? 1 : 0 };
      }),
    findOneAndUpdate: (filter: Filter, change: Doc, opts: { upsert?: boolean; sort?: Order } = {}) =>
      query(() => {
        let doc = first(filter, opts.sort);
        if (!doc && opts.upsert) doc = insert(fieldsOf(filter));
        if (doc) apply(doc, change);
        return doc ?? null;
      }),
  };
}

export type MemoryModel = ReturnType<typeof createMemoryModel>;
