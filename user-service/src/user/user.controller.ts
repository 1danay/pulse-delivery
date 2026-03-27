import { Controller, Logger } from '@nestjs/common';
import { UserService } from './user.service';
import { GrpcMethod, RpcException } from '@nestjs/microservices';
import {
  CreateUserRequest,
  CreateUserResponse,
  FindUserRequest,
  FindUserResponse,
} from '../../../proto/src/grpc/protobufs/user';
import { UserIdentifier } from 'src/shared/types';

@Controller()
export class UserController {
  private readonly logger = new Logger(UserController.name);

  constructor(private readonly userService: UserService) {}

  @GrpcMethod('UserProtoService', 'FindUser')
  public async findUser(request: FindUserRequest): Promise<FindUserResponse> {
    const identifier = this.buildIdentifier(request);

    const user = await this.userService.fetchUser(identifier);

    return {
      user: user ?? undefined,
    };
  }

  @GrpcMethod('UserProtoService', 'CreateUser')
  public async createUser(
    request: CreateUserRequest,
  ): Promise<CreateUserResponse> {
    const user = await this.userService.createUser(request);

    return user;
  }

  private buildIdentifier(request: FindUserRequest): UserIdentifier {
    const { type, id, email, phone } = request;

    if (type === 'id' && id) return { type: 'id', value: id };
    if (type === 'email' && email) return { type: 'email', value: email };
    if (type === 'phone' && phone) return { type: 'phone', value: phone };

    this.logger.error(`Invalid or missing identifier for type: ${type}`);
    throw new RpcException({
      code: 3,
      message: `Invalid identifier for type: ${type}`,
    });
  }
}
