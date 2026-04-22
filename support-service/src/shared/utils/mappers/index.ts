import { RpcException } from '@nestjs/microservices';

export * from './report-type';
export * from './user-role';
export * from './report-status';

export function assertNever(x: never): never {
  throw new RpcException({
    code: 3,
    message: `Unexpected value: ${String(x)}`,
  });
}
