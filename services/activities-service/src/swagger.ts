import { INestApplication } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';

// Interactive API documentation at /docs (try the routes in the browser).
export function setupSwagger(app: INestApplication): void {
  const config = new DocumentBuilder()
    .setTitle('activities-service')
    .setDescription('What each class of WWS Nursery is doing now. Feeds the live classroom board (HTTP long polling).')
    .setVersion('1.0')
    .addBearerAuth()
    .build();
  SwaggerModule.setup('docs', app, SwaggerModule.createDocument(app, config));
}
