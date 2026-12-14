import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { GatewayModule } from './gateway/gateway.module';

@Module({
  imports: [
    // .env is optional here: every address has a local default (see gateway/routes.ts).
    ConfigModule.forRoot({ isGlobal: true }),
    GatewayModule,
  ],
})
export class AppModule {}
