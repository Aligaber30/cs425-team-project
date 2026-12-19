import { INestApplication } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';

// Interactive API documentation at /docs. Click "Authorize" and paste a login token to try the protected routes.
export function setupSwagger(app: INestApplication): void {
  const config = new DocumentBuilder()
    .setTitle('messaging-service')
    .setDescription(
      'Parent and teacher messages of WWS Nursery: one conversation per child, between the parent and the teachers of that child\'s class.',
    )
    .setVersion('1.0')
    .addBearerAuth()
    .build();
  SwaggerModule.setup('docs', app, SwaggerModule.createDocument(app, config));
}
