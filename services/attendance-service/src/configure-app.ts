import { INestApplication, ValidationPipe } from '@nestjs/common';

// Settings shared by main.ts and the end-to-end tests, so the tests run the app
// exactly as it runs for real.
export function configureApp(app: INestApplication): void {
  // Rejects bodies that break the DTO rules (400) and removes fields the DTOs do
  // not declare. transform turns "2026-12-14" into a Date where the DTO says so.
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
  // The frontend (http://localhost:3000) calls this service from the browser.
  app.enableCors();
}
