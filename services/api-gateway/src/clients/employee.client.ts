import { Injectable } from "@nestjs/common";
import { HttpClient } from "./http.client";

@Injectable()
export class EmployeeClient {
    constructor(
        private readonly httpClient: HttpClient
    ) { }

    async getEmployee(employeeId: string, headers: any) {
        return this.httpClient.get(
            `http://hrms_employee_service:3001/${employeeId}`,
            headers
        )
    }
}