import { Test, TestingModule } from '@nestjs/testing';
import { ChildrenController } from './children.controller.js';
import { ChildrenService } from './children.service.js';

const child = {
  _id: '665f1c2e9b1e8a0012345678',
  code: 'WWS-0001',
  name: 'Mariam',
  age: 4,
  parentId: 'p1',
  classroom: 'Butterflies',
};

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

  beforeEach(async () => {
    vi.clearAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      controllers: [ChildrenController],
      providers: [{ provide: ChildrenService, useValue: service }],
    }).compile();

    controller = module.get<ChildrenController>(ChildrenController);
  });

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
    await expect(controller.findOne(child._id)).resolves.toEqual(child);
    expect(service.findOne).toHaveBeenCalledWith(child._id);
  });

  it('GET /children/code/:code looks up by QR code', async () => {
    service.findByCode.mockResolvedValue(child);
    await expect(controller.findByCode('WWS-0001')).resolves.toEqual(child);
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
    await expect(controller.findByParent('p1')).resolves.toEqual([]);
    expect(service.findByParent).toHaveBeenCalledWith('p1');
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
