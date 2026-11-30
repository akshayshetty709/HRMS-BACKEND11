import { IsNotEmpty, IsOptional, IsString } from "class-validator";

export class VerifyPaymentDto {
  @IsNotEmpty()
  @IsString()
  transactionId: string;

  @IsOptional()
  @IsString()
  gatewayTransactionId?: string;

  @IsOptional()
  @IsString()
  gatewayOrderId?: string;

  @IsOptional()
  @IsString()
  gatewaySignature?: string;

  @IsOptional()
  @IsString()
  paymentMethod?: string;
}
