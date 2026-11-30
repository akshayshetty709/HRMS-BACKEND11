import { IsEnum, IsJSON, IsString, IsUUID } from "class-validator";
import { AuditAction, AuditSource } from "src/entities/attendance.audit.logs.entity";

export class AttendanceAuditDto {
    @IsUUID()
    attendanceId: string;

    @IsString()
    employeeId: string;

    @IsEnum(AuditAction)
    action: AuditAction;

    @IsJSON()
    oldValue?: any;
    
    @IsJSON()
    newValue?: any;

    @IsString()
    performedBy: string;

    @IsEnum(AuditSource)
    source: AuditSource
}