import { INestApplication } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { JwtModule } from '@nestjs/jwt';
import { getModelToken } from '@nestjs/mongoose';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { ChildrenClient } from '../src/children-client/children-client.service';
import { passwordHasherProvider } from '../src/common/password-hasher';
import { User } from '../src/users/schemas/user.schema';
import { PublicUsersController } from '../src/users/public.controller';
import { UsersService } from '../src/users/users.service';
import { InMemoryModel } from './in-memory-model';
import { setupApp } from './setup';

describe('GET /users/public/teachers (no login, names only)', () => {
  let app: INestApplication;

  beforeAll(async () => {
    const model = new InMemoryModel(['email'], { classroom: '' });
    await model.create({ name: 'Sara Ali', email: 'sara@example.com', passwordHash: 'x', role: 'teacher', classroom: 'Bees' });
    await model.create({ name: 'Amal Noor', email: 'amal@example.com', passwordHash: 'x', role: 'teacher', classroom: 'Ladybugs' });
    await model.create({ name: 'Mona Adel', email: 'mona@example.com', passwordHash: 'x', role: 'parent' });
    await model.create({ name: 'Admin', email: 'admin@example.com', passwordHash: 'x', role: 'admin' });
    const moduleRef = await Test.createTestingModule({
      imports: [
        ConfigModule.forRoot({ isGlobal: true, ignoreEnvFile: true }),
        JwtModule.register({ global: true, secret: 'test-secret' }),
      ],
      controllers: [PublicUsersController],
      providers: [UsersService, passwordHasherProvider, ChildrenClient, { provide: getModelToken(User.name), useValue: model }],
    }).compile();
    app = moduleRef.createNestApplication();
    setupApp(app);
    await app.init();
  });

  afterAll(() => app.close());

  it('needs no login and lists only teachers, sorted by name', async () => {
    const res = await request(app.getHttpServer()).get('/users/public/teachers').expect(200);
    expect(res.body).toEqual([
      { name: 'Amal Noor', classroom: 'Ladybugs' },
      { name: 'Sara Ali', classroom: 'Bees' },
    ]);
  });

  it('never exposes emails, ids, roles or password hashes', async () => {
    const res = await request(app.getHttpServer()).get('/users/public/teachers').expect(200);
    for (const person of res.body) expect(Object.keys(person).sort()).toEqual(['classroom', 'name']);
    expect(JSON.stringify(res.body)).not.toMatch(/example\.com|passwordHash|admin|Mona/i);
  });

  it('can be cached for a short time', async () => {
    const res = await request(app.getHttpServer()).get('/users/public/teachers');
    expect(res.headers['cache-control']).toBe('public, max-age=30');
  });
});
