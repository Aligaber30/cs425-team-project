import 'reflect-metadata'; // NestJS loads this itself; a plain unit test must load it for the decorators
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { ListMessagesQuery } from './list-messages.query.js';
import { SendMessageDto } from './send-message.dto.js';

// The same steps the global ValidationPipe takes: turn the plain body into the DTO, then check it.
async function check<T extends object>(cls: new () => T, plain: object) {
  const dto = plainToInstance(cls, plain);
  const errors = await validate(dto, { whitelist: true });
  return { dto, messages: errors.flatMap((e) => Object.values(e.constraints ?? {})) };
}

describe('SendMessageDto', () => {
  it('accepts a normal message and trims it', async () => {
    const { dto, messages } = await check(SendMessageDto, { text: '  Hello, how was Lina today?  ' });
    expect(messages).toEqual([]);
    expect(dto.text).toBe('Hello, how was Lina today?');
  });

  it.each([[{}], [{ text: '' }], [{ text: '    ' }]])('refuses an empty message: %j', async (body) => {
    const { messages } = await check(SendMessageDto, body);
    expect(messages).toContain('Please write a message');
  });

  it('refuses a message that is not text', async () => {
    const { messages } = await check(SendMessageDto, { text: 42 });
    expect(messages.length).toBeGreaterThan(0);
  });

  it('accepts 1000 characters and refuses 1001', async () => {
    expect((await check(SendMessageDto, { text: 'a'.repeat(1000) })).messages).toEqual([]);
    expect((await check(SendMessageDto, { text: 'a'.repeat(1001) })).messages).toEqual([
      'A message can be at most 1000 characters',
    ]);
  });
});

describe('ListMessagesQuery', () => {
  it('is fine with nothing', async () => {
    expect((await check(ListMessagesQuery, {})).messages).toEqual([]);
  });

  it('turns the query text into a date and a number', async () => {
    const { dto, messages } = await check(ListMessagesQuery, { before: '2026-12-18T09:30:00.000Z', limit: '20' });
    expect(messages).toEqual([]);
    expect(dto.before).toBeInstanceOf(Date);
    expect(dto.limit).toBe(20);
  });

  it('refuses a bad date', async () => {
    const { messages } = await check(ListMessagesQuery, { before: 'yesterday' });
    expect(messages[0]).toMatch(/before must be a date/);
  });

  it.each(['0', '101', '2.5', 'ten'])('refuses limit=%s', async (limit) => {
    expect((await check(ListMessagesQuery, { limit })).messages.length).toBeGreaterThan(0);
  });
});
