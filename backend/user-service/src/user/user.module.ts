import { Module } from '@nestjs/common';
import { UserService } from './user.service';
import { UserController } from './user.controller';
import { RedisService } from '../../../shared/src/infra/redis/redis.service';
import { PrismaService } from '@/prisma.service';
import { UserUtils } from '@/shared/utils';
import { ConfigModule } from '@nestjs/config';

@Module({
  imports: [ConfigModule],
  controllers: [UserController],
  providers: [UserService, RedisService, PrismaService, UserUtils],
})
export class UserModule {}
