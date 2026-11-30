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
import { CreateReferralDto, UpdateReferralStatusDto } from "../dto/referral.dto";
import { Feature } from "../middlewares/decorators/feature.decorator";
import { Permission } from "../middlewares/decorators/permission.decorator";
import { JwtAuthGuard } from "../middlewares/jwt-auth.guard";
import { PermissionGuard } from "../middlewares/permission.guard.service";
import { SubscriptionGuard } from "../middlewares/subscription.guard";
import { TenantGuard } from "../middlewares/tenant.guard";
import { ReferralService } from "../services/referral.service";

@Controller("referral")
@UseGuards(JwtAuthGuard, TenantGuard, PermissionGuard)
export class ReferralController {
  constructor(private referralService: ReferralService) {}

  @Get("")
  @Permission("employee.read")
  getAllReferrals(@Req() req: any, @Query("status") status?: string) {
    return this.referralService.getAllReferrals(req, status);
  }

  @Post("")
  @UseGuards(SubscriptionGuard)
  @Feature("EMPLOYEE")
  @Permission("employee.read") // Employees can submit referrals
  createReferral(@Req() req: any, @Body() dto: CreateReferralDto) {
    return this.referralService.createReferral(req, dto);
  }

  @Patch(":id/status")
  @UseGuards(SubscriptionGuard)
  @Feature("EMPLOYEE")
  @Permission("employee.update")
  updateReferralStatus(
    @Req() req: any,
    @Param("id") id: string,
    @Body() dto: UpdateReferralStatusDto
  ) {
    return this.referralService.updateReferralStatus(req, id, dto);
  }

  @Delete(":id")
  @UseGuards(SubscriptionGuard)
  @Feature("EMPLOYEE")
  @Permission("employee.archive")
  deleteReferral(@Req() req: any, @Param("id") id: string) {
    return this.referralService.deleteReferral(req, id);
  }
}
