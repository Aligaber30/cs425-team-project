import { INestApplication } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';

// Interactive API documentation at /docs (try the routes in the browser).
export function setupSwagger(app: INestApplication): void {
  const config = new DocumentBuilder()
    .setTitle('learning-service')
    .setDescription('Lesson plans and the grades of the children of WWS Nursery.')
    .setVersion('1.0')
    .addBearerAuth()
    .build();
  SwaggerModule.setup('docs', app, SwaggerModule.createDocument(app, config));
}
