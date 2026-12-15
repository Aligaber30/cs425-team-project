import { randomBytes } from 'node:crypto';

// An in-memory stand-in for a Mongoose model, so the tests need no database.
// It supports only the calls and operators this service uses.
type Doc = Record<string, any>;
type Filter = Record<string, any>;

const matches = (doc: Doc, filter: Filter = {}) =>
  Object.entries(filter).every(([key, want]) => {
    if (want === null || typeof want !== 'object') return doc[key] === want;
    return Object.entries(want as Doc).every(([op, value]) => {
      if (op === '$gt') return doc[key] > value;
      if (op === '$gte') return doc[key] >= value;
      if (op === '$lte') return doc[key] <= value;
      throw new Error(`fake model: ${op} is not supported`);
    });
  });

// find(...).sort(...).limit(...).select(...).exec(), like a Mongoose query.
function query(run: () => Doc[], one = false) {
  let rows = run;
  const self = {
    sort(order: Record<string, 1 | -1>) {
      const before = rows;
      rows = () =>
        [...before()].sort((a, b) => {
          for (const [key, dir] of Object.entries(order)) {
            if (a[key] < b[key]) return -dir;
            if (a[key] > b[key]) return dir;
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
    select(fields: string) {
      const before = rows;
      const keep = fields.split(' ').filter((f) => !f.startsWith('-'));
      rows = () => before().map((d) => Object.fromEntries(keep.map((k) => [k, d[k]])));
      return self;
    },
    exec: async () => (one ? (structuredClone(rows()[0]) ?? null) : structuredClone(rows())),
  };
  return self;
}

export function createFakeModel(defaults: Doc = {}) {
  const docs: Doc[] = [];
  const find = (filter?: Filter) => docs.filter((d) => matches(d, filter));
  const update = (found: Doc[], change: Doc) => {
    // Like Mongoose: a field that is undefined is left alone.
    const defined = Object.entries(change).filter(([, v]) => v !== undefined);
    for (const doc of found) Object.assign(doc, Object.fromEntries(defined), { updatedAt: new Date() });
    return found;
  };
  return {
    docs,
    async create(dto: Doc) {
      const now = new Date();
      const doc = { ...defaults, ...dto, _id: randomBytes(12).toString('hex'), createdAt: now, updatedAt: now };
      docs.push(doc);
      return structuredClone(doc);
    },
    find: (filter?: Filter) => query(() => find(filter)),
    findOne: (filter: Filter) => query(() => find(filter), true),
    findById: (_id: string) => query(() => find({ _id }), true),
    updateMany: (filter: Filter, change: Doc) => query(() => update(find(filter), change)),
    findOneAndUpdate: (filter: Filter, change: Doc) =>
      query(() => update(find(filter).slice(0, 1), change), true),
    findByIdAndUpdate: (_id: string, change: Doc) => query(() => update(find({ _id }), change), true),
    findByIdAndDelete: (_id: string) =>
      query(() => {
        const at = docs.findIndex((d) => d._id === _id);
        return at < 0 ? [] : docs.splice(at, 1);
      }, true),
  };
}
