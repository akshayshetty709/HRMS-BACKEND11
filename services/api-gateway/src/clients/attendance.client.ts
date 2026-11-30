import { Injectable } from "@nestjs/common";
import { HttpClient } from "./http.client";

@Injectable()
export class AttendanceClient {
    constructor(
        private readonly httpClient: HttpClient
    ) { }

    async getAttendance(employeeId: string, query: { month?: string; year?: string }, headers: any) {
        let url = `http://hrms_attendance_service:3002/${employeeId}`;
        const queryParams: string[] = [];
        if (query?.month) queryParams.push(`month=${query.month}`);
        if (query?.year) queryParams.push(`year=${query.year}`);
        if (queryParams.length > 0) {
            url += `?${queryParams.join('&')}`;
        }
        return this.httpClient.get(url, headers);
    }
}
