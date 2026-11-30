import { IsEmail, IsOptional, IsString } from "class-validator";

export class CreateReferralDto {
  @IsOptional()
  @IsString()
  referrer_id?: string;

  @IsOptional()
  @IsString()
  referrer_name?: string;

  @IsString()
  candidate_name!: string;

  @IsEmail()
  candidate_email!: string;

  @IsOptional()
  @IsString()
  candidate_phone?: string;

  @IsString()
  job_title!: string;

  @IsOptional()
  @IsString()
  department?: string;

  @IsOptional()
  @IsString()
  experience?: string;

  @IsOptional()
  @IsString()
  resume_url?: string;

  @IsOptional()
  @IsString()
  bonus_amount?: string;

  @IsOptional()
  @IsString()
  notes?: string;
}

export class UpdateReferralStatusDto {
  @IsString()
  status!: string;

  @IsOptional()
  @IsString()
  bonus_amount?: string;

  @IsOptional()
  @IsString()
  notes?: string;
}
