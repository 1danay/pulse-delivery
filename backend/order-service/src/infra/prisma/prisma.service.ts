import {
  Injectable,
  Logger,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import { PrismaClient } from 'prisma/generated/client';
import { ConfigService } from '@nestjs/config';
import { PrismaPg } from '@prisma/adapter-pg';

@Injectable()
export class PrismaService
  extends PrismaClient
  implements OnModuleInit, OnModuleDestroy
{
  private readonly logger = new Logger();

  public constructor(configService: ConfigService) {
    const adapter = new PrismaPg({
      user: configService.getOrThrow<string>('DATABASE_USER'),
      password: configService.getOrThrow<string>('DATABASE_PASSWORD'),
      host: configService.getOrThrow<string>('DATABASE_HOST'),
      port: configService.getOrThrow<number>('DATABASE_PORT'),
      database: configService.getOrThrow<string>('DATABASE_NAME'),
    });

    super({ adapter });
  }

  public async onModuleInit() {
    const start = Date.now();

    this.logger.log('Connecting to database');

    try {
      await this.$connect();

      const ms = Date.now() - start;

      this.logger.log(`Database connection established (time=${ms}ms)`);
    } catch (err) {
      this.logger.error('Failed to connect to database: ', err);

      throw err;
    }
  }

  public async onModuleDestroy() {
    this.logger.log('Disconnecting from database');

    try {
      await this.$disconnect();

      this.logger.log('Database connection closed');
    } catch (err) {
      this.logger.error('Failed to disconnect from database: ', err);
    }
  }
}
