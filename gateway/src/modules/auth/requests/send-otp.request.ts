import { IsEnum, IsOptional, IsString } from 'class-validator';

export enum IdentifierType {
  ID,
  EMAIL,
  PHONE,
}

export class SendOtpRequest {
  @IsEnum(IdentifierType)
  type: IdentifierType;

  @IsOptional()
  @IsString()
  phone?: string;

  @IsOptional()
  @IsString()
  email?: string;
}
