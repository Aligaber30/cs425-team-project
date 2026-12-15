import {
  BadGatewayException,
  BadRequestException,
  ForbiddenException,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { DEFAULT_USERS_TIMEOUT_MS, UsersClient, usersTimeoutMs } from './users.client.js';

const config = (values: Record<string, string>) =>
  ({ get: (key: string) => values[key] }) as unknown as ConfigService;

const answer = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

describe('UsersClient', () => {
  const fetchMock = vi.fn();
  let client: UsersClient;

  beforeEach(() => {
    fetchMock.mockReset();
    vi.stubGlobal('fetch', fetchMock);
    client = new UsersClient(config({ USERS_SERVICE_URL: 'http://users:4002/' }));
  });

  afterEach(() => vi.unstubAllGlobals());

  it('is switched off when USERS_SERVICE_URL is not set, and then calls nothing', async () => {
    const off = new UsersClient(config({}));
    expect(off.isEnabled()).toBe(false);
    await expect(off.assertParent('p1', 'Bearer t')).resolves.toBeUndefined();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('accepts a parent account and passes the login token on', async () => {
    fetchMock.mockResolvedValue(answer(200, { id: 'p1', role: 'parent', name: 'Mona' }));
    await expect(client.assertParent('p1', 'Bearer admin-token')).resolves.toBeUndefined();
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe('http://users:4002/users/p1');
    expect(init.headers).toEqual({ Authorization: 'Bearer admin-token' });
  });

  it('refuses a teacher or admin account with 400', async () => {
    fetchMock.mockResolvedValue(answer(200, { id: 't1', role: 'teacher' }));
    await expect(client.assertParent('t1', 'Bearer x')).rejects.toThrow(
      new BadRequestException('parentId t1 is a teacher account, not a parent'),
    );
  });

  it('answers 400 when the account does not exist or the id is not an account id', async () => {
    fetchMock.mockResolvedValueOnce(answer(404, { message: 'User not found' }));
    await expect(client.assertParent('665f00000000000000000009')).rejects.toThrow(
      new BadRequestException('No parent account with id 665f00000000000000000009'),
    );
    fetchMock.mockResolvedValueOnce(answer(400, { message: 'Invalid id' }));
    await expect(client.assertParent('abc')).rejects.toThrow(BadRequestException);
  });

  it('passes 401 and 403 on', async () => {
    fetchMock.mockResolvedValueOnce(answer(401, { message: 'Token expired' }));
    await expect(client.assertParent('p1')).rejects.toThrow(new UnauthorizedException('Token expired'));
    fetchMock.mockResolvedValueOnce(answer(403, {}));
    await expect(client.assertParent('p1')).rejects.toThrow(ForbiddenException);
  });

  it('answers 502 for any other error from users-service', async () => {
    fetchMock.mockResolvedValue(answer(500, {}));
    await expect(client.assertParent('p1')).rejects.toThrow(BadGatewayException);
  });

  it('answers 503 when users-service does not answer', async () => {
    fetchMock.mockRejectedValue(new TypeError('fetch failed'));
    await expect(client.assertParent('p1')).rejects.toThrow(ServiceUnavailableException);
  });

  it('reads the timeout from USERS_SERVICE_TIMEOUT_MS, with a safe default', () => {
    expect(usersTimeoutMs('60000')).toBe(60000);
    for (const bad of [undefined, '', 'abc', '0', '-5', '2.5']) {
      expect(usersTimeoutMs(bad)).toBe(DEFAULT_USERS_TIMEOUT_MS);
    }
  });
});
