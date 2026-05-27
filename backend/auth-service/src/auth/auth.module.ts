import { Module } from '@nestjs/common';
import { AuthService } from './auth.service';
import { AuthController } from './auth.controller';
import { RedisService } from '../../../shared/src/infra/redis/redis.service';
import { ClientsModule, Transport } from '@nestjs/microservices';
import { JwtModule } from '@nestjs/jwt';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { PrismaService } from '@/prisma.service';
import { join } from 'path';

@Module({
  imports: [
    ClientsModule.registerAsync([
      {
        name: 'USER_SERVICE',
        imports: [ConfigModule],
        inject: [ConfigService],
        useFactory: (config: ConfigService) => ({
          transport: Transport.GRPC,
          options: {
            package: 'UserProto',
            protoPath: join(process.cwd(), '../proto/protobufs/user.proto'),
            url: config.get('USER_GRPC_URL'),
          },
        }),
      },
    ]),
    JwtModule.registerAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        secret: config.get<string>('JWT_REFRESH_SECRET'),
        signOptions: { expiresIn: '30d' },
      }),
      global: false,
    }),
  ],
  controllers: [AuthController],
  providers: [AuthService, RedisService, PrismaService],
})
export class AuthModule {}
