import { ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { Test, TestingModule } from '@nestjs/testing';
import type { AuthUser } from '../common/auth/jwt-auth.guard.js';
import { JwtAuthGuard } from '../common/auth/jwt-auth.guard.js';
import { ROLES_KEY } from '../common/auth/roles.decorator.js';
import { RolesGuard } from '../common/auth/roles.guard.js';
import { ChildrenController } from './children.controller.js';
import { ChildrenService } from './children.service.js';
import { UsersClient } from '../users-client/users.client.js';

const child = {
  _id: '665f1c2e9b1e8a0012345678',
  code: 'WWS-0001',
  name: 'Mariam',
  age: 4,
  parentId: 'p1',
  classroom: 'Butterflies',
};

const teacher: AuthUser = { sub: 't1', role: 'teacher', name: 'Teacher' };
const ownParent: AuthUser = { sub: 'p1', role: 'parent', name: 'Parent 1' };
const otherParent: AuthUser = { sub: 'p2', role: 'parent', name: 'Parent 2' };

describe('ChildrenController', () => {
  let controller: ChildrenController;
  const service = {
    create: vi.fn(),
    findAll: vi.fn(),
    findOne: vi.fn(),
    findByCode: vi.fn(),
    findByClassroom: vi.fn(),
    findByParent: vi.fn(),
    update: vi.fn(),
    remove: vi.fn(),
  };
  const usersClient = { assertParent: vi.fn() };

  beforeEach(async () => {
    vi.clearAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      controllers: [ChildrenController],
      providers: [
        { provide: ChildrenService, useValue: service },
        { provide: UsersClient, useValue: usersClient },
        { provide: JwtService, useValue: new JwtService({ secret: 'unit' }) },
      ],
    }).compile();

    controller = module.get<ChildrenController>(ChildrenController);
  });

  describe('routes still call the service as before', () => {
    it('POST /children creates a child', async () => {
      service.create.mockResolvedValue(child);
      await expect(controller.create(child)).resolves.toEqual(child);
      expect(service.create).toHaveBeenCalledWith(child);
    });

    it('GET /children returns a plain array', async () => {
      service.findAll.mockResolvedValue([child]);
      const result = await controller.findAll();
      expect(Array.isArray(result)).toBe(true);
      expect(result).toEqual([child]);
    });

    it('GET /children/:id returns one child', async () => {
      service.findOne.mockResolvedValue(child);
      await expect(controller.findOne(child._id, teacher)).resolves.toEqual(child);
      expect(service.findOne).toHaveBeenCalledWith(child._id);
    });

    it('GET /children/code/:code looks up by QR code', async () => {
      service.findByCode.mockResolvedValue(child);
      await expect(controller.findByCode('WWS-0001', teacher)).resolves.toEqual(
        child,
      );
      expect(service.findByCode).toHaveBeenCalledWith('WWS-0001');
    });

    it('GET /children/classroom/:classroom returns a plain array', async () => {
      service.findByClassroom.mockResolvedValue([child]);
      await expect(controller.findByClassroom('Butterflies')).resolves.toEqual([
        child,
      ]);
      expect(service.findByClassroom).toHaveBeenCalledWith('Butterflies');
    });

    it('GET /children/parent/:parentId returns a plain array', async () => {
      service.findByParent.mockResolvedValue([]);
      await expect(controller.findByParent('p1', teacher)).resolves.toEqual([]);
      expect(service.findByParent).toHaveBeenCalledWith('p1');
    });

    it('POST /children asks users-service that parentId is a parent, with the caller\'s token', async () => {
      service.create.mockResolvedValue(child);
      await controller.create(child, 'Bearer admin');
      expect(usersClient.assertParent).toHaveBeenCalledWith('p1', 'Bearer admin');
    });

    it('POST /children saves nothing when the parent check fails', async () => {
      usersClient.assertParent.mockRejectedValueOnce(new Error('not a parent'));
      await expect(controller.create(child, 'Bearer admin')).rejects.toThrow('not a parent');
      expect(service.create).not.toHaveBeenCalled();
    });

    it('PATCH /children/:id checks the parent only when parentId changes', async () => {
      service.update.mockResolvedValue(child);
      await controller.update(child._id, { age: 5 }, 'Bearer admin');
      expect(usersClient.assertParent).not.toHaveBeenCalled();
      await controller.update(child._id, { parentId: 'p2' }, 'Bearer admin');
      expect(usersClient.assertParent).toHaveBeenCalledWith('p2', 'Bearer admin');
    });

    it('PATCH /children/:id updates a child', async () => {
      const updated = { ...child, age: 5 };
      service.update.mockResolvedValue(updated);
      await expect(controller.update(child._id, { age: 5 })).resolves.toEqual(
        updated,
      );
      expect(service.update).toHaveBeenCalledWith(child._id, { age: 5 });
    });

    it('DELETE /children/:id returns the deleted child', async () => {
      service.remove.mockResolvedValue(child);
      await expect(controller.remove(child._id)).resolves.toEqual(child);
      expect(service.remove).toHaveBeenCalledWith(child._id);
    });
  });

  describe('parent ownership', () => {
    it('a parent gets their own child by id and by code', async () => {
      service.findOne.mockResolvedValue(child);
      service.findByCode.mockResolvedValue(child);
      await expect(controller.findOne(child._id, ownParent)).resolves.toEqual(child);
      await expect(controller.findByCode('WWS-0001', ownParent)).resolves.toEqual(
        child,
      );
    });

    it("a parent gets 403 for another parent's child by id and by code", async () => {
      service.findOne.mockResolvedValue(child);
      service.findByCode.mockResolvedValue(child);
      await expect(controller.findOne(child._id, otherParent)).rejects.toThrow(
        ForbiddenException,
      );
      await expect(controller.findByCode('WWS-0001', otherParent)).rejects.toThrow(
        ForbiddenException,
      );
    });

    it("a parent gets 403 for another parent's list, before the database is asked", () => {
      expect(() => controller.findByParent('p1', otherParent)).toThrow(
        ForbiddenException,
      );
      expect(service.findByParent).not.toHaveBeenCalled();
    });
  });

  describe('guards and @Roles on each route', () => {
    const reflector = new Reflector();
    const rolesOf = (method: keyof ChildrenController) =>
      reflector.get<string[]>(ROLES_KEY, ChildrenController.prototype[method]);

    it('the whole controller uses JwtAuthGuard then RolesGuard', () => {
      const guards = Reflect.getMetadata('__guards__', ChildrenController) as unknown[];
      expect(guards).toEqual([JwtAuthGuard, RolesGuard]);
    });

    it.each([
      ['create', ['admin']],
      ['update', ['admin']],
      ['remove', ['admin']],
      ['findAll', ['admin', 'teacher']],
      ['findByClassroom', ['admin', 'teacher']],
      ['findOne', ['admin', 'teacher', 'parent']],
      ['findByCode', ['admin', 'teacher', 'parent']],
      ['findByParent', ['admin', 'teacher', 'parent']],
    ] as const)('%s allows %j', (method, roles) => {
      expect(rolesOf(method)).toEqual(roles);
    });
  });
});
