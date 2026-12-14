import { BadRequestException } from '@nestjs/common';
import { ParseObjectIdPipe } from './parse-object-id.pipe.js';

describe('ParseObjectIdPipe', () => {
  const pipe = new ParseObjectIdPipe();

  it('returns a valid 24-character id unchanged', () => {
    expect(pipe.transform('665f1c2e9b1e8a0012345678')).toBe(
      '665f1c2e9b1e8a0012345678',
    );
  });

  it('accepts upper-case hex', () => {
    expect(pipe.transform('665F1C2E9B1E8A0012345678')).toBe(
      '665F1C2E9B1E8A0012345678',
    );
  });

  it.each([
    ['abc'],
    [''],
    ['665f1c2e9b1e8a001234567'], // 23 characters
    ['665f1c2e9b1e8a00123456789'], // 25 characters
    ['665f1c2e9b1e8a001234567z'], // not hex
    ['abcdefghijkl'], // 12 characters: mongoose.isValidObjectId would accept this
  ])('rejects %j with 400', (value) => {
    expect(() => pipe.transform(value)).toThrow(BadRequestException);
  });

  it('says which id was invalid', () => {
    expect(() => pipe.transform('abc')).toThrow('Invalid id: abc');
  });
});
