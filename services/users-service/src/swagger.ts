import { INestApplication } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';

// Interactive API documentation at /docs (try the routes in the browser).
export function setupSwagger(app: INestApplication): void {
  const config = new DocumentBuilder()
    .setTitle('users-service')
    .setDescription('User accounts for WWS Nursery. Passwords are stored only as bcrypt hashes.')
    .setVersion('1.0')
    .addBearerAuth()
    .addApiKey({ type: 'apiKey', name: 'x-internal-key', in: 'header' }, 'internal-key')
    .build();
  SwaggerModule.setup('docs', app, SwaggerModule.createDocument(app, config));
}
