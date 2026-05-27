import { Inject, Injectable, OnModuleInit } from '@nestjs/common';
import type { ClientGrpc } from '@nestjs/microservices';
import {
  AuthProtoServiceClient,
  SendOtpRequest,
  VerifyOtpRequest,
} from '../../../../proto/src/grpc/protobufs/auth';
import { firstValueFrom } from 'rxjs';

@Injectable()
export class AuthClientGrpc implements OnModuleInit {
  private authService!: AuthProtoServiceClient;

  public constructor(
    @Inject('AUTH_PACKAGE') private readonly client: ClientGrpc,
  ) {}

  public onModuleInit() {
    this.authService =
      this.client.getService<AuthProtoServiceClient>('AuthProtoService');
  }

  public sendOtp(request: SendOtpRequest) {
    return firstValueFrom(this.authService.sendOtp(request));
  }

  public verifyOtp(request: VerifyOtpRequest) {
    return firstValueFrom(this.authService.verifyOtp(request));
  }
}
