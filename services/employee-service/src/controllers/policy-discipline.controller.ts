import { Controller, Get, Post, Patch, Delete, Body, Param, Query, Req, UseGuards } from "@nestjs/common";
import { PolicyDisciplineService } from "../services/policy-discipline.service";
import { CreatePolicyDto, UpdatePolicyDto } from "../dto/policy.dto";
import { CreateDisciplinaryActionTypeDto, UpdateDisciplinaryActionTypeDto, CreateDisciplinaryActionDto, UpdateDisciplinaryActionDto } from "../dto/disciplinary.dto";
import { JwtAuthGuard } from "src/middlewares/jwt-auth.guard";
import { TenantGuard } from "src/middlewares/tenant.guard";

@Controller('')
@UseGuards(JwtAuthGuard, TenantGuard)
export class PolicyDisciplineController {
  constructor(private readonly service: PolicyDisciplineService) {}

  // ==========================================
  // POLICY ENDPOINTS
  // ==========================================
  @Post('policy')
  createPolicy(@Req() req: any, @Body() dto: CreatePolicyDto) {
    return this.service.createPolicy(req, dto);
  }

  @Patch('policy/:id')
  updatePolicy(@Req() req: any, @Param('id') id: string, @Body() dto: UpdatePolicyDto) {
    return this.service.updatePolicy(req, id, dto);
  }

  @Delete('policy/:id')
  deletePolicy(@Req() req: any, @Param('id') id: string) {
    return this.service.deletePolicy(req, id);
  }

  @Get('policy')
  getAllPolicies(@Req() req: any, @Query('search') search?: string) {
    return this.service.getAllPolicies(req, search);
  }

  // ==========================================
  // DISCIPLINARY TYPE ENDPOINTS
  // ==========================================
  @Post('disciplinary-type')
  createDisciplinaryType(@Req() req: any, @Body() dto: CreateDisciplinaryActionTypeDto) {
    return this.service.createDisciplinaryType(req, dto);
  }

  @Patch('disciplinary-type/:id')
  updateDisciplinaryType(@Req() req: any, @Param('id') id: string, @Body() dto: UpdateDisciplinaryActionTypeDto) {
    return this.service.updateDisciplinaryType(req, id, dto);
  }

  @Delete('disciplinary-type/:id')
  deleteDisciplinaryType(@Req() req: any, @Param('id') id: string) {
    return this.service.deleteDisciplinaryType(req, id);
  }

  @Get('disciplinary-type')
  getAllDisciplinaryTypes(@Req() req: any, @Query('search') search?: string) {
    return this.service.getAllDisciplinaryTypes(req, search);
  }

  // ==========================================
  // DISCIPLINARY ACTION ENDPOINTS
  // ==========================================
  @Post('disciplinary-action')
  createDisciplinaryAction(@Req() req: any, @Body() dto: CreateDisciplinaryActionDto) {
    return this.service.createDisciplinaryAction(req, dto);
  }

  @Patch('disciplinary-action/:id')
  updateDisciplinaryAction(@Req() req: any, @Param('id') id: string, @Body() dto: UpdateDisciplinaryActionDto) {
    return this.service.updateDisciplinaryAction(req, id, dto);
  }

  @Delete('disciplinary-action/:id')
  deleteDisciplinaryAction(@Req() req: any, @Param('id') id: string) {
    return this.service.deleteDisciplinaryAction(req, id);
  }

  @Get('disciplinary-action')
  getAllDisciplinaryActions(
    @Req() req: any,
    @Query('search') search?: string,
    @Query('filterType') filterType?: string,
    @Query('filterEmployee') filterEmployee?: string,
  ) {
    return this.service.getAllDisciplinaryActions(req, search, filterType, filterEmployee);
  }
}
