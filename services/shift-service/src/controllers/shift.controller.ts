import { Body, Controller, Delete, Get, Param, Patch, Post, Put, Req, UseGuards } from "@nestjs/common";
import { createShiftDto, employeeShiftAssignDto, shiftWeeklyOffDto, unassignShiftDto, updateShiftDto } from "src/dto/shift.dto";
import { Feature } from "src/middlewares/decorators/feature.decorator";
import { Permission } from "src/middlewares/decorators/permission.decorator";
import { JwtAuthGuard } from "src/middlewares/jwt-auth.guard";
import { PermissionGuard } from "src/middlewares/permission.guard.service";
import { SubscriptionGuard } from "src/middlewares/subscription.guard";
import { TenantGuard } from "src/middlewares/tenant.guard";
import { ShiftService } from "src/services/shift.service";

@Controller()
export class ShiftController {
    constructor(
        private shiftService: ShiftService
    ) { }

    @Post('create')
    @UseGuards(JwtAuthGuard, TenantGuard, SubscriptionGuard, PermissionGuard)
    @Feature('SHIFT_MANAGEMENT')
    @Permission('shift.create')
    async createShift(@Req() req: any, @Body() dto: createShiftDto) {
        return this.shiftService.CreateShift(req, dto);
    }

    @Put('update/:id')
    @UseGuards(JwtAuthGuard, TenantGuard, SubscriptionGuard, PermissionGuard)
    @Feature('SHIFT_MANAGEMENT')
    @Permission('shift.update')
    async updateShift(@Req() req: any, @Param('id') id: string, @Body() dto: updateShiftDto) {
        return this.shiftService.UpdateShift(req, id, dto);
    }

    @Patch(':id')
    @UseGuards(JwtAuthGuard, TenantGuard, SubscriptionGuard, PermissionGuard)
    @Feature('SHIFT_MANAGEMENT')
    @Permission('shift.update')
    async patchShift(@Req() req: any, @Param('id') id: string, @Body() dto: updateShiftDto) {
        return this.shiftService.UpdateShift(req, id, dto);
    }

    @Delete('delete/:id')
    @UseGuards(JwtAuthGuard, TenantGuard, SubscriptionGuard, PermissionGuard)
    @Feature('SHIFT_MANAGEMENT')
    @Permission('shift.delete')
    async deleteShift(@Req() req: any, @Param('id') id: string) {
        return this.shiftService.DeleteShift(req, id);
    }

    @Delete(':id')
    @UseGuards(JwtAuthGuard, TenantGuard, SubscriptionGuard, PermissionGuard)
    @Feature('SHIFT_MANAGEMENT')
    @Permission('shift.delete')
    async deleteShiftDirect(@Req() req: any, @Param('id') id: string) {
        return this.shiftService.DeleteShift(req, id);
    }

    @Post('assign-shift')
    @UseGuards(JwtAuthGuard, TenantGuard, SubscriptionGuard, PermissionGuard)
    @Feature('SHIFT_MANAGEMENT')
    @Permission('shift.assign')
    async assignShift(@Req() req: any, @Body() dto: employeeShiftAssignDto) {
        return this.shiftService.EmployeeShiftAssign(req, dto);
    }

    @Post('unassign-shift')
    @UseGuards(JwtAuthGuard, TenantGuard, SubscriptionGuard, PermissionGuard)
    @Feature('SHIFT_MANAGEMENT')
    @Permission('shift.assign')
    async unassignShift(@Req() req: any, @Body() dto: unassignShiftDto) {
        return this.shiftService.UnassignShift(req, dto);
    }

    @Post('weekly-off')
    @UseGuards(JwtAuthGuard, TenantGuard, SubscriptionGuard, PermissionGuard)
    @Feature('SHIFT_MANAGEMENT')
    @Permission('shift.create')
    async weeklyOff(@Req() req: any, @Body() dto: shiftWeeklyOffDto) {
        return this.shiftService.shiftWeeklyOff(req, dto);
    }

    @Get('/get')
    @UseGuards(JwtAuthGuard, TenantGuard, SubscriptionGuard, PermissionGuard)
    @Feature('SHIFT_MANAGEMENT')
    @Permission('shift.read')
    async getAllShifts(@Req() req: any) {
        return this.shiftService.getALLShifts(req);
    }

    @Get('assigned-shifts')
    @UseGuards(JwtAuthGuard, TenantGuard, SubscriptionGuard, PermissionGuard)
    @Feature('SHIFT_MANAGEMENT')
    @Permission('shift.read')
    async getAssignedShifts(@Req() req: any) {
        return this.shiftService.getAssignedShifts(req);
    }

    @Get('today-shifts')
    @UseGuards(JwtAuthGuard, TenantGuard, SubscriptionGuard, PermissionGuard)
    @Feature('SHIFT_MANAGEMENT')
    @Permission('shift.read')
    async getTodayShifts(@Req() req: any) {
        return this.shiftService.getTodayShifts(req);
    }

    @Get('roster')
    @UseGuards(JwtAuthGuard, TenantGuard, SubscriptionGuard, PermissionGuard)
    @Feature('SHIFT_MANAGEMENT')
    @Permission('shift.read')
    async getRoster(@Req() req: any) {
        return this.shiftService.getRoster(req, req.query);
    }

    @Get('dashboard')
    @UseGuards(JwtAuthGuard, TenantGuard, SubscriptionGuard, PermissionGuard)
    @Feature('SHIFT_MANAGEMENT')
    @Permission('shift.read')
    async getDashboard(@Req() req: any) {
        return this.shiftService.getDashboard(req);
    }
}