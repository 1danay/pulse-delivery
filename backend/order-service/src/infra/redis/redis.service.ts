import {
  Injectable,
  Logger,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import Redis from 'ioredis';

@Injectable()
export class RedisService
  extends Redis
  implements OnModuleInit, OnModuleDestroy
{
  public readonly logger = new Logger();

  public async onModuleInit() {
    const start = Date.now();

    this.logger.log('Initializing redis connection...');

    this.on('connecting', () => {
      this.logger.log('Connecting to redis');
    });

    this.on('ready', () => {
      const ms = Date.now() - start;
      this.logger.log(`Redis connection established (time=${ms}ms)`);
    });

    this.on('error', (err) => {
      this.logger.error('Failed to connect to redis: ', {
        error: err.message ?? err,
      });
    });

    this.on('close', () => {
      this.logger.warn('Redis connection closed');
    });

    this.on('reconnecting', () => {
      this.logger.log('Redis reconnecting...');
    });
  }

  public async onModuleDestroy() {
    this.logger.log('Closing redis connection');

    try {
      await this.quit();

      this.logger.log('Redis connection successfuly closed');
    } catch (err) {
      this.logger.error('Error closing redis connection: ', err);
    }
  }
}
