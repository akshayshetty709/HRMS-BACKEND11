import { Body, Controller, Delete, Get, Param, Patch, Post, Put, Query, Req, UseGuards } from "@nestjs/common";
import { Permission } from "src/middlewares/decorators/permission.decorator";
import { JwtAuthGuard } from "src/middlewares/jwt-auth.guard";
import { PermissionGuard } from "src/middlewares/permission.guard.service";
import { TenantGuard } from "src/middlewares/tenant.guard";
import { RequestService } from "../services/request.service";
import { 
    CreateShiftRequestDto, UpdateShiftRequestDto, UpdateShiftRequestStatusDto, 
    CreateWorkTypeRequestDto, UpdateWorkTypeRequestStatusDto 
} from "../dto/request.dto";

@Controller()
@UseGuards(JwtAuthGuard, TenantGuard, PermissionGuard)
export class RequestController {
    constructor(
        private readonly requestService: RequestService
    ) {}

    // --- SHIFT REQUEST ENDPOINTS ---

    @Permission('shift_request.create')
    @Post('shift-request')
    async createShiftRequest(@Req() req: any, @Body() dto: CreateShiftRequestDto) {
        return this.requestService.createShiftRequest(req, dto);
    }

    @Permission('shift_request.create')
    @Post('requests')
    async createShiftRequestAlias(@Req() req: any, @Body() dto: CreateShiftRequestDto) {
        return this.requestService.createShiftRequest(req, dto);
    }

    @Permission('shift_request.read')
    @Get('shift-request')
    async listShiftRequests(@Req() req: any, @Query() query?: any) {
        return this.requestService.listShiftRequests(req, query);
    }

    @Permission('shift_request.read')
    @Get('requests')
    async listShiftRequestsAlias(@Req() req: any, @Query() query?: any) {
        return this.requestService.listShiftRequests(req, query);
    }

    @Permission('shift_request.read')
    @Get('requests/:id')
    async getShiftRequestById(@Req() req: any, @Param('id') id: string) {
        return this.requestService.getShiftRequestById(req, id);
    }

    @Permission('shift_request.update')
    @Put('requests/:id')
    async updateShiftRequest(@Req() req: any, @Param('id') id: string, @Body() dto: UpdateShiftRequestDto) {
        return this.requestService.updateShiftRequest(req, id, dto);
    }

    @Permission('shift_request.update')
    @Put('shift-request/:id')
    async updateShiftRequestAlias(@Req() req: any, @Param('id') id: string, @Body() dto: UpdateShiftRequestDto) {
        return this.requestService.updateShiftRequest(req, id, dto);
    }

    @Permission('shift_request.approve')
    @Post('requests/:id/approve')
    async approveShiftRequestDirect(@Req() req: any, @Param('id') id: string) {
        return this.requestService.updateShiftRequestStatus(req, id, { status: 'Approved' });
    }

    @Permission('shift_request.approve')
    @Post('requests/:id/reject')
    async rejectShiftRequestDirect(@Req() req: any, @Param('id') id: string, @Body('reason') reason?: string) {
        return this.requestService.updateShiftRequestStatus(req, id, { status: 'Rejected', reason });
    }

    @Permission('shift_request.approve')
    @Patch('shift-request/:id/status')
    async updateShiftRequestStatus(
        @Req() req: any, 
        @Param('id') id: string, 
        @Body() dto: UpdateShiftRequestStatusDto
    ) {
        return this.requestService.updateShiftRequestStatus(req, id, dto);
    }

    @Permission('shift_request.approve')
    @Patch('requests/:id/status')
    async updateShiftRequestStatusAlias(
        @Req() req: any, 
        @Param('id') id: string, 
        @Body() dto: UpdateShiftRequestStatusDto
    ) {
        return this.requestService.updateShiftRequestStatus(req, id, dto);
    }

    @Permission('shift_request.approve')
    @Post('requests/bulk-approve')
    async bulkApproveRequests(@Req() req: any, @Body('ids') ids: string[]) {
        return this.requestService.bulkApproveRequests(req, ids);
    }

    @Permission('shift_request.approve')
    @Post('requests/bulk-reject')
    async bulkRejectRequests(@Req() req: any, @Body() body: { ids: string[]; reason?: string }) {
        return this.requestService.bulkRejectRequests(req, body?.ids, body?.reason);
    }

    @Permission('shift_request.delete')
    @Delete('shift-request/:id')
    async deleteShiftRequest(@Req() req: any, @Param('id') id: string) {
        return this.requestService.deleteShiftRequest(req, id);
    }

    @Permission('shift_request.delete')
    @Delete('requests/:id')
    async deleteShiftRequestAlias(@Req() req: any, @Param('id') id: string) {
        return this.requestService.deleteShiftRequest(req, id);
    }

    // --- WORK TYPE REQUEST ENDPOINTS ---

    @Permission('shift_request.create')
    @Post('work-type-request')
    async createWorkTypeRequest(@Req() req: any, @Body() dto: CreateWorkTypeRequestDto) {
        return this.requestService.createWorkTypeRequest(req, dto);
    }

    @Permission('shift_request.read')
    @Get('work-type-request')
    async listWorkTypeRequests(@Req() req: any, @Query() query?: any) {
        return this.requestService.listWorkTypeRequests(req, query);
    }

    @Permission('shift_request.approve')
    @Patch('work-type-request/:id/status')
    async updateWorkTypeRequestStatus(
        @Req() req: any, 
        @Param('id') id: string, 
        @Body() dto: UpdateWorkTypeRequestStatusDto
    ) {
        return this.requestService.updateWorkTypeRequestStatus(req, id, dto);
    }

    @Permission('shift_request.delete')
    @Delete('work-type-request/:id')
    async deleteWorkTypeRequest(@Req() req: any, @Param('id') id: string) {
        return this.requestService.deleteWorkTypeRequest(req, id);
    }
}
