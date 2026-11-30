import { Injectable } from "@nestjs/common";
import { EmployeeClient } from "src/clients/employee.client";
import { AttendanceClient } from "src/clients/attendance.client";

@Injectable()
export class EmployeeProfileService {
    constructor (
        private employeeClient: EmployeeClient,
        private attendanceClient: AttendanceClient
    ){}

    async getEmployeeProfile (employeeId: string, query: { month?: string, year?: string }, headers: any) {
        const [
            employeeRes,
            attendanceRes,
        ] = await Promise.allSettled([
            this.employeeClient.getEmployee(employeeId, headers),
            this.attendanceClient.getAttendance(employeeId, query, headers)
        ])

        const employee = employeeRes.status === "fulfilled" ? employeeRes.value?.data : null;
        const attendance = attendanceRes.status === "fulfilled" ? attendanceRes.value?.data : null;

        return {
            success: true,
            employee,
            attendance
        }
    }
}