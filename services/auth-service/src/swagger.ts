import { INestApplication } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';

// Interactive API documentation at /docs (try the routes in the browser).
export function setupSwagger(app: INestApplication): void {
  const config = new DocumentBuilder()
    .setTitle('auth-service')
    .setDescription('Login and the JWT for WWS Nursery. The shared Authentication Service of the team.')
    .setVersion('1.0')
    .addBearerAuth()
    .build();
  SwaggerModule.setup('docs', app, SwaggerModule.createDocument(app, config));
}
