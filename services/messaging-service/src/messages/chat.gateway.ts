import { Logger } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { type OnGatewayConnection, WebSocketGateway, WebSocketServer } from '@nestjs/websockets';
import type { Server, Socket } from 'socket.io';
import type { ChildRef } from '../clients/children.client.js';
import type { AuthUser } from '../common/auth/jwt-auth.guard.js';
import { ConversationAccess } from './conversation-access.js';
import type { Message } from './schemas/message.schema.js';

// The socket lives under /messages so the API Gateway forwards it here (attendance-service owns /socket.io).
export const CHAT_PATH = '/messages/socket.io';
export const MESSAGE_NEW = 'message:new';
export const CONVERSATION_READ = 'conversation:read';

export const ADMIN_ROOM = 'admins';
export const parentRoom = (parentId: string) => `parent:${parentId}`;
export const classRoom = (classroom: string) => `class:${classroom}`;

export interface NewMessageEvent {
  childId: string;
  childName: string;
  classroom: string;
  message: Message;
}

export interface ReadEvent {
  childId: string;
  /** Which side has just read the conversation. */
  by: 'parent' | 'teacher';
}

// Delivers chat messages to open pages the moment they are saved (Socket.IO over WebSocket).
// The frontend connects with its login token:
//   io(gatewayUrl, { path: '/messages/socket.io', auth: { token } })
// Each connection joins exactly one room, decided by the server from the token:
//   parent  -> "parent:<their id>"     (their own children's conversations)
//   teacher -> "class:<their class>"   (the class comes from users-service)
//   admin   -> "admins"
// A message is sent to the child's parent, the child's class and the admins, and to nobody else.
// The browser never chooses a room, so it cannot listen to another family's conversation.
@WebSocketGateway({ path: CHAT_PATH })
export class ChatGateway implements OnGatewayConnection {
  @WebSocketServer() server: Server;
  private readonly logger = new Logger('ChatGateway');

  constructor(
    private readonly jwt: JwtService,
    private readonly access: ConversationAccess,
  ) {}

  async handleConnection(client: Socket): Promise<void> {
    const token = readToken(client);
    let user: AuthUser | undefined;
    try {
      user = token ? await this.jwt.verifyAsync<AuthUser>(token) : undefined;
    } catch {
      user = undefined;
    }
    if (!user) return refuse(client, 'Please log in first');
    try {
      const room = await this.roomFor(user, `Bearer ${token}`);
      client.data.user = user;
      await client.join(room);
    } catch (err) {
      // For example a teacher with no class, or users-service not answering.
      this.logger.warn(`chat connection refused for ${user.role} ${user.sub}: ${(err as Error).message}`);
      refuse(client, (err as Error).message);
    }
  }

  /** A message was saved: push it to everyone allowed to see it. */
  announceMessage(child: ChildRef, message: Message): void {
    const event: NewMessageEvent = { childId: String(child._id), childName: child.name, classroom: child.classroom, message };
    this.server?.to(this.roomsOf(child)).emit(MESSAGE_NEW, event);
  }

  /** A side read the conversation, so the other side can show "seen" and other tabs can clear the badge. */
  announceRead(child: ChildRef, by: ReadEvent['by']): void {
    const event: ReadEvent = { childId: String(child._id), by };
    this.server?.to(this.roomsOf(child)).emit(CONVERSATION_READ, event);
  }

  private roomsOf(child: ChildRef): string[] {
    return [parentRoom(child.parentId), classRoom(child.classroom), ADMIN_ROOM];
  }

  private async roomFor(user: AuthUser, authorization: string): Promise<string> {
    if (user.role === 'parent') return parentRoom(user.sub);
    if (user.role === 'teacher') return classRoom(await this.access.teacherClassroom(user, authorization));
    return ADMIN_ROOM;
  }
}

// The token may come as { auth: { token } } (browsers) or as an Authorization header (other clients).
function readToken(client: Socket): string | undefined {
  const fromAuth = (client.handshake.auth as { token?: unknown } | undefined)?.token;
  const raw = typeof fromAuth === 'string' ? fromAuth : client.handshake.headers.authorization;
  return raw?.replace(/^Bearer\s+/i, '') || undefined;
}

function refuse(client: Socket, message: string): void {
  client.emit('chat:error', { message });
  client.disconnect(true);
}
