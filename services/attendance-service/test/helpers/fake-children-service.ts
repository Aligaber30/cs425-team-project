import { createServer, type IncomingHttpHeaders } from 'node:http';
import type { AddressInfo } from 'node:net';

// A tiny stand-in for children-service that answers real HTTP requests, so the
// end-to-end tests check the actual call between the two services. Like the real
// one, it needs a login token and lets a parent see only their own child.
// (It reads the token without checking its signature: attendance-service already
// checked it, and this fake only needs to know the role and user id.)
//   GET /children/code/WWS-0001 or /children/<MARIAM._id>  -> Mariam (parent p1)
//   GET /children/code/DOWN  -> connection dropped, like a crashed service
//   anything else            -> 404
export const MARIAM = {
  _id: '665f1c2e9b1e8a0012345678',
  code: 'WWS-0001',
  name: 'Mariam',
  age: 4,
  parentId: 'p1',
  classroom: 'Butterflies',
};

function readToken(authorization: string | undefined): { sub?: string; role?: string } | null {
  const token = /^Bearer (.+)$/.exec(authorization ?? '')?.[1];
  try {
    return token ? JSON.parse(Buffer.from(token.split('.')[1], 'base64url').toString()) : null;
  } catch {
    return null;
  }
}

export async function startFakeChildrenService() {
  const received: { url: string; headers: IncomingHttpHeaders }[] = [];
  const server = createServer((req, res) => {
    received.push({ url: req.url ?? '', headers: req.headers });
    const send = (status: number, body: object) => {
      res.writeHead(status, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify(body));
    };
    if (req.url === '/children/code/DOWN') return req.socket.destroy();
    const user = readToken(req.headers.authorization);
    if (!user) return send(401, { statusCode: 401, message: 'Please log in first' });
    if (req.url === '/children/code/WWS-0001' || req.url === `/children/${MARIAM._id}`) {
      if (user.role === 'parent' && user.sub !== MARIAM.parentId) {
        return send(403, { statusCode: 403, message: 'You can only see your own children' });
      }
      return send(200, MARIAM);
    }
    return send(404, { statusCode: 404, message: 'Child not found' });
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address() as AddressInfo;
  return {
    url: `http://127.0.0.1:${port}`,
    received,
    close: () => new Promise<void>((resolve) => server.close(() => resolve())),
  };
}
