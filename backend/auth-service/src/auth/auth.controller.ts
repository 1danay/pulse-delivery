import { Controller } from '@nestjs/common';
import { AuthService } from './auth.service';
import { GrpcMethod } from '@nestjs/microservices';
import {
  SendOtpRequest,
  SendOtpResponse,
  VerifyOtpRequest,
  VerifyOtpResponse,
} from '../../../proto/src/grpc/protobufs/auth';

@Controller()
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @GrpcMethod('AuthProtoService', 'SendOtp')
  public async sendOtp(request: SendOtpRequest): Promise<SendOtpResponse> {
    return await this.authService.sendOtp(request);
  }

  @GrpcMethod('AuthProtoService', 'VerifyOtp')
  public async verifyOtp(
    request: VerifyOtpRequest,
  ): Promise<VerifyOtpResponse> {
    return await this.authService.verifyOtp(request);
  }
}
