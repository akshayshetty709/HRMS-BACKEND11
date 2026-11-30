import { Controller, Get, Param, Query, Req } from "@nestjs/common";
import { EmployeeProfileService } from "./employee-profile.service";

@Controller('api/bff/employee-profile')
export class EmployeeProfileController {
    constructor (
        private employeeProfileService: EmployeeProfileService
    ){}

    @Get(':employeeId')
    getEmployee (
        @Param('employeeId') employeeId: string, 
        @Query('month') month: string, 
        @Query('year') year: string, 
        @Req() req
    ) {
        return this.employeeProfileService.getEmployeeProfile(
            employeeId,
            { month, year },
            {
                authorization: req.headers.authorization,
                "x-tenant": req.headers["x-tenant"]
            }
        )
    }
}