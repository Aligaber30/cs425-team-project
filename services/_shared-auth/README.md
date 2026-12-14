# _shared-auth: protect your routes with the login token

Every member copies these three files into their own service. They check the token that auth-service
gives at login, so a route can require a logged-in user or a certain role.

## Add it to your service (5 minutes)

1. Copy `jwt-auth.guard.ts`, `roles.guard.ts` and `roles.decorator.ts` into `src/common/` of your service.
2. Install: `npm i @nestjs/jwt`
3. Put the same secret in your `.env` that auth-service uses: `JWT_SECRET=...` (it must be identical).
4. In your `app.module.ts`, register the JWT module once:

```ts
JwtModule.registerAsync({
  global: true,
  inject: [ConfigService],
  useFactory: (config: ConfigService) => ({ secret: config.getOrThrow<string>('JWT_SECRET') }),
}),
```

5. Use the guards on a controller or a single route:

```ts
@Controller('children')
@UseGuards(JwtAuthGuard, RolesGuard)
export class ChildrenController {
  @Get()
  @Roles('admin', 'teacher')
  findAll() { ... }

  @Post()
  @Roles('admin')
  create(@Body() dto: CreateChildDto, @Req() req: AuthedRequest) {
    // req.user = { sub: userId, role, name }
  }
}
```

A route with no `@Roles(...)` is open to every logged-in user. A request without a valid token gets 401,
and the wrong role gets 403.

From the browser the frontend sends the token automatically: `apiFetch` in `frontend/src/lib/api.js` adds
`Authorization: Bearer <token>`.
