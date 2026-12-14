import { Controller, Get } from '@nestjs/common';
import { GatewayService } from './gateway.service';

// The gateway's own two addresses. Everything else is forwarded to a service (see GatewayService).
@Controller()
export class GatewayController {
  constructor(private readonly gateway: GatewayService) {}

  // Which address goes to which service.
  @Get()
  info() {
    return {
      name: 'api-gateway',
      routes: this.gateway.routes.map((r) => ({ prefixes: r.prefixes, service: r.service, target: r.target })),
    };
  }

  // Always answers 200 so the hosting platform keeps the gateway running; "status" says "degraded" when a required service is down.
  @Get('health')
  health() {
    return this.gateway.checkServices();
  }
}
