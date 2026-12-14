import { ConflictException, NotFoundException } from '@nestjs/common';
import { getModelToken } from '@nestjs/mongoose';
import { Test, TestingModule } from '@nestjs/testing';
import { ChildrenService } from './children.service.js';
import { Child } from './schemas/child.schema.js';

// A query object like Mongoose returns: .exec() resolves to the value.
const query = (value: unknown) => ({ exec: vi.fn().mockResolvedValue(value) });
const failingQuery = (error: unknown) => ({
  exec: vi.fn().mockRejectedValue(error),
});
const duplicateKeyError = Object.assign(new Error('E11000 duplicate key'), {
  code: 11000,
});

const child = {
  _id: '665f1c2e9b1e8a0012345678',
  code: 'WWS-0001',
  name: 'Mariam',
  age: 4,
  parentId: 'p1',
  classroom: 'Butterflies',
  photoUrl: '',
};

describe('ChildrenService', () => {
  let service: ChildrenService;
  let model: {
    create: ReturnType<typeof vi.fn>;
    find: ReturnType<typeof vi.fn>;
    findById: ReturnType<typeof vi.fn>;
    findOne: ReturnType<typeof vi.fn>;
    findByIdAndUpdate: ReturnType<typeof vi.fn>;
    findByIdAndDelete: ReturnType<typeof vi.fn>;
  };

  beforeEach(async () => {
    model = {
      create: vi.fn(),
      find: vi.fn(),
      findById: vi.fn(),
      findOne: vi.fn(),
      findByIdAndUpdate: vi.fn(),
      findByIdAndDelete: vi.fn(),
    };
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ChildrenService,
        { provide: getModelToken(Child.name), useValue: model },
      ],
    }).compile();

    service = module.get<ChildrenService>(ChildrenService);
  });

  describe('create', () => {
    it('returns the created child', async () => {
      model.create.mockResolvedValue(child);
      await expect(service.create(child)).resolves.toEqual(child);
    });

    it('turns a duplicate code into 409 Conflict', async () => {
      model.create.mockRejectedValue(duplicateKeyError);
      await expect(service.create(child)).rejects.toThrow(
        new ConflictException('A child with code WWS-0001 already exists'),
      );
    });

    it('passes other errors through unchanged', async () => {
      const other = new Error('network down');
      model.create.mockRejectedValue(other);
      await expect(service.create(child)).rejects.toBe(other);
    });
  });

  describe('lists return plain arrays', () => {
    it('findAll', async () => {
      model.find.mockReturnValue(query([child]));
      await expect(service.findAll()).resolves.toEqual([child]);
      expect(model.find).toHaveBeenCalledWith();
    });

    it('findByClassroom filters by classroom', async () => {
      model.find.mockReturnValue(query([child]));
      await expect(service.findByClassroom('Butterflies')).resolves.toEqual([
        child,
      ]);
      expect(model.find).toHaveBeenCalledWith({ classroom: 'Butterflies' });
    });

    it('findByParent filters by parentId', async () => {
      model.find.mockReturnValue(query([]));
      await expect(service.findByParent('p1')).resolves.toEqual([]);
      expect(model.find).toHaveBeenCalledWith({ parentId: 'p1' });
    });
  });

  describe('findOne', () => {
    it('returns the child', async () => {
      model.findById.mockReturnValue(query(child));
      await expect(service.findOne(child._id)).resolves.toEqual(child);
    });

    it('throws 404 when missing', async () => {
      model.findById.mockReturnValue(query(null));
      await expect(service.findOne(child._id)).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('findByCode', () => {
    it('looks the child up by code', async () => {
      model.findOne.mockReturnValue(query(child));
      await expect(service.findByCode('WWS-0001')).resolves.toEqual(child);
      expect(model.findOne).toHaveBeenCalledWith({ code: 'WWS-0001' });
    });

    it('throws 404 when no child has that code', async () => {
      model.findOne.mockReturnValue(query(null));
      await expect(service.findByCode('NOPE')).rejects.toThrow(
        new NotFoundException('No child with code NOPE'),
      );
    });
  });

  describe('update', () => {
    it('returns the updated child and runs schema validators', async () => {
      const updated = { ...child, classroom: 'Bees' };
      model.findByIdAndUpdate.mockReturnValue(query(updated));
      await expect(
        service.update(child._id, { classroom: 'Bees' }),
      ).resolves.toEqual(updated);
      expect(model.findByIdAndUpdate).toHaveBeenCalledWith(
        child._id,
        { classroom: 'Bees' },
        { returnDocument: 'after', runValidators: true },
      );
    });

    it('throws 404 when missing', async () => {
      model.findByIdAndUpdate.mockReturnValue(query(null));
      await expect(service.update(child._id, { age: 5 })).rejects.toThrow(
        NotFoundException,
      );
    });

    it('turns a duplicate code into 409 Conflict', async () => {
      model.findByIdAndUpdate.mockReturnValue(failingQuery(duplicateKeyError));
      await expect(
        service.update(child._id, { code: 'TAKEN' }),
      ).rejects.toThrow(ConflictException);
    });
  });

  describe('remove', () => {
    it('returns the deleted child', async () => {
      model.findByIdAndDelete.mockReturnValue(query(child));
      await expect(service.remove(child._id)).resolves.toEqual(child);
      expect(model.findByIdAndDelete).toHaveBeenCalledWith(child._id);
    });

    it('throws 404 when missing', async () => {
      model.findByIdAndDelete.mockReturnValue(query(null));
      await expect(service.remove(child._id)).rejects.toThrow(
        NotFoundException,
      );
    });
  });
});
