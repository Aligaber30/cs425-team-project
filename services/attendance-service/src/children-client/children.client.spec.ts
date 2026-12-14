import type { HttpService } from '@nestjs/axios';
import {
  BadGatewayException,
  BadRequestException,
  ForbiddenException,
  NotFoundException,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { type Observable, of, throwError } from 'rxjs';
import { ChildrenClient } from './children.client.js';

const child = { _id: 'c1', code: 'WWS-0001', name: 'Mariam', classroom: 'Bees', parentId: 'p1' };

// What axios throws when the other service answers with an error status.
const answered = (status: number, data: object = {}) =>
  Object.assign(new Error(`status ${status}`), { isAxiosError: true, response: { status, data } });
// What axios throws when nobody answers (service down or too slow).
const noAnswer = () => Object.assign(new Error('ECONNREFUSED'), { isAxiosError: true });

function clientWith(result: Observable<unknown>) {
  const http = { get: vi.fn().mockReturnValue(result) };
  return { http, client: new ChildrenClient(http as unknown as HttpService) };
}

describe('ChildrenClient', () => {
  it('calls GET /children/code/:code and returns the child', async () => {
    const { http, client } = clientWith(of({ data: child }));
    await expect(client.findByCode('WWS-0001', 'Bearer t')).resolves.toEqual(child);
    expect(http.get).toHaveBeenCalledWith('/children/code/WWS-0001', {
      headers: { Authorization: 'Bearer t' },
    });
  });

  it('sends no Authorization header when the caller had none', async () => {
    const { http, client } = clientWith(of({ data: child }));
    await client.findByCode('WWS-0001');
    expect(http.get).toHaveBeenCalledWith('/children/code/WWS-0001', { headers: {} });
  });

  it('escapes the code so it cannot change the path', async () => {
    const { http, client } = clientWith(of({ data: child }));
    await client.findByCode('../admin?x=1');
    expect(http.get.mock.calls[0][0]).toBe('/children/code/..%2Fadmin%3Fx%3D1');
  });

  it('404 from children-service -> 404 "No child found"', async () => {
    const { client } = clientWith(throwError(() => answered(404)));
    await expect(client.findByCode('NOPE')).rejects.toThrow(
      new NotFoundException('No child found for code "NOPE"'),
    );
  });

  it("401 and 403 pass children-service's message through", async () => {
    let { client } = clientWith(throwError(() => answered(401, { message: 'Please log in first' })));
    await expect(client.findByCode('X')).rejects.toThrow(new UnauthorizedException('Please log in first'));
    ({ client } = clientWith(throwError(() => answered(403, { message: 'You can only see your own children' }))));
    await expect(client.findByCode('X')).rejects.toThrow(
      new ForbiddenException('You can only see your own children'),
    );
  });

  it('findById calls GET /children/:id and maps 404 to "Child not found"', async () => {
    let { http, client } = clientWith(of({ data: child }));
    await expect(client.findById('c1', 'Bearer p')).resolves.toEqual(child);
    expect(http.get).toHaveBeenCalledWith('/children/c1', { headers: { Authorization: 'Bearer p' } });
    ({ client } = clientWith(throwError(() => answered(404))));
    await expect(client.findById('c1')).rejects.toThrow(new NotFoundException('Child not found'));
  });

  it("400 passes children-service's message through", async () => {
    const { client } = clientWith(throwError(() => answered(400, { message: 'Invalid id: abc' })));
    await expect(client.findById('abc')).rejects.toThrow(new BadRequestException('Invalid id: abc'));
  });

  it('a 500 from children-service -> 502', async () => {
    const { client } = clientWith(throwError(() => answered(500)));
    await expect(client.findByCode('X')).rejects.toThrow(BadGatewayException);
  });

  it('no answer at all -> 503 "children-service is not reachable"', async () => {
    const { client } = clientWith(throwError(() => noAnswer()));
    await expect(client.findByCode('X')).rejects.toThrow(
      new ServiceUnavailableException('children-service is not reachable'),
    );
  });
});
