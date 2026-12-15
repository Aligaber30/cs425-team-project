import { Controller, Get } from '@nestjs/common';
import { HealthService } from './health.service.js';

// Called by the hosting platform (no login needed):
//   200 { status: "ok" } when MongoDB answers,
//   503 { statusCode: 503, message } when it does not.
@Controller('health')
export class HealthController {
  constructor(private readonly health: HealthService) {}

  @Get()
  check() {
    return this.health.check();
  }
}
