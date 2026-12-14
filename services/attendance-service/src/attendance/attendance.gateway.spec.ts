import { JwtService } from '@nestjs/jwt';
import type { Server, Socket } from 'socket.io';
import { ATTENDANCE_UPDATE, AttendanceGateway, STAFF_ROOM } from './attendance.gateway.js';
import type { ScanResult } from './attendance.service.js';

const SECRET = 'gateway-unit-secret';
const signer = new JwtService({ secret: SECRET });
const tokenFor = (role: string, sub: string) => signer.sign({ sub, role, name: role });

function fakeSocket(handshake: { auth?: object; headers?: object }) {
  return {
    handshake: { auth: handshake.auth ?? {}, headers: handshake.headers ?? {} },
    data: {} as Record<string, unknown>,
    join: vi.fn(),
    emit: vi.fn(),
    disconnect: vi.fn(),
  };
}

describe('AttendanceGateway', () => {
  const gateway = new AttendanceGateway(new JwtService({ secret: SECRET }));

  it('puts teachers and admins in the staff room', async () => {
    for (const role of ['teacher', 'admin']) {
      const socket = fakeSocket({ auth: { token: tokenFor(role, `${role}-1`) } });
      await gateway.handleConnection(socket as unknown as Socket);
      expect(socket.join).toHaveBeenCalledWith(STAFF_ROOM);
      expect(socket.disconnect).not.toHaveBeenCalled();
    }
  });

  it('puts a parent in their own room only', async () => {
    const socket = fakeSocket({ auth: { token: tokenFor('parent', 'p1') } });
    await gateway.handleConnection(socket as unknown as Socket);
    expect(socket.join).toHaveBeenCalledWith('parent:p1');
    expect(socket.data.user).toMatchObject({ sub: 'p1', role: 'parent' });
  });

  it('also accepts "Authorization: Bearer <token>"', async () => {
    const socket = fakeSocket({ headers: { authorization: `Bearer ${tokenFor('teacher', 't1')}` } });
    await gateway.handleConnection(socket as unknown as Socket);
    expect(socket.join).toHaveBeenCalledWith(STAFF_ROOM);
  });

  it.each([
    ['no token', {}],
    ['a token signed with another secret', { auth: { token: new JwtService({ secret: 'x' }).sign({ sub: 'a', role: 'admin' }) } }],
    ['garbage', { auth: { token: 'not-a-jwt' } }],
  ])('closes the connection with %s', async (_name, handshake) => {
    const socket = fakeSocket(handshake);
    await gateway.handleConnection(socket as unknown as Socket);
    expect(socket.emit).toHaveBeenCalledWith('error', { message: 'Please log in first' });
    expect(socket.disconnect).toHaveBeenCalledWith(true);
    expect(socket.join).not.toHaveBeenCalled();
  });

  it("announce sends attendance:update to staff and to that child's parent", () => {
    const emit = vi.fn();
    const to = vi.fn().mockReturnValue({ emit });
    gateway.server = { to } as unknown as Server;
    const result = { action: 'check-in' } as ScanResult;
    gateway.announce(result, 'p1');
    expect(to).toHaveBeenCalledWith([STAFF_ROOM, 'parent:p1']);
    expect(emit).toHaveBeenCalledWith(ATTENDANCE_UPDATE, result);
  });
});
