import {
  BadRequestException,
  ConflictException,
  HttpException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { PASSWORD_HASHER, type PasswordHasher } from '../common/password-hasher';
import { UsersClient } from '../users-client/users-client.service';
import { AlertsService } from './alerts.service';
import type { ApproveRequestDto } from './dto/approve-request.dto';
import type { RegisterDto } from './dto/register.dto';
import {
  RegistrationRequest,
  RegistrationRequestDocument,
  RequestStatus,
} from './schemas/registration-request.schema';

@Injectable()
export class RequestsService {
  constructor(
    @InjectModel(RegistrationRequest.name) private readonly model: Model<RegistrationRequestDocument>,
    private readonly users: UsersClient,
    private readonly alerts: AlertsService,
    @Inject(PASSWORD_HASHER) private readonly hasher: PasswordHasher,
  ) {}

  async register(dto: RegisterDto): Promise<RegistrationRequestDocument> {
    const email = dto.email.toLowerCase().trim();
    if (await this.users.exists(email)) {
      throw new ConflictException('An account already exists with this email');
    }
    if (await this.findByEmail(email, 'pending')) {
      throw new ConflictException('A request for this email is already waiting for admin approval');
    }
    const request = await this.model.create({
      name: dto.name,
      email,
      role: dto.role,
      passwordHash: await this.hasher.hash(dto.password),
    });
    this.alerts.emit({ type: 'request.created', request: request.toJSON() as unknown as Record<string, unknown> });
    return request;
  }

  list(status?: RequestStatus): Promise<RegistrationRequestDocument[]> {
    return this.model
      .find(status ? { status } : {})
      .sort({ createdAt: -1 })
      .exec();
  }

  // Used by auth-service at login to explain why an account does not exist yet.
  async statusFor(email: string): Promise<'pending' | 'rejected' | null> {
    if (await this.findByEmail(email, 'pending')) return 'pending';
    if (await this.findByEmail(email, 'rejected')) return 'rejected';
    return null;
  }

  findByEmail(email: string, status: RequestStatus): Promise<RegistrationRequestDocument | null> {
    return this.model.findOne({ email: email.toLowerCase().trim(), status }).exec();
  }

  async approve(id: string, dto: ApproveRequestDto, adminId: string): Promise<RegistrationRequestDocument> {
    const request = await this.getPending(id);
    const classroom = request.role === 'teacher' ? (dto.classroom ?? '').trim() : '';
    if (request.role === 'teacher' && !classroom) {
      throw new BadRequestException('A classroom is required to approve a teacher');
    }
    try {
      await this.users.create({
        name: request.name,
        email: request.email,
        passwordHash: request.passwordHash,
        role: request.role,
        classroom,
      });
    } catch (err) {
      // Someone created that account in the meantime: close the request.
      if (err instanceof HttpException && err.getStatus() === 409) {
        await this.finish(request, 'rejected', adminId);
        throw new ConflictException('A user with this email already exists. The request was marked as rejected');
      }
      throw err;
    }
    request.classroom = classroom;
    return this.finish(request, 'approved', adminId);
  }

  async reject(id: string, adminId: string): Promise<RegistrationRequestDocument> {
    return this.finish(await this.getPending(id), 'rejected', adminId);
  }

  async remove(id: string): Promise<void> {
    const removed = await this.model.findByIdAndDelete(id).exec();
    if (!removed) throw new NotFoundException('Request not found');
  }

  private async getPending(id: string): Promise<RegistrationRequestDocument> {
    const request = await this.model.findById(id).exec();
    if (!request) throw new NotFoundException('Request not found');
    if (request.status !== 'pending') {
      throw new BadRequestException(`This request was already ${request.status}`);
    }
    return request;
  }

  private async finish(
    request: RegistrationRequestDocument,
    status: RequestStatus,
    adminId: string,
  ): Promise<RegistrationRequestDocument> {
    request.status = status;
    request.reviewedAt = new Date();
    request.reviewedBy = adminId;
    await request.save();
    this.alerts.emit({ type: 'request.updated', request: request.toJSON() as unknown as Record<string, unknown> });
    return request;
  }
}
