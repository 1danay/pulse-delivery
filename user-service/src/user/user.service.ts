import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from 'src/prisma.service';
import { RedisService } from '../../../shared/src/infra/redis/redis.service';
import {
  CreateUserRequest,
  GetUserRoleRequest,
  GetUserRoleResponse,
  UserModel,
  UserRole,
} from '../../../proto/src/grpc/protobufs/user';
import bcrypt from 'bcrypt';
import { userRoleMap, UserUtils } from 'src/shared/utils';
import { SafeUser, UserIdentifier } from 'src/shared/types';
import { RpcException } from '@nestjs/microservices';

@Injectable()
export class UserService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
    private readonly utils: UserUtils,
  ) {}

  private readonly logger = new Logger(UserService.name);

  public async createUser(request: CreateUserRequest): Promise<UserModel> {
    const { username, email, password } = request;

    const user = await this.insertUser(email, password, username);

    return this.utils.mapUserToUserModel(user);
  }

  public async getUserRole(
    request: GetUserRoleRequest,
  ): Promise<GetUserRoleResponse> {
    const { userId } = request;

    const cacheKey = `pulse:user:${userId}:role`;
    try {
      const cachedRole = await this.redis.get(cacheKey);

      if (cachedRole) {
        const parsedRole = JSON.parse(cachedRole);
        this.logger.log(
          `Successfully got user role from cache, userId=${userId}:role=${parsedRole}`,
        );

        return {
          userId,
          role: userRoleMap[parsedRole as UserRole],
        };
      }
    } catch (err) {
      this.logger.warn(
        `Failed to fetch user role from cache, userId=${userId}: ${err}`,
      );
    }

    const userRecord = await this.prisma.user.findUnique({
      where: {
        id: userId,
      },
      select: {
        role: true,
      },
    });

    if (!userRecord) {
      this.logger.error(`User with id=${userId} not found`);
      throw new RpcException({
        code: 5, // gRPC NOT FOUND
        message: 'User not found',
      });
    }

    try {
      await this.redis.set(
        cacheKey,
        JSON.stringify(userRecord.role),
        'EX',
        900,
      );

      this.logger.log(`Successfully cached user role, userId=${userId}`);
    } catch (err) {
      this.logger.warn(`Failed to cache user role, userId=${userId}: ${err}`);
    }

    return {
      userId,
      role: userRoleMap[userRecord.role],
    };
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
        role: true,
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
      role: user.role,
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
