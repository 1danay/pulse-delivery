import { Module } from '@nestjs/common';
import { UserService } from './user.service';
import { UserController } from './user.controller';
import { RedisService } from '../../../shared/src/infra/redis/redis.service';

@Module({
  imports: [RedisService],
  controllers: [UserController],
  providers: [UserService],
})
export class UserModule {}
