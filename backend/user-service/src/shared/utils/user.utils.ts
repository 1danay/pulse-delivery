import { UserModel } from '../../../../proto/src/grpc/protobufs/user';
import { SafeUser } from '../types';
import { UserRole as GrpcUserRole } from '../../../../proto/src/grpc/protobufs/user';
import { UserRole as DbUserRole } from '@prisma/client';

export const userRoleMap: Record<DbUserRole, GrpcUserRole> = {
  User: GrpcUserRole.User,
  Driver: GrpcUserRole.Driver,
  Support: GrpcUserRole.Support,
  Owner: GrpcUserRole.Owner,
};

export class UserUtils {
  public mapUserToUserModel(user: SafeUser): UserModel {
    return {
      id: user.id,
      username: user.username,
      email: user.email,
      phone: user.phone ?? undefined,
      role: userRoleMap[user.role],
      createdAt: this.dateToTimeStamp(user.createdAt),
      updatedAt: this.dateToTimeStamp(user.updatedAt),
    };
  }

  public isValidType(type: string): type is 'id' | 'email' | 'phone' {
    return type === 'id' || type === 'email' || type === 'phone';
  }

  public dateToTimeStamp(date: Date) {
    const seconds = Math.floor(date.getTime() / 1000).toString();
    const nanos = (date.getTime() % 1000) * 1_000_000;
    return { seconds, nanos };
  }
}
