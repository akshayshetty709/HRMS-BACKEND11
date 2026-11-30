import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Put,
} from "@nestjs/common";
import { ModuleService } from "../services/module/module.service";
import { CreateModuleDto, UpdateModuleDto } from "../dto/module/module.dto";

@Controller("platform/module")
export class ModuleController {
  constructor(private readonly moduleService: ModuleService) {}

  @Get("")
  getAllModules() {
    return this.moduleService.getAllModules();
  }

  @Get(":id")
  getModuleById(@Param("id") id: string) {
    return this.moduleService.getModuleById(id);
  }

  @Post("create")
  createModule(@Body() dto: CreateModuleDto) {
    return this.moduleService.createModule(dto);
  }

  @Patch(":id")
  updateModule(@Param("id") id: string, @Body() dto: UpdateModuleDto) {
    return this.moduleService.updateModule(id, dto);
  }

  @Patch(":id/status")
  toggleStatus(
    @Param("id") id: string,
    @Body("isActive") isActive: boolean
  ) {
    return this.moduleService.toggleModuleStatus(id, isActive);
  }

  @Delete(":id")
  deleteModule(@Param("id") id: string) {
    return this.moduleService.softDeleteModule(id);
  }
}
