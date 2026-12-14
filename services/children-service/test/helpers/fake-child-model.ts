import { randomBytes } from 'node:crypto';

// An in-memory stand-in for the Mongoose Child model, so the e2e tests never touch
// a real database. It supports only the calls ChildrenService makes, and copies the
// rules MongoDB would enforce: unique code (error 11000) and schema defaults.
type Doc = Record<string, unknown> & { _id: string; code: string };

const query = <T>(fn: () => T) => ({ exec: async () => fn() });
const matches = (doc: Doc, filter: Record<string, unknown> = {}) =>
  Object.entries(filter).every(([k, v]) => doc[k] === v);
const duplicateKey = () =>
  Object.assign(new Error('E11000 duplicate key error'), { code: 11000 });

export function createFakeChildModel() {
  const docs = new Map<string, Doc>();
  const copy = (d: Doc | undefined) => (d ? structuredClone(d) : null);
  const codeTaken = (code: unknown, exceptId?: string) =>
    [...docs.values()].some((d) => d.code === code && d._id !== exceptId);

  return {
    docs,
    async create(dto: Record<string, unknown>) {
      if (codeTaken(dto.code)) throw duplicateKey();
      const now = new Date().toISOString();
      // Like Mongoose, a field sent as undefined counts as missing, so defaults apply.
      const defined = Object.fromEntries(
        Object.entries(dto).filter(([, v]) => v !== undefined),
      );
      const doc: Doc = {
        photoUrl: '',
        ...defined,
        age: Number(dto.age),
        _id: randomBytes(12).toString('hex'),
        code: String(dto.code),
        createdAt: now,
        updatedAt: now,
      };
      docs.set(doc._id, doc);
      return copy(doc);
    },
    find: (filter?: Record<string, unknown>) =>
      query(() => [...docs.values()].filter((d) => matches(d, filter)).map(copy)),
    findById: (id: string) => query(() => copy(docs.get(id))),
    findOne: (filter: Record<string, unknown>) =>
      query(() => copy([...docs.values()].find((d) => matches(d, filter)))),
    findByIdAndUpdate: (id: string, update: Record<string, unknown>) =>
      query(() => {
        const doc = docs.get(id);
        if (!doc) return null;
        if (update.code !== undefined && codeTaken(update.code, id)) {
          throw duplicateKey();
        }
        Object.assign(doc, update, { updatedAt: new Date().toISOString() });
        return copy(doc);
      }),
    findByIdAndDelete: (id: string) =>
      query(() => {
        const doc = docs.get(id);
        docs.delete(id);
        return copy(doc);
      }),
  };
}
