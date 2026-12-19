import { INestApplication } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';

// Interactive API documentation at /docs (try the routes in the browser).
export function setupSwagger(app: INestApplication): void {
  const config = new DocumentBuilder()
    .setTitle('notifications-service')
    .setDescription(
      'The admin notification centre of WWS Nursery: saved notifications, unread counts and a live Server-Sent Events (SSE) stream.',
    )
    .setVersion('1.0')
    .addBearerAuth()
    .build();
  SwaggerModule.setup('docs', app, SwaggerModule.createDocument(app, config));
}
