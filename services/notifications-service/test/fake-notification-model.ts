import { Types } from 'mongoose';

type Row = Record<string, any>;

// A tiny stand-in for the Mongoose notification model that keeps everything in an array,
// so the tests run without a real MongoDB. It supports only the calls the service makes.
class FakeDoc {
  constructor(data: Row) {
    Object.assign(this, data);
  }
  toJSON() {
    const out: Row = { ...(this as unknown as Row) };
    out.id = String(out._id);
    delete out._id;
    return out;
  }
}

export class FakeNotificationModel {
  rows: FakeDoc[] = [];

  async create(data: Row) {
    const doc = new FakeDoc({
      ...data,
      _id: new Types.ObjectId(),
      createdAt: new Date(),
      updatedAt: new Date(),
    });
    this.rows.push(doc);
    return doc;
  }

  private matches(row: Row, filter: Row = {}) {
    return Object.entries(filter).every(([k, v]) => {
      if (v && typeof v === 'object' && '$ne' in v)
        return !(row[k] as unknown[]).includes(v.$ne);
      if (v && typeof v === 'object' && '$gt' in v)
        return String(row[k]) > String(v.$gt);
      return String(row[k]) === String(v);
    });
  }

  find(filter: Row = {}) {
    let sortSpec: Row = {};
    let max = Infinity;
    const q = {
      sort: (s: Row) => ((sortSpec = s), q),
      limit: (n: number) => ((max = n), q),
      exec: async () => {
        const [[key, dir]] = Object.entries(sortSpec).length
          ? Object.entries(sortSpec)
          : [['_id', 1]];
        const val = (r: Row) =>
          key === '_id' ? String(r._id) : (r[key]?.getTime?.() ?? r[key]);
        return this.rows
          .filter((r) => this.matches(r as Row, filter))
          .sort(
            (a, b) =>
              (val(a as Row) > val(b as Row)
                ? 1
                : val(a as Row) < val(b as Row)
                  ? -1
                  : 0) * (dir < 0 ? -1 : 1),
          )
          .slice(0, max);
      },
    };
    return q;
  }

  countDocuments(filter: Row = {}) {
    return {
      exec: async () =>
        this.rows.filter((r) => this.matches(r as Row, filter)).length,
    };
  }

  updateOne(filter: Row, update: Row) {
    return {
      exec: async () => {
        const hit = this.rows.find((r) => this.matches(r as Row, filter));
        if (hit) this.apply(hit as Row, update);
        return { matchedCount: hit ? 1 : 0, modifiedCount: hit ? 1 : 0 };
      },
    };
  }

  updateMany(filter: Row, update: Row) {
    return {
      exec: async () => {
        const hits = this.rows.filter((r) => this.matches(r as Row, filter));
        hits.forEach((h) => this.apply(h as Row, update));
        return { matchedCount: hits.length, modifiedCount: hits.length };
      },
    };
  }

  private apply(row: Row, update: Row) {
    for (const [k, v] of Object.entries(update.$addToSet ?? {})) {
      if (!row[k].includes(v)) row[k].push(v);
    }
  }
}
