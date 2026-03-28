import { UserModel } from '../../../../proto/src/grpc/protobufs/user';
import { SafeUser } from '../types';

export class UserUtils {
  public mapUserToUserModel(user: SafeUser): UserModel {
    return {
      id: user.id,
      username: user.username,
      email: user.email,
      phone: user.phone ?? undefined,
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
