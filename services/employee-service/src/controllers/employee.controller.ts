import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  Query,
  Req,
  UseGuards,
} from "@nestjs/common";
import { createEmployeeDto, UpdateEmployeeDto } from "../dto/employee.dto";
import { PaginationDto } from "../dto/pagination.dto";
import { Feature } from "../middlewares/decorators/feature.decorator";
import { Permission } from "../middlewares/decorators/permission.decorator";
import { JwtAuthGuard } from "../middlewares/jwt-auth.guard";
import { PermissionGuard } from "../middlewares/permission.guard.service";
import { SubscriptionGuard } from "../middlewares/subscription.guard";
import { TenantGuard } from "../middlewares/tenant.guard";
import { EmployeeService } from "../services/employee.service";

@Controller("")
export class employeeController {
  constructor(private employeeService: EmployeeService) {}

  @Post("create")
  @UseGuards(JwtAuthGuard, TenantGuard, SubscriptionGuard, PermissionGuard)
  @Feature("EMPLOYEE_MANAGEMENT")
  @Permission("employee.create")
  createEmployee(@Req() req: any, @Body() dto: createEmployeeDto) {
    return this.employeeService.createEmployee(req, dto);
  }

  @Post("bulk-create")
  @UseGuards(JwtAuthGuard, TenantGuard, SubscriptionGuard, PermissionGuard)
  @Feature("EMPLOYEE_MANAGEMENT")
  @Permission("employee.create")
  bulkCreateEmployees(
    @Req() req: any,
    @Body() body: { employees: createEmployeeDto[] }
  ) {
    const list = Array.isArray(body) ? body : body.employees || [];
    return this.employeeService.bulkCreateEmployees(req, list);
  }

  @Get("get-all")
  @UseGuards(JwtAuthGuard, TenantGuard, PermissionGuard)
  @Feature("EMPLOYEE_MANAGEMENT")
  @Permission("employee.read")
  getAllEmployees(@Req() req: any, @Query() query: PaginationDto) {
    return this.employeeService.getAllEmployees(req, query);
  }

  @Get("reporting-managers")
  @UseGuards(JwtAuthGuard, TenantGuard, PermissionGuard)
  @Feature("EMPLOYEE_MANAGEMENT")
  @Permission("employee.read")
  getReportingManagers(@Req() req: any) {
    return this.employeeService.getReportingManagers(req);
  }

  @Get(":id")
  @UseGuards(JwtAuthGuard, TenantGuard, PermissionGuard)
  @Feature("EMPLOYEE_MANAGEMENT")
  @Permission("employee.read")
  getByIdEmployee(@Req() req: any, @Param("id") id: string) {
    const reserved = [
      "department",
      "designation",
      "referral",
      "policy",
      "disciplinary-type",
      "disciplinary-action",
      "create",
      "bulk-create",
      "get-all",
      "reporting-managers",
    ];
    if (reserved.includes(id)) {
      return null;
    }
    return this.employeeService.getByIdEmployee(req, id);
  }

  @Post("update/:id")
  @UseGuards(JwtAuthGuard, TenantGuard, SubscriptionGuard, PermissionGuard)
  @Feature("EMPLOYEE_MANAGEMENT")
  @Permission("employee.update")
  updateEmployee(
    @Req() req: any,
    @Param("id") id: string,
    @Body() dto: UpdateEmployeeDto
  ) {
    return this.employeeService.updateEmployee(req, id, dto);
  }
}