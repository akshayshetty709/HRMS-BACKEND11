import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Req,
  UseGuards,
} from "@nestjs/common";
import { CreateDepartmentDto, UpdateDepartmentDto } from "../dto/department.dto";
import { Feature } from "../middlewares/decorators/feature.decorator";
import { Permission } from "../middlewares/decorators/permission.decorator";
import { JwtAuthGuard } from "../middlewares/jwt-auth.guard";
import { PermissionGuard } from "../middlewares/permission.guard.service";
import { SubscriptionGuard } from "../middlewares/subscription.guard";
import { TenantGuard } from "../middlewares/tenant.guard";
import { DepartmentService } from "../services/department.service";

@Controller("department")
@UseGuards(JwtAuthGuard, TenantGuard, PermissionGuard)
export class DepartmentController {
  constructor(private departmentService: DepartmentService) {}

  @Get("")
  @UseGuards(JwtAuthGuard, TenantGuard, SubscriptionGuard, PermissionGuard)
  @Feature("DEPARTMENT_MANAGEMENT")
  @Permission("department.read", "employee.read")
  getAllDepartments(@Req() req: any) {
    return this.departmentService.getAllDepartments(req);
  }

  @Get(":id")
  @UseGuards(JwtAuthGuard, TenantGuard, SubscriptionGuard, PermissionGuard)
  @Feature("DEPARTMENT_MANAGEMENT")
  @Permission("department.read", "employee.read")
  getDepartmentById(@Req() req: any, @Param("id") id: string) {
    return this.departmentService.getDepartmentById(req, id);
  }

  @Post("")
  @UseGuards(SubscriptionGuard)
  @Feature("DEPARTMENT_MANAGEMENT")
  @Permission("department.create")
  createDepartment(@Req() req: any, @Body() dto: CreateDepartmentDto) {
    return this.departmentService.createDepartment(req, dto);
  }

  @Patch(":id")
  @UseGuards(SubscriptionGuard)
  @Feature("DEPARTMENT_MANAGEMENT")
  @Permission("department.update")
  updateDepartment(
    @Req() req: any,
    @Param("id") id: string,
    @Body() dto: UpdateDepartmentDto
  ) {
    return this.departmentService.updateDepartment(req, id, dto);
  }

  @Delete(":id")
  @UseGuards(SubscriptionGuard)
  @Feature("DEPARTMENT_MANAGEMENT")
  @Permission("department.delete")
  deleteDepartment(@Req() req: any, @Param("id") id: string) {
    return this.departmentService.deleteDepartment(req, id);
  }
}
