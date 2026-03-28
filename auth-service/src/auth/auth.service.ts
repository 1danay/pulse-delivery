import { Inject, Injectable, Logger } from '@nestjs/common';
import { RedisService } from '../../../shared/src/infra/redis/redis.service';
import {
  SendOtpRequest,
  SendOtpResponse,
  VerifyOtpRequest,
  VerifyOtpResponse,
} from '../../../proto/src/grpc/protobufs/auth';
import {
  CreateUserRequest,
  CreateUserResponse,
  FindUserRequest,
  IdentifierType,
  UserModel,
  UserProtoServiceClient,
} from '../../../proto/src/grpc/protobufs/user';
import { randomInt, createHash } from 'crypto';
import type { ClientGrpc } from '@nestjs/microservices';
import { RpcException } from '@nestjs/microservices';
import { PrismaService } from '@/prisma.service';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import * as jwt from 'jsonwebtoken';
import bcrypt from 'bcrypt';
import { Session } from '@prisma/client';
import { UpdateSessionData } from '@/types';
import { firstValueFrom } from 'rxjs';

@Injectable()
export class AuthService {
  constructor(
    @Inject('USER_SERVICE') private client: ClientGrpc,
    private readonly redisService: RedisService,
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
  ) {}

  private readonly logger = new Logger(AuthService.name);

  public async sendOtp(request: SendOtpRequest): Promise<SendOtpResponse> {
    const identifier = request.email ? request.email : request.phone;
    if (!identifier) {
      this.logger.error(
        'At least one identifier must be provided, available identifiers: email, phone',
      );
      throw new RpcException({
        code: 3, // gRPC INVALID_ARGUMENT
        message:
          'At least one identifier must be provided, available identifiers: email, phone',
      });
    }

    const key = `pulse:auth:otp:${request.type}:${identifier}`;

    const redisCode = await this.redisService.get(key);
    if (redisCode) {
      const ttl = await this.redisService.ttl(key);
      this.logger.error(
        `OTP has already been sent, you can try again in ${ttl} seconds`,
      );
      throw new RpcException({
        code: 6, // gRPC ALREADY_EXISTS
        message: `OTP has already been sent, you can try again in ${ttl} seconds`,
      });
    }

    const existingUser: UserModel | null = await this.findUserByIdentifier(
      request.type,
      identifier,
    );
    if (existingUser) {
      this.logger.error(
        `User already exists, existingUser id: `,
        existingUser.id,
      );

      throw new RpcException({
        code: 6, // gRPC ALREADY_EXISTS
        message: 'User already exists',
      });
    }

    const code = this.generateOtpCode();
    const hashed = createHash('sha256').update(code).digest('hex');

    if (!request.email && !request.phone) {
      throw new RpcException('Identifier not found');
    }

    this.logger.log(`Identifier: ${identifier}: ${code}:${hashed}`);

    await this.redisService.set(
      `pulse:auth:otp:${request.type}:${identifier}`,
      hashed,
      'EX',
      60,
    );

    return {
      success: true,
      message: `Successfully send otp code`,
    };
  }

  public async verifyOtp(
    request: VerifyOtpRequest,
  ): Promise<VerifyOtpResponse> {
    if (!request.email && !request.phone) {
      this.logger.error('No identifier provided');
      throw new RpcException({
        code: 3,
        message: 'Identifier not provided',
      });
    }

    if (request.code.toString().length !== 6) {
      this.logger.error('Code length must be 6 symbols long');
      throw new RpcException({
        code: 3, // gRPC INVALID_ARGUMENT
        message: 'Code length must be 6 symbols long',
      });
    }

    const password = request.password;
    if (!password) {
      this.logger.error('Password is required');
      throw new RpcException({
        code: 3, // gRPC INVALID_ARGUMENT
        message: 'Password must be provided',
      });
    }

    let identifier: string | undefined;

    switch (request.type as IdentifierType) {
      case IdentifierType.EMAIL:
        identifier = request.email;
        if (!identifier) {
          throw new RpcException({
            code: 3,
            message: 'Email is required',
          });
        }
        break;

      case IdentifierType.PHONE:
        identifier = request.phone;
        if (!identifier) {
          throw new RpcException({
            code: 3,
            message: 'Phone is required',
          });
        }
        break;

      default:
        throw new RpcException({
          code: 3,
          message: 'Invalid identifier type',
        });
    }

    const existingUser: UserModel | null = await this.findUserByIdentifier(
      request.type,
      identifier,
    );
    if (existingUser) {
      this.logger.error('User already exists with id: ', existingUser.id);
    }

    if (!identifier) {
      throw new RpcException({
        code: 3, // gRPC INVALID_ARGUMENT
        message: 'Identifier not provided',
      });
    }

    const otpCacheKey = `pulse:auth:otp:${request.type}:${identifier}`;

    const hashedCode = await this.redisService.get(otpCacheKey);
    if (!hashedCode) {
      this.logger.error('Invalid or expired code');
      throw new RpcException({
        code: 3, // gRPC INVALID_ARGUMENT
        message: 'Invalid or expired code',
      });
    }

    const hashedInput = createHash('sha256')
      .update(request.code.toString())
      .digest('hex');

    this.compareOtpCode(hashedCode, hashedInput);

    const user = await this.createUser(identifier, password, request.username);

    await this.redisService.del(otpCacheKey);

    const { accessToken, refreshToken, session } =
      await this.signAccessRefreshTokens(
        user.id,
        request.userAgent,
        request.userIp,
      );

    return {
      accessToken,
      refreshToken,
      sessionId: session.id,
      userMeta: user,
    };
  }

  private generateOtpCode(): string {
    return randomInt(100000, 1000000).toString();
  }

  public async findUserByIdentifier(type: IdentifierType, identifier: string) {
    const resolvedType =
      typeof type === 'string'
        ? IdentifierType[type as keyof typeof IdentifierType]
        : type;

    const request: FindUserRequest = { type: resolvedType };

    if (resolvedType === IdentifierType.EMAIL) request.email = identifier;
    else if (resolvedType === IdentifierType.PHONE) request.phone = identifier;
    else if (resolvedType === IdentifierType.ID) request.id = identifier;

    const userGrpcService = this.getUserGrpcService();
    const response = await firstValueFrom(userGrpcService.findUser(request));

    return (response.user as UserModel) ?? null;
  }

  public async createUser(
    email: string,
    password: string,
    username?: string,
  ): Promise<CreateUserResponse> {
    const request: CreateUserRequest = { username, email, password };

    const userGrpcService = this.getUserGrpcService();

    const response = await firstValueFrom(userGrpcService.createUser(request));

    return response;
  }

  private async signAccessRefreshTokens(
    userId: string,
    userAgent: string,
    userIp?: string,
  ) {
    const sessionId = await this.getOrCreateSession(userId, userAgent, userIp);

    const accessToken = this.jwtService.sign({ userId, sessionId });

    const refreshSecret = this.configService.get<string>('JWT_REFRESH_SECRET');
    if (!refreshSecret) {
      throw new Error('JWT_REFRESH_SECRET is not defined');
    }

    const refreshToken = jwt.sign(
      { userId, sessionId: sessionId },
      refreshSecret,
      {
        expiresIn: '30d',
      },
    );

    const hashSalt = 10;
    const hashedRefresh = await bcrypt.hash(refreshToken, hashSalt);

    const updatedSession = await this.updateSession(sessionId, {
      hashedRefresh,
    });

    return { accessToken, refreshToken, session: updatedSession };
  }

  private async getOrCreateSession(
    userId: string,
    userAgent: string,
    userIp?: string,
  ) {
    let session: Session | null;
    session = await this.prisma.session.findFirst({
      where: {
        userAgent,
        userId,
        ip: userIp,
        expiresAt: {
          gt: new Date(),
        },
      },
    });

    if (!session) {
      this.logger.log('Session not found, creating new');
      session = await this.prisma.session.create({
        data: {
          userId,
          userAgent,
          ip: userIp,
          expiresAt: new Date(Date.now() + 1000 * 60 * 60 * 24 * 30),
        },
      });

      this.logger.log(
        `Session created, sessionId=${session.id}:userId=${userId}`,
      );

      const sessionCacheKey = `pulse:auth:session:${session.id}`;
      try {
        await this.redisService.set(
          sessionCacheKey,
          JSON.stringify(session),
          'EX',
          300,
        );
      } catch (e) {
        this.logger.warn(
          `Failed to update session data, sessionId=${session.id}: ${e}`,
        );
      }

      return session.id;
    }

    const sessionCacheKey = `pulse:auth:session:${session.id}`;
    try {
      await this.redisService.set(
        sessionCacheKey,
        JSON.stringify(session),
        'EX',
        300,
      );
    } catch (e) {
      this.logger.warn(
        `Failed to update session data, sessionId=${session.id}: ${e}`,
      );
    }

    return session.id;
  }

  public async updateSession(sessionId: string, updateData: UpdateSessionData) {
    const sessionCacheKey = `pulse:auth:session:${sessionId}`;
    const cachedSession = await this.redisService.get(sessionCacheKey);

    const session = await this.prisma.$transaction(async (tx) => {
      let sessionForUpdate: Session | null;
      if (cachedSession) {
        sessionForUpdate = JSON.parse(cachedSession);
      } else {
        sessionForUpdate = await tx.session.findUnique({
          where: { id: sessionId },
        });
      }

      if (!sessionForUpdate) {
        throw new RpcException({
          code: 5,
          message: 'Session not found',
        });
      }

      return tx.session.update({
        where: { id: sessionId },
        data: {
          lastActivityAt: new Date(),
          ...updateData,
        },
      });
    });

    try {
      await this.redisService.set(
        sessionCacheKey,
        JSON.stringify(session),
        'EX',
        300,
      );
    } catch (e) {
      this.logger.warn(
        `Failed to update session data, sessionId=${session.id}: ${e}`,
      );
    }

    return session;
  }

  private compareOtpCode(redisCode: string, inputCode: string) {
    if (redisCode !== inputCode) {
      this.logger.error('Invalid or expired code');
      throw new RpcException({
        code: 3, // gRPC INVALID_ARGUMENT
        message: 'Invalid or expired code',
      });
    }
  }

  private getUserGrpcService(): UserProtoServiceClient {
    return this.client.getService<UserProtoServiceClient>('UserProtoService');
  }
}
