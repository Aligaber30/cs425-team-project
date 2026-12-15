import { BadRequestException } from '@nestjs/common';
import { NapStatusPipe } from './nap-status.pipe.js';

const query = { type: 'query' as const, data: 'status' };

describe('NapStatusPipe', () => {
  const pipe = new NapStatusPipe();

  it.each(['sleeping', 'finished'])('accepts %s', (status) => {
    expect(pipe.transform(status, query)).toBe(status);
  });

  it('no value means both kinds', () => {
    expect(pipe.transform(undefined, query)).toBeUndefined();
    expect(pipe.transform('', query)).toBeUndefined();
  });

  it('rejects anything else', () => {
    expect(() => pipe.transform('awake', query)).toThrow(new BadRequestException('status must be sleeping or finished, got "awake"'));
  });
});
