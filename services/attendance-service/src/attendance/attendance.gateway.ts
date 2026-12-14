import { Logger } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import {
  OnGatewayConnection,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import type { Server, Socket } from 'socket.io';
import type { AuthUser } from '../common/auth/jwt-auth.guard.js';
import type { ScanResult } from './attendance.service.js';

export const ATTENDANCE_UPDATE = 'attendance:update';
export const STAFF_ROOM = 'staff';
export const parentRoom = (parentId: string) => `parent:${parentId}`;

// Live attendance feed (Task 5). The frontend connects with socket.io and its login
// token:
//   io('http://localhost:4004', { auth: { token } })
// and listens for "attendance:update". After every check-in or check-out:
//   - admins and teachers get it (e.g. the live list on teacher/scan)
//   - the child's parent gets it (parent/attendance), and no other parent does
// A connection without a valid token is closed straight away.
// The allowed websites come from FRONTEND_ORIGIN (see configure-app.ts).
@WebSocketGateway()
export class AttendanceGateway implements OnGatewayConnection {
  @WebSocketServer() server: Server;
  private readonly logger = new Logger('AttendanceGateway');

  constructor(private readonly jwt: JwtService) {}

  async handleConnection(client: Socket): Promise<void> {
    const user = await this.verify(client);
    if (!user) {
      client.emit('error', { message: 'Please log in first' });
      client.disconnect(true);
      return;
    }
    client.data.user = user;
    await client.join(user.role === 'parent' ? parentRoom(user.sub) : STAFF_ROOM);
  }

  // Sends one check-in or check-out to staff and to that child's parent.
  announce(result: ScanResult, parentId: string): void {
    if (!this.server) return; // no socket server (e.g. some unit tests)
    this.server.to([STAFF_ROOM, parentRoom(parentId)]).emit(ATTENDANCE_UPDATE, result);
  }

  // The token may come as { auth: { token } } (browsers) or an Authorization header.
  private async verify(client: Socket): Promise<AuthUser | undefined> {
    const fromAuth = (client.handshake.auth as { token?: unknown } | undefined)?.token;
    const header = client.handshake.headers.authorization;
    const raw = typeof fromAuth === 'string' ? fromAuth : header;
    const token = raw?.replace(/^Bearer\s+/i, '');
    if (!token) return undefined;
    try {
      return await this.jwt.verifyAsync<AuthUser>(token);
    } catch {
      this.logger.warn('Live feed connection refused: invalid or expired token');
      return undefined;
    }
  }
}
