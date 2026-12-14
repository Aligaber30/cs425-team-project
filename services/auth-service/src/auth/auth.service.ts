import { ForbiddenException, HttpException, Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { RequestsService } from '../requests/requests.service';
import { UsersClient, type PublicUser } from '../users-client/users-client.service';

@Injectable()
export class AuthService {
  constructor(
    private readonly users: UsersClient,
    private readonly requests: RequestsService,
    private readonly jwt: JwtService,
  ) {}

  async login(email: string, password: string): Promise<{ message: string; token: string; user: PublicUser }> {
    let user: PublicUser;
    try {
      user = await this.users.verify(email, password);
    } catch (err) {
      if (err instanceof HttpException && err.getStatus() === 404) {
        await this.explainMissingAccount(email);
      }
      throw err;
    }
    const token = await this.jwt.signAsync({ sub: user.id, role: user.role, name: user.name });
    return { message: 'Login successful', token, user };
  }

  // No account yet: say why, if there is a request, otherwise give the same answer as a wrong password.
  private async explainMissingAccount(email: string): Promise<never> {
    if (await this.requests.findByEmail(email, 'pending')) {
      throw new ForbiddenException('Your registration request is still waiting for admin approval');
    }
    if (await this.requests.findByEmail(email, 'rejected')) {
      throw new ForbiddenException('Your registration request was rejected. Please contact the administrator');
    }
    throw new UnauthorizedException('Incorrect email or password');
  }
}
