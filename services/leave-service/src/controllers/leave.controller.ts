import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Put,
  Query,
  Req,
  UseGuards,
} from "@nestjs/common";
import { Feature } from "../middlewares/decorators/feature.decorator";
import { Permission } from "../middlewares/decorators/permission.decorator";
import { JwtAuthGuard } from "../middlewares/jwt-auth.guard";
import { PermissionGuard } from "../middlewares/permission.guard.service";
import { SubscriptionGuard } from "../middlewares/subscription.guard";
import { TenantGuard } from "../middlewares/tenant.guard";
import { LeaveService } from "../services/leave.service";

@Controller("")
@UseGuards(JwtAuthGuard, TenantGuard, SubscriptionGuard, PermissionGuard)
@Feature("LEAVE")
export class LeaveController {
  constructor(private readonly leaveService: LeaveService) {}

  // --- LEAVE REQUESTS ---

  @Get("requests")
  @Permission("leave.read")
  async getLeaveRequests(@Req() req: any, @Query() query: any) {
    return this.leaveService.getLeaveRequests(req, query);
  }

  @Get("my-requests")
  @Permission("leave.read")
  async getMyLeaveRequests(@Req() req: any, @Query() query: any) {
    return this.leaveService.getMyLeaveRequests(req, query);
  }

  @Get("stats")
  @Permission("leave.read")
  async getLeaveStats(@Req() req: any) {
    return this.leaveService.getLeaveStats(req);
  }

  @Get("dashboard")
  @Permission("leave.read")
  async getLeaveDashboard(@Req() req: any) {
    return this.leaveService.getLeaveStats(req);
  }

  @Post("apply")
  @Permission("leave.create")
  async applyLeave(@Req() req: any, @Body() dto: any) {
    return this.leaveService.applyLeave(req, dto);
  }

  @Put("requests/:id")
  @Permission("leave.update")
  async updateLeave(
    @Req() req: any,
    @Param("id") id: string,
    @Body() dto: any
  ) {
    return this.leaveService.updateLeave(req, id, dto);
  }

  @Post("requests/:id/approve")
  @Permission("leave.approve")
  async approveLeave(@Req() req: any, @Param("id") id: string) {
    return this.leaveService.approveLeave(req, id);
  }

  @Post("requests/:id/reject")
  @Permission("leave.reject")
  async rejectLeave(
    @Req() req: any,
    @Param("id") id: string,
    @Body() dto: { reason: string }
  ) {
    return this.leaveService.rejectLeave(req, id, dto);
  }

  @Post("requests/:id/cancel")
  @Permission("leave.cancel")
  async cancelLeave(@Req() req: any, @Param("id") id: string) {
    return this.leaveService.cancelLeave(req, id);
  }

  @Delete("requests/:id")
  @Permission("leave.delete")
  async deleteLeave(@Req() req: any, @Param("id") id: string) {
    return this.leaveService.deleteLeave(req, id);
  }

  @Post("bulk-approve")
  @Permission("leave.approve")
  async bulkApprove(@Req() req: any, @Body() body: { ids: string[] }) {
    return this.leaveService.bulkApprove(req, body.ids || []);
  }

  @Post("bulk-reject")
  @Permission("leave.reject")
  async bulkReject(
    @Req() req: any,
    @Body() body: { ids: string[]; reason: string }
  ) {
    return this.leaveService.bulkReject(req, body.ids || [], body.reason);
  }

  @Post("bulk-delete")
  @Permission("leave.delete")
  async bulkDelete(@Req() req: any, @Body() body: { ids: string[] }) {
    return this.leaveService.bulkDelete(req, body.ids || []);
  }

  // --- LEAVE BALANCES ---

  @Get("balances")
  @Permission("leave_balance.read")
  async getLeaveBalances(@Req() req: any, @Query() query: any) {
    return this.leaveService.getLeaveBalances(req, query);
  }

  @Post("balances")
  @Permission("leave_balance.create")
  async assignLeaveBalance(@Req() req: any, @Body() dto: any) {
    return this.leaveService.assignLeaveBalance(req, dto);
  }

  @Patch("balances/:id")
  @Permission("leave_balance.update")
  async updateLeaveBalance(
    @Req() req: any,
    @Param("id") id: string,
    @Body() dto: any
  ) {
    return this.leaveService.updateLeaveBalance(req, id, dto);
  }

  @Delete("balances/:id")
  @Permission("leave_balance.delete")
  async deleteLeaveBalance(@Req() req: any, @Param("id") id: string) {
    return this.leaveService.deleteLeaveBalance(req, id);
  }

  // --- PUBLIC HOLIDAYS & COUNTRY SUGGESTIONS ---

  @Get("holidays")
  @Permission("holiday.read")
  async getPublicHolidays(@Req() req: any, @Query() query: any) {
    return this.leaveService.getPublicHolidays(req, query);
  }

  @Get("holidays/country-suggestions")
  @Permission("holiday.read")
  async getCountryHolidaySuggestions(@Req() req: any, @Query() query: { country?: string; year?: number }) {
    return this.leaveService.getCountryHolidaySuggestions(query.country || "US", Number(query.year || new Date().getFullYear()));
  }

  @Post("holidays/import-country-holidays")
  @Permission("holiday.create")
  async importCountryHolidays(@Req() req: any, @Body() dto: { holidays: any[]; country?: string }) {
    return this.leaveService.importCountryHolidays(req, dto.holidays, dto.country);
  }

  @Post("holidays")
  @Permission("holiday.create")
  async createPublicHoliday(@Req() req: any, @Body() dto: any) {
    return this.leaveService.createPublicHoliday(req, dto);
  }

  @Patch("holidays/:id")
  @Permission("holiday.update")
  async updatePublicHoliday(
    @Req() req: any,
    @Param("id") id: string,
    @Body() dto: any
  ) {
    return this.leaveService.updatePublicHoliday(req, id, dto);
  }

  @Delete("holidays/:id")
  @Permission("holiday.delete")
  async deletePublicHoliday(@Req() req: any, @Param("id") id: string) {
    return this.leaveService.deletePublicHoliday(req, id);
  }

  // --- RESTRICTED LEAVE PERIODS ---

  @Get("restricted-periods")
  @Permission("restricted_leave.read")
  async getRestrictedPeriods(@Req() req: any, @Query() query: any) {
    return this.leaveService.getRestrictedPeriods(req, query);
  }

  @Post("restricted-periods")
  @Permission("restricted_leave.create")
  async createRestrictedPeriod(@Req() req: any, @Body() dto: any) {
    return this.leaveService.createRestrictedPeriod(req, dto);
  }

  @Patch("restricted-periods/:id")
  @Permission("restricted_leave.update")
  async updateRestrictedPeriod(
    @Req() req: any,
    @Param("id") id: string,
    @Body() dto: any
  ) {
    return this.leaveService.updateRestrictedPeriod(req, id, dto);
  }

  @Delete("restricted-periods/:id")
  @Permission("restricted_leave.delete")
  async deleteRestrictedPeriod(@Req() req: any, @Param("id") id: string) {
    return this.leaveService.deleteRestrictedPeriod(req, id);
  }

  // --- LEAVE TYPES ---

  @Get("types")
  @Permission("leave.read")
  async getLeaveTypes(@Req() req: any, @Query() query: any) {
    return this.leaveService.getLeaveTypes(req, query);
  }

  @Post("types")
  @Permission("leave_type.create")
  async createLeaveType(@Req() req: any, @Body() dto: any) {
    return this.leaveService.createLeaveType(req, dto);
  }

  @Patch("types/:id")
  @Permission("leave_type.update")
  async updateLeaveType(
    @Req() req: any,
    @Param("id") id: string,
    @Body() dto: any
  ) {
    return this.leaveService.updateLeaveType(req, id, dto);
  }

  @Delete("types/:id")
  @Permission("leave_type.delete")
  async deleteLeaveType(@Req() req: any, @Param("id") id: string) {
    return this.leaveService.deleteLeaveType(req, id);
  }

  // --- LEAVE POLICIES ---

  @Get("policies")
  @Permission("leave_policy.read")
  async getLeavePolicies(@Req() req: any, @Query() query: any) {
    return this.leaveService.getLeavePolicies(req, query);
  }

  @Post("policies")
  @Permission("leave_policy.create")
  async createLeavePolicy(@Req() req: any, @Body() dto: any) {
    return this.leaveService.createLeavePolicy(req, dto);
  }

  @Patch("policies/:id")
  @Permission("leave_policy.update")
  async updateLeavePolicy(
    @Req() req: any,
    @Param("id") id: string,
    @Body() dto: any
  ) {
    return this.leaveService.updateLeavePolicy(req, id, dto);
  }

  @Delete("policies/:id")
  @Permission("leave_policy.delete")
  async deleteLeavePolicy(@Req() req: any, @Param("id") id: string) {
    return this.leaveService.deleteLeavePolicy(req, id);
  }

  // --- APPROVAL RULES ---

  @Get("approval-rules")
  @Permission("leave_approval_rule.read")
  async getApprovalRules(@Req() req: any, @Query() query: any) {
    return this.leaveService.getApprovalRules(req, query);
  }

  @Post("approval-rules")
  @Permission("leave_approval_rule.create")
  async createApprovalRule(@Req() req: any, @Body() dto: any) {
    return this.leaveService.createApprovalRule(req, dto);
  }

  @Patch("approval-rules/:id")
  @Permission("leave_approval_rule.update")
  async updateApprovalRule(
    @Req() req: any,
    @Param("id") id: string,
    @Body() dto: any
  ) {
    return this.leaveService.updateApprovalRule(req, id, dto);
  }

  @Delete("approval-rules/:id")
  @Permission("leave_approval_rule.delete")
  async deleteApprovalRule(@Req() req: any, @Param("id") id: string) {
    return this.leaveService.deleteApprovalRule(req, id);
  }
}
