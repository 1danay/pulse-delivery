import { Body, Controller, Headers, Ip, Post } from '@nestjs/common';
import { AuthClientGrpc } from './auth.grpc';
import { SendOtpRequest } from './requests';
import { VerifyOtpRequest } from './requests/verify-otp.request';
import {
  SendOtpResponse,
  VerifyOtpResponse,
} from '../../../../proto/src/grpc/protobufs/auth';

@Controller('auth')
export class AuthController {
  public constructor(private readonly client: AuthClientGrpc) {}

  @Post('otp')
  public async sendOtp(
    @Body() request: SendOtpRequest,
  ): Promise<SendOtpResponse> {
    return await this.client.sendOtp(request);
  }

  @Post('verify')
  public async verifyOtp(
    @Body() request: VerifyOtpRequest,
    @Headers('user-agent') userAgent: string,
    @Ip()
    userIp: string,
  ): Promise<VerifyOtpResponse> {
    return await this.client.verifyOtp({
      ...request,
      userAgent,
      userIp,
    });
  }
}
