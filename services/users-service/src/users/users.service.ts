import {
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import type { AuthUser } from '../common/jwt-auth.guard';
import { ChildrenClient } from '../children-client/children-client.service';
import { PASSWORD_HASHER, type PasswordHasher } from '../common/password-hasher';
import type { Role } from '../common/roles.decorator';
import type { CreateUserDto } from './dto/create-user.dto';
import type { InternalCreateUserDto } from './dto/internal-create-user.dto';
import type { UpdateUserDto } from './dto/update-user.dto';
import { User, UserDocument } from './schemas/user.schema';

@Injectable()
export class UsersService {
  constructor(
    @InjectModel(User.name) private readonly model: Model<UserDocument>,
    @Inject(PASSWORD_HASHER) private readonly hasher: PasswordHasher,
    private readonly children: ChildrenClient,
  ) {}

  async create(dto: CreateUserDto): Promise<UserDocument> {
    const { password, ...rest } = dto;
    return this.insert({ ...rest, passwordHash: await this.hasher.hash(password) });
  }

  // For approved sign-up requests: the password is already hashed.
  createFromHash(dto: InternalCreateUserDto): Promise<UserDocument> {
    return this.insert({ ...dto, classroom: dto.role === 'teacher' ? (dto.classroom ?? '') : '' });
  }

  findAll(role?: Role): Promise<UserDocument[]> {
    return this.model
      .find(role ? { role } : {})
      .sort({ createdAt: -1 })
      .exec();
  }

  // For the public "Our staff" page: only what a visitor may see. Nothing that identifies or contacts a person.
  async listPublicTeachers(): Promise<{ name: string; classroom: string }[]> {
    const teachers = await this.model.find({ role: 'teacher' }).exec();
    return teachers
      .map((t) => ({ name: t.name, classroom: t.classroom ?? '' }))
      .sort((a, b) => a.name.localeCompare(b.name));
  }

  async findById(id: string): Promise<UserDocument> {
    const user = await this.model.findById(id).exec();
    if (!user) throw new NotFoundException('User not found');
    return user;
  }

  async update(id: string, dto: UpdateUserDto, actor: AuthUser): Promise<UserDocument> {
    const isAdmin = actor.role === 'admin';
    // A normal user may only change their own name and password.
    if (!isAdmin && (dto.role || dto.email || dto.classroom !== undefined)) {
      throw new ForbiddenException('Only an admin can change role, email or classroom');
    }
    const { password, ...rest } = dto;
    const patch: Record<string, unknown> = { ...rest };
    if (password) patch.passwordHash = await this.hasher.hash(password);
    if (Object.keys(patch).length === 0) return this.findById(id);
    try {
      const user = await this.model.findByIdAndUpdate(id, patch, { new: true }).exec();
      if (!user) throw new NotFoundException('User not found');
      return user;
    } catch (err) {
      throw this.translate(err);
    }
  }

  // A parent who still has children cannot be deleted (integration with children-service).
  async remove(id: string, authorization?: string): Promise<void> {
    const existing = await this.model.findById(id).exec();
    if (!existing) throw new NotFoundException('User not found');
    if (existing.role === 'parent' && this.children.isEnabled()) {
      const count = await this.children.countForParent(id, authorization);
      if (count > 0) {
        throw new ConflictException(
          `This parent still has ${count} ${count === 1 ? 'child' : 'children'} in the nursery. Remove or reassign them first.`,
        );
      }
    }
    const user = await this.model.findByIdAndDelete(id).exec();
    if (!user) throw new NotFoundException('User not found');
  }

  async exists(email: string): Promise<boolean> {
    const found = await this.model.findOne({ email: email.toLowerCase().trim() }).exec();
    return !!found;
  }

  // Used by auth-service at login. Never tells the caller which half was wrong
  // when the account exists.
  async verify(email: string, password: string): Promise<UserDocument> {
    const user = await this.model.findOne({ email: email.toLowerCase().trim() }).exec();
    if (!user) throw new NotFoundException('User not found');
    const ok = await this.hasher.compare(password, user.passwordHash);
    if (!ok) throw new UnauthorizedException('Incorrect email or password');
    return user;
  }

  private async insert(data: Partial<User>): Promise<UserDocument> {
    try {
      return await this.model.create(data);
    } catch (err) {
      throw this.translate(err);
    }
  }

  private translate(err: unknown): unknown {
    if ((err as { code?: number })?.code === 11000) {
      return new ConflictException('An account with this email already exists');
    }
    return err;
  }
}
