import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { UsersService } from './users/users.service';

// Creates the first admin account (nobody can sign up as admin).
//   npm run seed:admin
// Reads ADMIN_EMAIL, ADMIN_PASSWORD and ADMIN_NAME from .env.
async function run() {
  const app = await NestFactory.createApplicationContext(AppModule, { logger: ['error'] });
  const users = app.get(UsersService);
  const email = process.env.ADMIN_EMAIL;
  const password = process.env.ADMIN_PASSWORD;
  if (!email || !password) {
    console.error('Set ADMIN_EMAIL and ADMIN_PASSWORD in .env first.');
    process.exitCode = 1;
  } else if (await users.exists(email)) {
    console.log(`Admin ${email} already exists. Nothing to do.`);
  } else {
    await users.create({ name: process.env.ADMIN_NAME ?? 'Admin', email, password, role: 'admin' });
    console.log(`Admin ${email} created.`);
  }
  await app.close();
}
void run();
