import { INestApplication } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';

// Interactive API documentation at /docs. Click "Authorize" and paste a login token to try the protected routes.
export function setupSwagger(app: INestApplication): void {
  const config = new DocumentBuilder()
    .setTitle('reports-service')
    .setDescription(
      "WWS Nursery daily reports (a teacher's note on each child's day) and the nursery's public announcements.",
    )
    .setVersion('1.0')
    .addBearerAuth()
    .build();
  SwaggerModule.setup('docs', app, SwaggerModule.createDocument(app, config));
}
