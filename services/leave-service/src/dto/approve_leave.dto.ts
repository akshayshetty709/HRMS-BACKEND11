import { IsString } from "class-validator";

export class ApproveLeaveDto {
    @IsString()
    leaveRequestId!: string;

    @IsString()
    approverId!: string;
}