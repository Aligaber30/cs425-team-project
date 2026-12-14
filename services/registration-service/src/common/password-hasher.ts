import { ConfigService } from '@nestjs/config';
import type { Provider } from '@nestjs/common';
import * as bcrypt from 'bcryptjs';

// A custom provider: services ask for "the password hasher" by a token instead of importing bcrypt,
// so the cost can come from the environment (BCRYPT_ROUNDS) and tests can swap in a fast one.
export const PASSWORD_HASHER = Symbol('PASSWORD_HASHER');

export interface PasswordHasher {
  hash(password: string): Promise<string>;
  compare(password: string, hash: string): Promise<boolean>;
}

export const passwordHasherProvider: Provider<PasswordHasher> = {
  provide: PASSWORD_HASHER,
  inject: [ConfigService],
  useFactory: (config: ConfigService): PasswordHasher => {
    const rounds = Number(config.get('BCRYPT_ROUNDS') ?? 10);
    return {
      hash: (password) => bcrypt.hash(password, rounds),
      compare: (password, hash) => bcrypt.compare(password, hash),
    };
  },
};
