import { IsDateString, IsEnum, IsString, IsUUID } from "class-validator";
import { LeaveSource, LeaveTransactionType } from "src/entities/leave_transactions.entity";

export class ApplyLeaveDto {
    @IsUUID()
    employeeId!: string;

    @IsDateString()
    fromDate!: Date;

    @IsDateString()
    toDate!: Date;

    @IsString()
    reason!: string;

    @IsUUID()
    leaveTypeId!: string;

    @IsEnum(LeaveTransactionType)
    transactionType!: LeaveTransactionType;

    @IsEnum(LeaveSource)
    leaveSource!: LeaveSource;
}