import { Body, Controller, Headers, Ip, Post } from '@nestjs/common';
import { AuthClientGrpc } from './auth.grpc';
import { SendOtpRequest } from './requests';
import { VerifyOtpRequest } from './requests/verify-otp.request';
import {
  SendOtpResponse,
  VerifyOtpResponse,
} from '../../../../proto/src/grpc/protobufs/auth';
import { ApiHeader, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';

@ApiTags('auth')
@Controller('auth')
export class AuthController {
  public constructor(private readonly client: AuthClientGrpc) {}

  @Post('otp')
  @ApiOperation({ summary: 'Send OTP code' })
  @ApiResponse({ status: 200, description: 'Otp send' })
  public async sendOtp(
    @Body() request: SendOtpRequest,
  ): Promise<SendOtpResponse> {
    return await this.client.sendOtp(request);
  }

  @Post('verify')
  @ApiOperation({ summary: 'Verify OTP code' })
  @ApiResponse({ status: 200, description: 'OTP verified' })
  @ApiHeader({ name: 'user-agent', required: false })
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
