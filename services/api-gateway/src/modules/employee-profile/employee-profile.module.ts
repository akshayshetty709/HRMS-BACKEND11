import { Module } from "@nestjs/common";
import { HttpModule } from "@nestjs/axios";
import { EmployeeProfileController } from "./employee-profile.controller";
import { EmployeeProfileService } from "./employee-profile.service";
import { EmployeeClient } from "src/clients/employee.client";
import { AttendanceClient } from "src/clients/attendance.client";
import { HttpClient } from "src/clients/http.client";

@Module({
    imports: [HttpModule],
    controllers: [EmployeeProfileController],
    providers: [EmployeeProfileService, EmployeeClient, AttendanceClient, HttpClient]
})

export class EmployeeProfileModule {}