import { UserRole as DbUserRole } from '@prisma/client';
import { UserRole as GrpcUserRole } from '../../../../../proto/src/grpc/protobufs/user';
import { RpcException } from '@nestjs/microservices';
import { assertNever } from '.';

export function mapUserRole(role: GrpcUserRole): DbUserRole {
  switch (role) {
    case GrpcUserRole.User:
      return DbUserRole.User;

    case GrpcUserRole.Driver:
      return DbUserRole.Driver;

    case GrpcUserRole.Support:
      return DbUserRole.Support;

    case GrpcUserRole.Owner:
      return DbUserRole.Owner;

    case GrpcUserRole.UNRECOGNIZED:
      return DbUserRole.User;

    default:
      assertNever(role);
  }
}

export function mapUserRoleToProto(role: DbUserRole): GrpcUserRole {
  switch (role) {
    case DbUserRole.User:
      return GrpcUserRole.User;

    case DbUserRole.Driver:
      return GrpcUserRole.Driver;

    case DbUserRole.Support:
      return GrpcUserRole.Support;

    case DbUserRole.Owner:
      return GrpcUserRole.Owner;

    default:
      throw new RpcException({
        code: 2, // gRPC UNKNOWN
        message: 'Internal server error',
      });
  }
}
