import { createServer, type IncomingHttpHeaders } from 'node:http';
import type { AddressInfo } from 'node:net';

// A tiny stand-in for children-service that answers real HTTP requests, so the
// end-to-end tests check the actual call between the two services.
//   GET /children/code/WWS-0001  -> the child (only with "Authorization: Bearer good-token")
//   GET /children/code/FORBIDDEN -> 403, like a parent asking for someone else's child
//   GET /children/code/DOWN      -> connection dropped, like a crashed service
//   anything else                -> 404
export const GOOD_TOKEN = 'Bearer good-token';
export const MARIAM = {
  _id: '665f1c2e9b1e8a0012345678',
  code: 'WWS-0001',
  name: 'Mariam',
  age: 4,
  parentId: 'p1',
  classroom: 'Butterflies',
};

export async function startFakeChildrenService() {
  const received: { url: string; headers: IncomingHttpHeaders }[] = [];
  const server = createServer((req, res) => {
    received.push({ url: req.url ?? '', headers: req.headers });
    const send = (status: number, body: object) => {
      res.writeHead(status, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify(body));
    };
    if (req.url === '/children/code/DOWN') return req.socket.destroy();
    if (req.headers.authorization !== GOOD_TOKEN) {
      return send(401, { statusCode: 401, message: 'Please log in first' });
    }
    if (req.url === '/children/code/WWS-0001') return send(200, MARIAM);
    if (req.url === '/children/code/FORBIDDEN') {
      return send(403, { statusCode: 403, message: 'You can only see your own children' });
    }
    return send(404, { statusCode: 404, message: 'No child with that code' });
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address() as AddressInfo;
  return {
    url: `http://127.0.0.1:${port}`,
    received,
    close: () => new Promise<void>((resolve) => server.close(() => resolve())),
  };
}
