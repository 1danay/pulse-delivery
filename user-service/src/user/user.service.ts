import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from 'src/prisma.service';
import { RedisService } from '../../../shared/src/infra/redis/redis.service';
import {
  CreateUserRequest,
  UserModel,
} from '../../../proto/src/grpc/protobufs/user';
import bcrypt from 'bcrypt';
import { UserUtils } from 'src/shared/utils';
import { SafeUser, UserIdentifier } from 'src/shared/types';
import { UserController } from './user.controller';

@Injectable()
export class UserService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
    private readonly utils: UserUtils,
  ) {}

  private readonly logger = new Logger(UserController.name);

  public async createUser(request: CreateUserRequest): Promise<UserModel> {
    const { username, email, password } = request;

    const user = await this.insertUser(email, password, username);

    return this.utils.mapUserToUserModel(user);
  }

  public async fetchUser(
    identifier: UserIdentifier,
  ): Promise<UserModel | null> {
    const cacheKey = `pulse:user:${identifier.type}:${identifier.value}`;

    try {
      const cached = await this.redis.get(cacheKey);
      if (cached) {
        return this.utils.mapUserToUserModel(JSON.parse(cached) as SafeUser);
      }
    } catch (e) {
      this.logger.warn(`Failed to get cache value, cacheKey=${cacheKey}: `, e);
    }

    const where =
      identifier.type === 'id'
        ? { id: identifier.value }
        : identifier.type === 'email'
          ? { email: identifier.value }
          : { phone: identifier.value };

    const user = await this.prisma.user.findUnique({
      where,
      select: {
        id: true,
        username: true,
        email: true,
        phone: true,
        createdAt: true,
        updatedAt: true,
      },
    });

    if (!user) return null;

    try {
      await this.redis.set(cacheKey, JSON.stringify(user), 'EX', 300);
    } catch (e) {
      this.logger.warn(`Failed to cache value, cacheKey=${cacheKey}: `, e);
    }

    return this.utils.mapUserToUserModel(user);
  }

  public async insertUser(
    email: string,
    password: string,
    inputUsername?: string,
  ): Promise<SafeUser> {
    const hashSalt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(password, hashSalt);

    const baseUsername = inputUsername ?? email.split('@')[0];

    const user = await this.prisma.user.create({
      data: {
        username: baseUsername,
        email,
        hashedPassword,
      },
    });

    const safeUser: SafeUser = {
      id: user.id,
      username: user.username,
      email: user.email,
      phone: user.phone,
      createdAt: user.createdAt,
      updatedAt: user.updatedAt,
    };

    const idKey = `pulse:user:id:${user.id}`;
    await this.redis.set(idKey, JSON.stringify(safeUser), 'EX', 300);
    const emailKey = `pulse:user:email:${user.email}`;
    await this.redis.set(emailKey, JSON.stringify(safeUser), 'EX', 300);

    return safeUser;
  }
}
