import { IdentifierType } from '@/shared/enums';
import {
  IsEmail,
  IsEnum,
  IsOptional,
  IsPhoneNumber,
  IsString,
} from 'class-validator';

export class SendOtpRequest {
  @IsEnum(IdentifierType)
  public type: IdentifierType;

  @IsString()
  @IsPhoneNumber()
  @IsOptional()
  public phone: string;

  @IsString()
  @IsEmail()
  @IsOptional()
  public email: string;
}
