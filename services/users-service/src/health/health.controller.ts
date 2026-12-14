import { Controller, Get, Inject } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { SkipThrottle } from '@nestjs/throttler';
import { HealthService } from './health.service';

// Used by the hosting platform (and by us) to check that the service and its database are alive.
@ApiTags('health')
@Controller('health')
@SkipThrottle()
export class HealthController {
  constructor(@Inject(HealthService) private readonly health: HealthService) {}

  @Get()
  check() {
    return this.health.status();
  }
}
