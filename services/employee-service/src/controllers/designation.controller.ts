import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
} from "@nestjs/common";
import { CreateDesignationDto, UpdateDesignationDto } from "../dto/designation.dto";
import { Feature } from "../middlewares/decorators/feature.decorator";
import { Permission } from "../middlewares/decorators/permission.decorator";
import { JwtAuthGuard } from "../middlewares/jwt-auth.guard";
import { PermissionGuard } from "../middlewares/permission.guard.service";
import { SubscriptionGuard } from "../middlewares/subscription.guard";
import { TenantGuard } from "../middlewares/tenant.guard";
import { DesignationService } from "../services/designation.service";

@Controller("designation")
@UseGuards(JwtAuthGuard, TenantGuard, PermissionGuard)
export class DesignationController {
  constructor(private designationService: DesignationService) {}

  @Get("")
  @Permission("designation.read", "employee.read")
  getAllDesignations(
    @Req() req: any,
    @Query("departmentId") departmentId?: string
  ) {
    return this.designationService.getAllDesignations(req, departmentId);
  }

  @Get(":id")
  @Permission("designation.read", "employee.read")
  getDesignationById(@Req() req: any, @Param("id") id: string) {
    return this.designationService.getDesignationById(req, id);
  }

  @Post("")
  @UseGuards(SubscriptionGuard)
  @Feature("DEPARTMENT_MANAGEMENT")
  @Permission("designation.create")
  createDesignation(@Req() req: any, @Body() dto: CreateDesignationDto) {
    return this.designationService.createDesignation(req, dto);
  }

  @Patch(":id")
  @UseGuards(SubscriptionGuard)
  @Feature("DEPARTMENT_MANAGEMENT")
  @Permission("designation.update")
  updateDesignation(
    @Req() req: any,
    @Param("id") id: string,
    @Body() dto: UpdateDesignationDto
  ) {
    return this.designationService.updateDesignation(req, id, dto);
  }

  @Delete(":id")
  @UseGuards(SubscriptionGuard)
  @Feature("DEPARTMENT_MANAGEMENT")
  @Permission("designation.delete")
  deleteDesignation(@Req() req: any, @Param("id") id: string) {
    return this.designationService.deleteDesignation(req, id);
  }
}
