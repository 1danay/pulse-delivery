import {
  IsEnum,
  IsNumber,
  IsOptional,
  IsString,
  IsStrongPassword,
  Length,
} from 'class-validator';
import { IdentifierType } from './send-otp.request';

export class VerifyOtpRequest {
  @IsOptional()
  @IsString()
  phone?: string;

  @IsOptional()
  @IsString()
  email?: string;

  @IsNumber()
  @Length(6, 6)
  code: number;

  @IsString()
  @IsStrongPassword()
  password: string;

  @IsEnum(IdentifierType)
  type: IdentifierType;

  @IsOptional()
  @IsString()
  username?: string;
}
