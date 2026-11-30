import { Controller } from "@nestjs/common";
import { GrpcMethod } from "@nestjs/microservices";
import { AttendanceAndBreakService } from "src/services/attendance.service";

@Controller()

export class AttendanceGrpcController {
    constructor(
        private readonly attendanceService: AttendanceAndBreakService
    ) {}
    
    @GrpcMethod('AttendanceService', 'GetAttendanceSummary')
    async getMonthlySummary(data){
        return this.attendanceService.getMonthlySummary(
            data.employee_id,
            data.year,
            data.month
        );
    }

    // @GrpcMethod('AttendanceService', 'GetDailyAttendance')
    // async getDailyAttendance(data) {
    //     re
    // }
}