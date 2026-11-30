import { IsString } from "class-validator";

export class RejectLeaveDto {
    @IsString()
    leaveRequestId!: string;

    @IsString()
    approverId!: string;

    @IsString()
    reason!: string;
}