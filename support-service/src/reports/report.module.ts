import { Module } from '@nestjs/common';
import { ReportService } from './report.service';
import { ReportController } from './report.controller';
import { PrismaService } from '@/prisma.service';
import { RedisService } from '../../../shared/src/infra/redis/redis.service';
import { ClientsModule, Transport } from '@nestjs/microservices';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { join } from 'path';
import { SupportUtils } from '@/shared/utils/support.utils';

@Module({
  imports: [
    ClientsModule.registerAsync([
      {
        name: 'RESTAURANT_SERVICE',
        imports: [ConfigModule],
        inject: [ConfigService],
        useFactory: (configService: ConfigService) => {
          const url = configService.get<string>('RMQ_CONNECT_URL');
          if (!url) {
            throw new Error('RMQ_CONNECT_URL is not defined');
          }

          return {
            transport: Transport.RMQ,
            options: {
              urls: [url],
              queue: 'restaurant.requests.queue',
              queueOptions: { durable: false },
            },
          };
        },
      },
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
  ],
  controllers: [ReportController],
  providers: [ReportService, PrismaService, RedisService, SupportUtils],
})
export class ReportModule {}
