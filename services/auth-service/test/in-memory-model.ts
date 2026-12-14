import { Types } from 'mongoose';

type Row = Record<string, any>;

// A tiny stand-in for a Mongoose model that keeps everything in an array.
// The tests use it so they run without a real MongoDB. It supports only what the services call.
class FakeDoc {
  constructor(
    private readonly store: InMemoryModel,
    data: Row,
  ) {
    Object.assign(this, data);
  }
  async save() {
    this.store.touch(this as unknown as Row);
    return this;
  }
  toJSON() {
    const out: Row = { ...(this as unknown as Row) };
    delete out.store;
    out.id = String(out._id);
    delete out._id;
    delete out.__v;
    delete out.passwordHash;
    return out;
  }
}

export class InMemoryModel {
  rows: FakeDoc[] = [];
  constructor(
    private readonly unique: string[] = ['email'],
    private readonly defaults: Row = {},
  ) {}

  touch(row: Row) {
    row.updatedAt = new Date();
  }

  private matches(row: Row, filter: Row = {}) {
    return Object.entries(filter).every(([k, v]) => String(row[k]) === String(v));
  }

  private query<T>(run: () => T, sortable?: FakeDoc[] | (() => FakeDoc[])) {
    let spec: Row | undefined;
    const q = {
      sort: (s: Row) => {
        spec = s;
        return q;
      },
      exec: async () => {
        const result = run();
        if (spec && Array.isArray(result)) {
          const [[key, dir]] = Object.entries(spec);
          return [...result].sort((a: Row, b: Row) => (a[key] > b[key] ? 1 : -1) * (dir < 0 ? -1 : 1));
        }
        return result;
      },
    };
    void sortable;
    return q;
  }

  async create(data: Row) {
    const normalised: Row = { ...this.defaults, ...data };
    if (typeof normalised.email === 'string') normalised.email = normalised.email.toLowerCase().trim();
    for (const key of this.unique) {
      if (this.rows.some((r) => (r as unknown as Row)[key] === normalised[key])) {
        throw Object.assign(new Error('duplicate key'), { code: 11000 });
      }
    }
    const now = new Date();
    const doc = new FakeDoc(this, { ...normalised, _id: new Types.ObjectId(), createdAt: now, updatedAt: now });
    this.rows.push(doc);
    return doc;
  }

  find(filter?: Row) {
    return this.query(() => this.rows.filter((r) => this.matches(r as unknown as Row, filter)));
  }

  findOne(filter?: Row) {
    return this.query(() => this.rows.find((r) => this.matches(r as unknown as Row, filter)) ?? null);
  }

  findById(id: string) {
    return this.findOne({ _id: id });
  }

  findByIdAndUpdate(id: string, patch: Row) {
    return this.query(() => {
      const doc = this.rows.find((r) => String((r as unknown as Row)._id) === String(id));
      if (!doc) return null;
      if (patch.email) {
        const taken = this.rows.some((r) => r !== doc && (r as unknown as Row).email === patch.email);
        if (taken) throw Object.assign(new Error('duplicate key'), { code: 11000 });
      }
      Object.assign(doc, patch, { updatedAt: new Date() });
      return doc;
    });
  }

  findByIdAndDelete(id: string) {
    return this.query(() => {
      const i = this.rows.findIndex((r) => String((r as unknown as Row)._id) === String(id));
      return i === -1 ? null : this.rows.splice(i, 1)[0];
    });
  }
}
