import { randomBytes } from 'node:crypto';

// An in-memory stand-in for the Mongoose Attendance model, so the tests never touch
// a real database. It supports only the calls AttendanceService makes, and applies
// the schema defaults (checkInTime and checkOutTime start as null).
type Doc = Record<string, unknown> & { _id: string };
type Range = { $gte?: Date; $lte?: Date };

const copy = (d: Doc | undefined) => (d ? structuredClone(d) : null);

function matches(doc: Doc, filter: Record<string, unknown> = {}): boolean {
  return Object.entries(filter).every(([key, want]) => {
    const have = doc[key];
    if (want && typeof want === 'object' && !(want instanceof Date)) {
      const { $gte, $lte } = want as Range;
      const t = new Date(have as Date).getTime();
      return ($gte === undefined || t >= $gte.getTime()) && ($lte === undefined || t <= $lte.getTime());
    }
    return have === want;
  });
}

function sortBy(docs: Doc[], spec: Record<string, 1 | -1>): Doc[] {
  const [[key, dir]] = Object.entries(spec);
  return [...docs].sort(
    (a, b) => (new Date(a[key] as Date).getTime() - new Date(b[key] as Date).getTime()) * dir,
  );
}

export function createFakeAttendanceModel() {
  const docs = new Map<string, Doc>();
  const list = (filter?: Record<string, unknown>) =>
    [...docs.values()].filter((d) => matches(d, filter)).map((d) => copy(d) as Doc);

  return {
    docs,
    async create(dto: Record<string, unknown>) {
      const now = new Date();
      // Like Mongoose, a field sent as undefined counts as missing, so defaults apply.
      const defined = Object.fromEntries(Object.entries(dto).filter(([, v]) => v !== undefined));
      const doc: Doc = {
        checkInTime: null,
        checkOutTime: null,
        ...defined,
        _id: randomBytes(12).toString('hex'),
        createdAt: now,
        updatedAt: now,
      };
      docs.set(doc._id, doc);
      return copy(doc);
    },
    find: (filter?: Record<string, unknown>) => ({
      sort: (spec: Record<string, 1 | -1>) => ({ exec: async () => sortBy(list(filter), spec) }),
      exec: async () => list(filter),
    }),
    findOne: (filter: Record<string, unknown>) => ({
      exec: async () => copy([...docs.values()].find((d) => matches(d, filter))),
    }),
    findByIdAndUpdate: (id: string, update: Record<string, unknown>) => ({
      exec: async () => {
        const doc = docs.get(id);
        if (!doc) return null;
        Object.assign(doc, update, { updatedAt: new Date() });
        return copy(doc);
      },
    }),
    findByIdAndDelete: (id: string) => ({
      exec: async () => {
        const doc = docs.get(id);
        docs.delete(id);
        return copy(doc);
      },
    }),
  };
}
