import { Body, Controller, Delete, Get, Param, Patch, Post, Query, Req, UseGuards } from "@nestjs/common";
import { Feature } from "src/decorators/feature.decorator";
import { Permission } from "src/decorators/permission.decorator";
import { AttendanceAuditDto } from "src/dto/attendance-audit.dto";
import { BreakInDto } from "src/dto/break-in.dto";
import { BreakOutDto } from "src/dto/break-out.dto";
import { ClockInDTO } from "src/dto/clock-in.dto";
import { ClockOutDto } from "src/dto/clock-out.dto";
import { CreateLocationDto, UpdateLocationDto, AssignEmployeeLocationDto } from "src/dto/location.dto";
import { UpdatePolicyDto } from "src/dto/policy.dto";
import { EnrollFaceDto } from "src/dto/face-enrollment.dto";
import { CreateCorrectionDto, ReviewCorrectionDto } from "src/dto/correction.dto";
import { ApproveRegularizationDto } from "src/dto/regularization-approve.dto";
import { CreateRegularizationRequest } from "src/dto/regularization-req.dto";
import { JwtAuthGuard } from "src/guards/jwt_auth.guard";
import { PermissionGuard } from "src/guards/permission.guard";
import { SubscriptionGuard } from "src/guards/subscription.guard";
import { TenantGuard } from "src/guards/tenant.guard";
import { AttendanceAndBreakService } from "src/services/attendance.service";

@Controller('')
export class AttendanceController {
    constructor(private attendanceService: AttendanceAndBreakService) { }

    // =========================================================================
    // 1. CORE ATTENDANCE PUNCH & BREAK FLOWS
    // =========================================================================
    @UseGuards(JwtAuthGuard, TenantGuard, SubscriptionGuard, PermissionGuard)
    @Feature('ATTENDANCE_TRACKING')
    @Permission('attendance.create')
    @Post('clock-in')
    async clockIn(@Req() req: any, @Body() dto: ClockInDTO) {
        return this.attendanceService.clockIn(req, dto);
    }

    @UseGuards(JwtAuthGuard, TenantGuard, SubscriptionGuard, PermissionGuard)
    @Feature('ATTENDANCE_TRACKING')
    @Permission('attendance.break.in')
    @Post('break-in')
    async breakIn(@Req() req: any, @Body() dto: BreakInDto) {
        return this.attendanceService.breakIn(req, dto);
    }

    @UseGuards(JwtAuthGuard, TenantGuard, SubscriptionGuard, PermissionGuard)
    @Feature('ATTENDANCE_TRACKING')
    @Permission('attendance.break.out')
    @Post('break-out')
    async breakOut(@Req() req: any, @Body() dto: BreakOutDto) {
        return this.attendanceService.breakOut(req, dto);
    }

    @UseGuards(JwtAuthGuard, TenantGuard, SubscriptionGuard, PermissionGuard)
    @Feature('ATTENDANCE_TRACKING')
    @Permission('attendance.create')
    @Patch('clock-out')
    async clockOutPatch(@Req() req: any, @Body() dto: ClockOutDto) {
        return this.attendanceService.clockOut(req, dto);
    }

    @UseGuards(JwtAuthGuard, TenantGuard, SubscriptionGuard, PermissionGuard)
    @Feature('ATTENDANCE_TRACKING')
    @Permission('attendance.create')
    @Post('clock-out')
    async clockOutPost(@Req() req: any, @Body() dto: ClockOutDto) {
        return this.attendanceService.clockOut(req, dto);
    }

    @UseGuards(JwtAuthGuard, TenantGuard, SubscriptionGuard, PermissionGuard)
    @Feature('ATTENDANCE_TRACKING')
    @Permission('attendance.create')
    @Post('previous-session/clock-out')
    async clockOutPreviousSession(@Req() req: any, @Body() dto: any) {
        return this.attendanceService.clockOutPreviousSession(req, dto);
    }

    @UseGuards(JwtAuthGuard, TenantGuard, SubscriptionGuard, PermissionGuard)
    @Feature('ATTENDANCE_TRACKING')
    @Permission('attendance.read')
    @Get('today')
    async getToday(@Req() req: any) {
        return this.attendanceService.getTodayAttendance(req);
    }

    @UseGuards(JwtAuthGuard, TenantGuard, SubscriptionGuard, PermissionGuard)
    @Feature('ATTENDANCE_TRACKING')
    @Permission('attendance_dashboard.read')
    @Get('dashboard')
    async getDashboard(@Req() req: any) {
        return this.attendanceService.getDashboard(req);
    }

    @UseGuards(JwtAuthGuard, TenantGuard, SubscriptionGuard, PermissionGuard)
    @Feature('ATTENDANCE_TRACKING')
    @Permission('attendance.read')
    @Get('my-logs')
    async getMyLogs(@Req() req: any, @Query() query: any) {
        return this.attendanceService.getMyLogs(req, query);
    }

    @UseGuards(JwtAuthGuard, TenantGuard, SubscriptionGuard, PermissionGuard)
    @Feature('ATTENDANCE_TRACKING')
    @Permission('attendance_log.read')
    @Get('get')
    async getAllAttendances(@Req() req: any, @Query() query: any) {
        return this.attendanceService.getAllAttendances(req, query);
    }

    // =========================================================================
    // 2. GEOFENCE LOCATIONS
    // =========================================================================
    @UseGuards(JwtAuthGuard, TenantGuard, SubscriptionGuard, PermissionGuard)
    @Feature('ATTENDANCE_TRACKING')
    @Permission('attendance.create')
    @Post('locations')
    async createLocation(@Req() req: any, @Body() dto: CreateLocationDto) {
        return this.attendanceService.createLocation(req, dto);
    }

    @UseGuards(JwtAuthGuard, TenantGuard, SubscriptionGuard, PermissionGuard)
    @Feature('ATTENDANCE_TRACKING')
    @Permission('attendance.read')
    @Get('locations')
    async getLocations(@Req() req: any, @Query() query: any) {
        return this.attendanceService.getLocations(req, query);
    }

    @UseGuards(JwtAuthGuard, TenantGuard, SubscriptionGuard, PermissionGuard)
    @Feature('ATTENDANCE_TRACKING')
    @Permission('attendance.create')
    @Patch('locations/:id')
    async updateLocation(@Req() req: any, @Param('id') id: string, @Body() dto: UpdateLocationDto) {
        return this.attendanceService.updateLocation(req, id, dto);
    }

    @UseGuards(JwtAuthGuard, TenantGuard, SubscriptionGuard, PermissionGuard)
    @Feature('ATTENDANCE_TRACKING')
    @Permission('attendance.delete')
    @Delete('locations/:id')
    async deleteLocation(@Req() req: any, @Param('id') id: string) {
        return this.attendanceService.deleteLocation(req, id);
    }

    @UseGuards(JwtAuthGuard, TenantGuard, SubscriptionGuard, PermissionGuard)
    @Feature('ATTENDANCE_TRACKING')
    @Permission('attendance.create')
    @Post('locations/assign')
    async assignEmployeeLocation(@Req() req: any, @Body() dto: AssignEmployeeLocationDto) {
        return this.attendanceService.assignEmployeeLocation(req, dto);
    }

    @UseGuards(JwtAuthGuard, TenantGuard, SubscriptionGuard, PermissionGuard)
    @Feature('ATTENDANCE_TRACKING')
    @Permission('attendance.read')
    @Get('locations/employee/:employeeId')
    async getEmployeeLocations(@Req() req: any, @Param('employeeId') employeeId: string) {
        return this.attendanceService.getEmployeeLocations(req, employeeId);
    }

    // =========================================================================
    // 3. ATTENDANCE POLICIES
    // =========================================================================
    @UseGuards(JwtAuthGuard, TenantGuard, SubscriptionGuard, PermissionGuard)
    @Feature('ATTENDANCE_TRACKING')
    @Permission('attendance.read')
    @Get('policies')
    async getPolicies(@Req() req: any) {
        return this.attendanceService.getPolicy(req);
    }

    @UseGuards(JwtAuthGuard, TenantGuard, SubscriptionGuard, PermissionGuard)
    @Feature('ATTENDANCE_TRACKING')
    @Permission('attendance.read')
    @Get('policy')
    async getPolicy(@Req() req: any) {
        return this.attendanceService.getPolicy(req);
    }

    @UseGuards(JwtAuthGuard, TenantGuard, SubscriptionGuard, PermissionGuard)
    @Feature('ATTENDANCE_TRACKING')
    @Permission('attendance.create')
    @Post('policies')
    async updatePolicyPost(@Req() req: any, @Body() dto: UpdatePolicyDto) {
        return this.attendanceService.updatePolicy(req, dto);
    }

    @UseGuards(JwtAuthGuard, TenantGuard, SubscriptionGuard, PermissionGuard)
    @Feature('ATTENDANCE_TRACKING')
    @Permission('attendance.create')
    @Post('policy')
    async updatePolicySinglePost(@Req() req: any, @Body() dto: UpdatePolicyDto) {
        return this.attendanceService.updatePolicy(req, dto);
    }

    @UseGuards(JwtAuthGuard, TenantGuard, SubscriptionGuard, PermissionGuard)
    @Feature('ATTENDANCE_TRACKING')
    @Permission('attendance.create')
    @Patch('policies')
    async updatePolicyPatch(@Req() req: any, @Body() dto: UpdatePolicyDto) {
        return this.attendanceService.updatePolicy(req, dto);
    }

    @UseGuards(JwtAuthGuard, TenantGuard, SubscriptionGuard, PermissionGuard)
    @Feature('ATTENDANCE_TRACKING')
    @Permission('attendance.create')
    @Patch('policy')
    async updatePolicySinglePatch(@Req() req: any, @Body() dto: UpdatePolicyDto) {
        return this.attendanceService.updatePolicy(req, dto);
    }

    // =========================================================================
    // 4. FACE BIOMETRIC ENROLLMENT & STATUS
    // =========================================================================
    @UseGuards(JwtAuthGuard, TenantGuard, SubscriptionGuard, PermissionGuard)
    @Feature('ATTENDANCE_TRACKING')
    @Permission('attendance.create')
    @Post('face/enroll')
    async enrollFace(@Req() req: any, @Body() dto: EnrollFaceDto) {
        return this.attendanceService.enrollFace(req, dto);
    }

    @UseGuards(JwtAuthGuard, TenantGuard, SubscriptionGuard, PermissionGuard)
    @Feature('ATTENDANCE_TRACKING')
    @Permission('attendance.create')
    @Post('face/register')
    async registerFace(@Req() req: any, @Body() dto: EnrollFaceDto) {
        return this.attendanceService.enrollFace(req, dto);
    }

    @UseGuards(JwtAuthGuard, TenantGuard, SubscriptionGuard, PermissionGuard)
    @Feature('ATTENDANCE_TRACKING')
    @Permission('attendance.read')
    @Get('face/status')
    async getFaceStatus(@Req() req: any) {
        return this.attendanceService.getFaceStatus(req);
    }

    @UseGuards(JwtAuthGuard, TenantGuard, SubscriptionGuard, PermissionGuard)
    @Feature('ATTENDANCE_TRACKING')
    @Permission('attendance.create')
    @Post('face/verify')
    async verifyFace(@Req() req: any, @Body() dto: any) {
        return this.attendanceService.verifyFace(req, dto);
    }

    @UseGuards(JwtAuthGuard, TenantGuard, SubscriptionGuard, PermissionGuard)
    @Feature('ATTENDANCE_TRACKING')
    @Permission('attendance.create')
    @Post('face/revoke')
    async revokeFacePost(@Req() req: any) {
        return this.attendanceService.revokeFace(req);
    }

    @UseGuards(JwtAuthGuard, TenantGuard, SubscriptionGuard, PermissionGuard)
    @Feature('ATTENDANCE_TRACKING')
    @Permission('attendance.create')
    @Delete('face')
    async revokeFace(@Req() req: any) {
        return this.attendanceService.revokeFace(req);
    }

    // =========================================================================
    // 5. ATTENDANCE EVENTS AUDIT TRAIL & RISK MONITORING
    // =========================================================================
    @UseGuards(JwtAuthGuard, TenantGuard, SubscriptionGuard, PermissionGuard)
    @Feature('ATTENDANCE_TRACKING')
    @Permission('attendance.read')
    @Get('events/:attendanceId')
    async getAttendanceEvents(@Req() req: any, @Param('attendanceId') attendanceId: string) {
        return this.attendanceService.getAttendanceEvents(req, attendanceId);
    }

    @UseGuards(JwtAuthGuard, TenantGuard, SubscriptionGuard, PermissionGuard)
    @Feature('ATTENDANCE_TRACKING')
    @Permission('attendance_log.read')
    @Get('risk-events')
    async getRiskEvents(@Req() req: any, @Query() query: any) {
        return this.attendanceService.getRiskEvents(req, query);
    }

    // =========================================================================
    // 6. ADMIN ATTENDANCE CORRECTIONS
    // =========================================================================
    @UseGuards(JwtAuthGuard, TenantGuard, SubscriptionGuard, PermissionGuard)
    @Feature('ATTENDANCE_TRACKING')
    @Permission('attendance.create')
    @Post('corrections')
    async createCorrection(@Req() req: any, @Body() dto: CreateCorrectionDto) {
        return this.attendanceService.createCorrection(req, dto);
    }

    @UseGuards(JwtAuthGuard, TenantGuard, SubscriptionGuard, PermissionGuard)
    @Feature('ATTENDANCE_TRACKING')
    @Permission('attendance.read')
    @Get('corrections')
    async getCorrections(@Req() req: any, @Query() query: any) {
        return this.attendanceService.getCorrections(req, query);
    }

    @UseGuards(JwtAuthGuard, TenantGuard, SubscriptionGuard, PermissionGuard)
    @Feature('ATTENDANCE_TRACKING')
    @Permission('attendance_regularization.approve')
    @Post('corrections/:id/approve')
    async approveCorrection(@Req() req: any, @Param('id') id: string, @Body() dto: ReviewCorrectionDto) {
        return this.attendanceService.approveCorrection(req, id, dto);
    }

    @UseGuards(JwtAuthGuard, TenantGuard, SubscriptionGuard, PermissionGuard)
    @Feature('ATTENDANCE_TRACKING')
    @Permission('attendance_regularization.approve')
    @Post('corrections/:id/reject')
    async rejectCorrection(@Req() req: any, @Param('id') id: string, @Body() dto: ReviewCorrectionDto) {
        return this.attendanceService.rejectCorrection(req, id, dto);
    }

    // =========================================================================
    // 7. REGULARIZATION & AUDIT (Preserved Endpoints)
    // =========================================================================
    @UseGuards(JwtAuthGuard, TenantGuard, SubscriptionGuard, PermissionGuard)
    @Feature('ATTENDANCE_TRACKING')
    @Permission('attendance_request.read')
    @Get('requests')
    async getRequests(@Req() req: any, @Query() query: any) {
        return this.attendanceService.getRegularizationRequests(req, query);
    }

    @UseGuards(JwtAuthGuard, TenantGuard, SubscriptionGuard, PermissionGuard)
    @Feature('ATTENDANCE_TRACKING')
    @Permission('attendance_regularization.read')
    @Get('regularization')
    async getRegularizations(@Req() req: any, @Query() query: any) {
        return this.attendanceService.getRegularizationRequests(req, query);
    }

    @UseGuards(JwtAuthGuard, TenantGuard, SubscriptionGuard, PermissionGuard)
    @Feature('ATTENDANCE_TRACKING')
    @Permission('attendance_request.create')
    @Post('requests')
    async createRequest(@Req() req: any, @Body() dto: CreateRegularizationRequest) {
        return this.attendanceService.regularizationRequest(req, dto);
    }

    @UseGuards(JwtAuthGuard, TenantGuard, SubscriptionGuard, PermissionGuard)
    @Feature('ATTENDANCE_TRACKING')
    @Permission('attendance_regularization.create')
    @Post('regularization')
    async createRegularization(@Req() req: any, @Body() dto: CreateRegularizationRequest) {
        return this.attendanceService.regularizationRequest(req, dto);
    }

    @UseGuards(JwtAuthGuard, TenantGuard, SubscriptionGuard, PermissionGuard)
    @Feature('ATTENDANCE_TRACKING')
    @Permission('attendance_request.approve')
    @Post('requests/:id/approve')
    async approveRequest(@Req() req: any, @Param('id') id: string, @Body() dto: any) {
        return this.attendanceService.approveRegularizationRequest(req, { regularizationId: id, approve: true, remarks: dto?.remarks });
    }

    @UseGuards(JwtAuthGuard, TenantGuard, SubscriptionGuard, PermissionGuard)
    @Feature('ATTENDANCE_TRACKING')
    @Permission('attendance_request.reject')
    @Post('requests/:id/reject')
    async rejectRequest(@Req() req: any, @Param('id') id: string, @Body() dto: any) {
        return this.attendanceService.approveRegularizationRequest(req, { regularizationId: id, approve: false, remarks: dto?.remarks || dto?.reason });
    }

    @UseGuards(JwtAuthGuard, TenantGuard, SubscriptionGuard, PermissionGuard)
    @Feature('ATTENDANCE_TRACKING')
    @Permission('attendance_request.delete')
    @Delete('requests/:id')
    async deleteRequest(@Req() req: any, @Param('id') id: string) {
        return this.attendanceService.deleteRegularizationRequest(req, id);
    }

    @UseGuards(JwtAuthGuard, TenantGuard, SubscriptionGuard, PermissionGuard)
    @Feature('ATTENDANCE_TRACKING')
    @Permission('attendance_regularization.approve')
    @Post('regularization/:id/approve')
    async approveRegularizationParam(@Req() req: any, @Param('id') id: string, @Body() dto: any) {
        return this.attendanceService.approveRegularizationRequest(req, { regularizationId: id, approve: true, remarks: dto?.remarks });
    }

    @UseGuards(JwtAuthGuard, TenantGuard, SubscriptionGuard, PermissionGuard)
    @Feature('ATTENDANCE_TRACKING')
    @Permission('attendance_regularization.reject')
    @Post('regularization/:id/reject')
    async rejectRegularizationParam(@Req() req: any, @Param('id') id: string, @Body() dto: any) {
        return this.attendanceService.approveRegularizationRequest(req, { regularizationId: id, approve: false, remarks: dto?.remarks || dto?.reason });
    }

    @UseGuards(JwtAuthGuard, TenantGuard, SubscriptionGuard, PermissionGuard)
    @Feature('ATTENDANCE_TRACKING')
    @Permission('attendance_regularization.delete')
    @Delete('regularization/:id')
    async deleteRegularizationParam(@Req() req: any, @Param('id') id: string) {
        return this.attendanceService.deleteRegularizationRequest(req, id);
    }

    @UseGuards(JwtAuthGuard, TenantGuard, SubscriptionGuard, PermissionGuard)
    @Feature('ATTENDANCE_TRACKING')
    @Permission('attendance_regularization.create')
    @Post('regularization/create/:id')
    async createRequestRegularization(@Req() req: any, @Param('id') id: string, @Body() dto: CreateRegularizationRequest) {
        return this.attendanceService.regularizationRequest(req, dto, id);
    }

    @UseGuards(JwtAuthGuard, TenantGuard, SubscriptionGuard, PermissionGuard)
    @Feature('ATTENDANCE_TRACKING')
    @Permission('attendance_regularization.approve')
    @Post('regularization/approve/:id')
    async approveRequestRegularization(@Req() req: any, @Param('id') id: string, @Body() dto: ApproveRegularizationDto) {
        return this.attendanceService.approveRegularizationRequest(req, dto, id);
    }

    @UseGuards(JwtAuthGuard, TenantGuard, SubscriptionGuard, PermissionGuard)
    @Feature('ATTENDANCE_TRACKING')
    @Permission('attendance_log.read')
    @Post('audit-logs')
    async attendanceAuditLogs(@Req() req: any, @Body() dto: AttendanceAuditDto) {
        return this.attendanceService.attendanceAuditLogs(req, dto);
    }

    @UseGuards(JwtAuthGuard, TenantGuard, SubscriptionGuard, PermissionGuard)
    @Feature('ATTENDANCE_TRACKING')
    @Permission('attendance.read')
    @Get('monthly-summary')
    async getMonthlySummary(
        @Req() req: any,
        @Query('employeeId') employeeId: string,
        @Query('startDate') startDate: string,
        @Query('endDate') endDate: string,
        @Query('month') month: string,
        @Query('year') year: string
    ) {
        const empId = employeeId || req.user?.employee_id || req.user?.sub;
        return this.attendanceService.getMonthlyAttendanceSummary(req, empId, startDate, endDate, month, year);
    }

    @UseGuards(JwtAuthGuard, TenantGuard, SubscriptionGuard, PermissionGuard)
    @Feature('ATTENDANCE_TRACKING')
    @Permission('attendance.read')
    @Get('summary/:employeeId')
    async getSummaryByEmployee(
        @Req() req: any,
        @Param('employeeId') employeeId: string,
        @Query('startDate') startDate: string,
        @Query('endDate') endDate: string,
        @Query('month') month: string,
        @Query('year') year: string
    ) {
        return this.attendanceService.getMonthlyAttendanceSummary(req, employeeId, startDate, endDate, month, year);
    }

    @UseGuards(JwtAuthGuard, TenantGuard, SubscriptionGuard, PermissionGuard)
    @Feature('ATTENDANCE_TRACKING')
    @Permission('attendance.read')
    @Get(':id')
    async getEmployeeAttendances(@Req() req: any, @Param('id') id: string, @Query() query: any) {
        return this.attendanceService.getEmployeeAttendanceMonth(req, id, query);
    }
}