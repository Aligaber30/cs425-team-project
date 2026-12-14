import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { CreateChildDto } from './create-child.dto.js';
import { UpdateChildDto } from './update-child.dto.js';

const validChild = {
  code: 'WWS-0001',
  name: 'Mariam',
  age: 4,
  parentId: '665f1c2e9b1e8a0012345678',
  classroom: 'Butterflies',
};

async function errorsFor(dto: object, body: object) {
  const instance = plainToInstance(dto as never, body) as object;
  const errors = await validate(instance, { whitelist: true });
  return errors.map((e) => e.property);
}

describe('CreateChildDto', () => {
  it('accepts a valid child without photoUrl', async () => {
    expect(await errorsFor(CreateChildDto, validChild)).toEqual([]);
  });

  it('requires code, name, parentId and classroom', async () => {
    const errors = await errorsFor(CreateChildDto, { age: 3 });
    expect(errors).toEqual(
      expect.arrayContaining(['code', 'name', 'parentId', 'classroom']),
    );
  });

  it('rejects an empty name', async () => {
    expect(await errorsFor(CreateChildDto, { ...validChild, name: '' })).toEqual([
      'name',
    ]);
  });

  it.each([0, 7, 3.5])('rejects age %s', async (age) => {
    expect(await errorsFor(CreateChildDto, { ...validChild, age })).toEqual([
      'age',
    ]);
  });

  it('accepts age sent as text from a form', async () => {
    expect(await errorsFor(CreateChildDto, { ...validChild, age: '6' })).toEqual(
      [],
    );
  });
});

describe('UpdateChildDto', () => {
  it('accepts a partial update', async () => {
    expect(await errorsFor(UpdateChildDto, { classroom: 'Bees' })).toEqual([]);
  });

  it('still checks the rules of fields that are sent', async () => {
    expect(await errorsFor(UpdateChildDto, { age: 9 })).toEqual(['age']);
  });
});
