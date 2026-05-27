import { IdentifierType } from '@/shared/enums';
import {
  IsEmail,
  IsEnum,
  IsInt,
  IsIP,
  IsNotEmpty,
  IsNumberString,
  IsOptional,
  IsPhoneNumber,
  IsString,
  Length,
} from 'class-validator';

export class VerifyOtpRequest {
  @IsString()
  @IsPhoneNumber()
  @IsOptional()
  public phone: string;

  @IsString()
  @IsEmail()
  @IsOptional()
  public email: string;

  @IsInt()
  @IsNumberString()
  @IsNotEmpty()
  @Length(6, 6)
  public code: number;

  @IsString()
  @IsNotEmpty()
  public password: string;

  @IsEnum(IdentifierType)
  @IsNotEmpty()
  public type: IdentifierType;

  @IsString()
  @IsOptional()
  username: string;

  @IsString()
  @IsNotEmpty()
  userAgent: string;

  @IsIP()
  @IsOptional()
  userId: string;
}
