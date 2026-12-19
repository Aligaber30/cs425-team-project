import {
  BadRequestException,
  ConflictException,
  HttpException,
  Inject,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { PASSWORD_HASHER, type PasswordHasher } from '../common/password-hasher';
import { NotificationsClient } from '../notifications-client/notifications-client.service';
import { UsersClient } from '../users-client/users-client.service';
import type { ApproveRequestDto } from './dto/approve-request.dto';
import type { LookupRequestDto } from './dto/lookup-request.dto';
import type { RegisterDto } from './dto/register.dto';
import type { RejectRequestDto } from './dto/reject-request.dto';
import type { ResubmitDto } from './dto/resubmit.dto';
import {
  RegistrationRequest,
  RegistrationRequestDocument,
  RequestStatus,
} from './schemas/registration-request.schema';

// Who made a decision: taken from the admin's login token, saved with the request (the review trail).
export interface Reviewer {
  id: string;
  name: string;
}

// What an applicant may see about their own request (after proving who they are).
export interface RequestLookup {
  status: RequestStatus;
  name: string;
  email: string;
  role: 'parent' | 'teacher';
  rejectionReason: string;
  resubmitCount: number;
}

// A real bcrypt hash of a throw-away text. When an email has no request we still compare against it,
// so a wrong email and a wrong password take the same time to answer.
const DUMMY_HASH = '$2b$10$M5KBw9Uho3OB5ZQhWSl.POJy2qm0WZEA2g4g/kzv6VypJIwSZ8vp6';

@Injectable()
export class RequestsService {
  constructor(
    @InjectModel(RegistrationRequest.name) private readonly model: Model<RegistrationRequestDocument>,
    private readonly users: UsersClient,
    private readonly notifier: NotificationsClient,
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
    void this.notifier.report('request.created', request.toJSON() as unknown as Record<string, unknown>);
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

  async approve(id: string, dto: ApproveRequestDto, admin: Reviewer): Promise<RegistrationRequestDocument> {
    const request = await this.getPending(id);
    const classroom = request.role === 'teacher' ? (dto.classroom ?? '').trim() : '';
    if (request.role === 'teacher' && !classroom) {
      throw new BadRequestException('A classroom is required to approve a teacher');
    }
    let created: { id: string };
    try {
      created = await this.users.create({
        name: request.name,
        email: request.email,
        passwordHash: request.passwordHash,
        role: request.role,
        classroom,
      });
    } catch (err) {
      // Someone created that account in the meantime: close the request.
      if (err instanceof HttpException && err.getStatus() === 409) {
        await this.finish(request, 'rejected', admin);
        throw new ConflictException('A user with this email already exists. The request was marked as rejected');
      }
      throw err;
    }
    request.classroom = classroom;
    return this.finish(request, 'approved', admin, created.id);
  }

  async reject(id: string, dto: RejectRequestDto, admin: Reviewer): Promise<RegistrationRequestDocument> {
    const request = await this.getPending(id);
    request.rejectionReason = (dto.reason ?? '').trim();
    return this.finish(request, 'rejected', admin);
  }

  // The applicant asks "what happened to my request?". They must send the email and password they signed up with,
  // so the rejection reason is never shown to a stranger. Wrong email and wrong password give the same 401.
  async lookup(dto: LookupRequestDto): Promise<RequestLookup> {
    const request = await this.findOwn(dto.email, dto.password);
    return {
      status: request.status,
      name: request.name,
      email: request.email,
      role: request.role,
      rejectionReason: request.status === 'rejected' ? request.rejectionReason : '',
      resubmitCount: request.resubmitCount ?? 0,
    };
  }

  // A rejected applicant corrects their details and sends the request again: it goes back to "pending"
  // and the admins get a live alert. Only a rejected request can be sent again.
  async resubmit(dto: ResubmitDto): Promise<RegistrationRequestDocument> {
    const request = await this.findOwn(dto.email, dto.password);
    if (request.status === 'pending') {
      throw new BadRequestException('This request is already waiting for admin approval');
    }
    if (request.status === 'approved') {
      throw new BadRequestException('This request was approved. You can log in now');
    }
    const email = (dto.newEmail ?? dto.email).toLowerCase().trim();
    if (email !== request.email) {
      if (await this.users.exists(email)) {
        throw new ConflictException('An account already exists with this email');
      }
      if (await this.findByEmail(email, 'pending')) {
        throw new ConflictException('A request for this email is already waiting for admin approval');
      }
    }
    request.name = dto.name.trim();
    request.email = email;
    request.role = dto.role;
    if (dto.newPassword) request.passwordHash = await this.hasher.hash(dto.newPassword);
    request.status = 'pending';
    request.reviewedAt = null;
    request.reviewedBy = null;
    request.reviewedByName = null;
    request.resubmitCount = (request.resubmitCount ?? 0) + 1;
    request.resubmittedAt = new Date();
    await request.save();
    void this.notifier.report('request.resubmitted', request.toJSON() as unknown as Record<string, unknown>);
    return request;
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

  // The newest request for this email, but only if the password matches the one it was sent with.
  private async findOwn(email: string, password: string): Promise<RegistrationRequestDocument> {
    const rows = await this.model.find({ email: email.toLowerCase().trim() }).sort({ createdAt: -1 }).exec();
    const request = rows[0];
    const ok = await this.hasher.compare(password, request ? request.passwordHash : DUMMY_HASH);
    if (!request || !ok) throw new UnauthorizedException('Incorrect email or password');
    return request;
  }

  private async finish(
    request: RegistrationRequestDocument,
    status: RequestStatus,
    admin: Reviewer,
    userId?: string,
  ): Promise<RegistrationRequestDocument> {
    request.status = status;
    request.reviewedAt = new Date();
    request.reviewedBy = admin.id;
    request.reviewedByName = admin.name;
    await request.save();
    void this.notifier.report('request.updated', request.toJSON() as unknown as Record<string, unknown>, userId);
    return request;
  }
}
