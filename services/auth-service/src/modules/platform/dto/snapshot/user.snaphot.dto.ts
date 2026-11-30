import { IsString } from "class-validator";

export class createUserSnapShotDto {
    @IsString()
    employee_id!: string;

    @IsString()
    first_name!: string;
    
    @IsString()
    last_name!: string;

    @IsString()
    email!: string;

    @IsString()
    phone!: string;

    @IsString()
    role!: string;

    @IsString()
    department!: string;

    @IsString()
    designation!: string;

    @IsString()
    employeeId!: string;
}