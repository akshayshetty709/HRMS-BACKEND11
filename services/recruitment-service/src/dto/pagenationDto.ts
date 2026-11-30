import { IsNumberString, IsOptional } from 'class-validator';

export class PagenationDto {
  @IsOptional()
  @IsNumberString()
  page: number;

  @IsOptional()
  @IsNumberString()
  limit: number;
}
