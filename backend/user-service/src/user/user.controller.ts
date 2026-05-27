import { Controller, Logger } from '@nestjs/common';
import { UserService } from './user.service';
import { GrpcMethod, RpcException } from '@nestjs/microservices';
import {
  CreateUserRequest,
  FindUserRequest,
  FindUserResponse,
  GetUserRoleRequest,
  GetUserRoleResponse,
  IdentifierType,
  UserModel,
} from '../../../proto/src/grpc/protobufs/user';
import { UserIdentifier } from 'src/shared/types';

@Controller()
export class UserController {
  private readonly logger = new Logger(UserController.name);

  constructor(private readonly userService: UserService) {}

  @GrpcMethod('UserProtoService', 'FindUser')
  public async findUser(request: FindUserRequest): Promise<FindUserResponse> {
    this.logger.log('findUser raw request:', JSON.stringify(request));
    const identifier = this.buildIdentifier(request);

    const user = await this.userService.fetchUser(identifier);

    return {
      user: user ?? undefined,
    };
  }

  @GrpcMethod('UserProtoService', 'CreateUser')
  public async createUser(request: CreateUserRequest): Promise<UserModel> {
    const user = await this.userService.createUser(request);

    return user;
  }

  @GrpcMethod('UserProtoService', 'GetUserRole')
  public async getUserRole(
    request: GetUserRoleRequest,
  ): Promise<GetUserRoleResponse> {
    return await this.userService.getUserRole(request);
  }

  private buildIdentifier(request: FindUserRequest): UserIdentifier {
    const { id, email, phone } = request;

    const type: IdentifierType =
      typeof request.type === 'string'
        ? IdentifierType[request.type as keyof typeof IdentifierType]
        : request.type;

    if (type === IdentifierType.ID && id) return { type: 'id', value: id };
    else if (type === IdentifierType.EMAIL && email)
      return { type: 'email', value: email };
    else if (type === IdentifierType.PHONE && phone)
      return { type: 'phone', value: phone };

    this.logger.error(`Invalid or missing identifier for type: ${type}`);
    throw new RpcException({
      code: 3,
      message: `Invalid identifier for type: ${type}`,
    });
  }
}
