import { JwtService } from '@nestjs/jwt';
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import type { AddressInfo } from 'node:net';
import { cairoDay } from '../../src/reports/day.js';

export interface FakeChild {
  _id: string;
  name: string;
  classroom: string;
  parentId: string;
}

// Rows like Ali's meals-service and naps-service send them.
export interface FakeMeal {
  childId: string;
  mealType: string;
  food: string;
  amount: string;
  eatenAt: string;
  deletedAt?: string | null;
}
export interface FakeNap {
  childId: string;
  startedAt: string;
  endedAt: string | null;
  quality: string | null;
  deletedAt?: string | null;
}

// A tiny HTTP server that answers like Hala's children-service and Shahd's users-service, with their
// real rules, so the real clients (fetch, headers, timeouts, error translation) are exercised:
//   GET /children/:id                 401 without a valid token, 404 unknown, 403 another family's child
//   GET /children/parent/:parentId    a parent only for themself
//   GET /children/classroom/:name     staff only
//   GET /users/:id                    { classroom }, only for that user or an admin
//   GET /meals?date=D, /naps?date=D   the whole nursery's day (Ali's services), staff only
//   GET /meals/child/:id, /naps/...   one child's rows, a parent only for their own child
// "failWith" makes every answer that status, to test what happens when the service breaks;
// "mealsFailWith" and "napsFailWith" break only meals or only naps.
export async function startFakeTeamServices(
  secret: string,
  children: FakeChild[],
  classrooms: Record<string, string>,
  care: { meals?: FakeMeal[]; naps?: FakeNap[] } = {},
) {
  const jwt = new JwtService({ secret });
  const requests: { path: string; authorization?: string }[] = [];
  const state = { failWith: 0, mealsFailWith: 0, napsFailWith: 0 };

  const answer = async (req: IncomingMessage, res: ServerResponse) => {
    const path = req.url ?? '';
    requests.push({ path, authorization: req.headers.authorization });
    const send = (status: number, body: unknown) => {
      res.writeHead(status, { 'content-type': 'application/json' });
      res.end(JSON.stringify(body));
    };
    if (state.failWith) return send(state.failWith, { message: 'Something broke' });

    let user: { sub: string; role: string } | undefined;
    try {
      const token = req.headers.authorization?.replace(/^Bearer /, '');
      user = token ? await jwt.verifyAsync(token) : undefined;
    } catch {
      user = undefined;
    }
    if (!user) return send(401, { message: 'Please log in first' });
    const [pathname, search = ''] = path.split('?');
    const [, resource, a, b] = pathname.split('/').map(decodeURIComponent);

    if (resource === 'meals' || resource === 'naps') {
      const broken = resource === 'meals' ? state.mealsFailWith : state.napsFailWith;
      if (broken) return send(broken, { message: 'Something broke' });
      const rows: (FakeMeal | FakeNap)[] = (resource === 'meals' ? care.meals : care.naps) ?? [];
      const timeOf = (row: FakeMeal | FakeNap) => ('eatenAt' in row ? row.eatenAt : row.startedAt);
      if (a === 'child') {
        const child = children.find((c) => c._id === b);
        if (user.role === 'parent' && child?.parentId !== user.sub) return send(403, { message: 'Not your child' });
        return send(200, rows.filter((r) => r.childId === b && !r.deletedAt));
      }
      if (user.role === 'parent') return send(403, { message: 'You do not have access to this' });
      const day = new URLSearchParams(search).get('date');
      return send(200, rows.filter((r) => !r.deletedAt && (!day || cairoDay(new Date(timeOf(r))) === day)));
    }

    if (resource === 'users') {
      if (user.role !== 'admin' && user.sub !== a) return send(403, { message: 'You do not have access to this' });
      return send(200, { _id: a, classroom: classrooms[a] ?? '' });
    }
    if (resource === 'children' && a === 'parent') {
      if (user.role === 'parent' && user.sub !== b) return send(403, { message: 'You can only see your own children' });
      return send(200, children.filter((c) => c.parentId === b));
    }
    if (resource === 'children' && a === 'classroom') {
      if (user.role === 'parent') return send(403, { message: 'You do not have access to this' });
      return send(200, children.filter((c) => c.classroom === b));
    }
    if (resource === 'children') {
      const child = children.find((c) => c._id === a);
      if (!child) return send(404, { message: 'Child not found' });
      if (user.role === 'parent' && child.parentId !== user.sub) {
        return send(403, { message: 'You can only see your own children' });
      }
      return send(200, child);
    }
    return send(404, { message: 'Not found' });
  };

  const server = createServer((req, res) => void answer(req, res));
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address() as AddressInfo;
  return {
    url: `http://127.0.0.1:${port}`,
    requests,
    state,
    close: () => new Promise<void>((resolve) => server.close(() => resolve())),
  };
}
