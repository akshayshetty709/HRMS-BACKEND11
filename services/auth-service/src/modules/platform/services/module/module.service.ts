import {
  BadRequestException,
  HttpException,
  HttpStatus,
  Injectable,
  NotFoundException,
  OnModuleInit,
  Logger,
} from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { Repository } from "typeorm";
import { PlatformModule } from "../../entities/modules/platform-module.entity";
import { CreateModuleDto, UpdateModuleDto } from "../../dto/module/module.dto";

const DEFAULT_MODULES = [
  { name: "Core HR", code: "CORE_HR", description: "Employee directory, departments, designations & org chart", icon: "Users", display_order: 1, dependencies: [] },
  { name: "Attendance", code: "ATTENDANCE", description: "Time tracking, biometric/selfie punch, breaks & regularization", icon: "Clock", display_order: 2, dependencies: ["CORE_HR"] },
  { name: "Shift Management", code: "SHIFT", description: "Rosters, shift assignments, swaps & overtime tracking", icon: "Calendar", display_order: 3, dependencies: ["CORE_HR"] },
  { name: "Leave Management", code: "LEAVE", description: "Leave policies, balance tracking, approvals & holidays", icon: "CalendarOff", display_order: 4, dependencies: ["CORE_HR"] },
  { name: "Payroll", code: "PAYROLL", description: "Salary structures, statutory tax (EPF/ESI/TDS), loans & payslips", icon: "DollarSign", display_order: 5, dependencies: ["CORE_HR", "ATTENDANCE", "LEAVE"] },
  { name: "Asset Management", code: "ASSET", description: "Hardware inventory, asset allocations & return tracking", icon: "Laptop", display_order: 6, dependencies: ["CORE_HR"] },
  { name: "HelpDesk", code: "HELPDESK", description: "Support ticket queue, priority resolution & real-time chat", icon: "LifeBuoy", display_order: 7, dependencies: ["CORE_HR"] },
  { name: "Recruitment (ATS)", code: "RECRUITMENT", description: "Job requisitions, candidate pipeline & interview schedules", icon: "Briefcase", display_order: 8, dependencies: ["CORE_HR"] },
  { name: "Exit Management", code: "EXIT", description: "Resignation workflows, departmental clearance & offboarding", icon: "UserMinus", display_order: 9, dependencies: ["CORE_HR"] },
  { name: "Performance", code: "PERFORMANCE", description: "Appraisal cycles, goal settings & reviews", icon: "TrendingUp", display_order: 10, dependencies: ["CORE_HR"] },
  { name: "Analytics & Reports", code: "ANALYTICS", description: "Platform-wide workforce and compliance analytics", icon: "BarChart3", display_order: 11, dependencies: ["CORE_HR"] },
];

@Injectable()
export class ModuleService implements OnModuleInit {
  private readonly logger = new Logger(ModuleService.name);

  constructor(
    @InjectRepository(PlatformModule)
    private moduleRepo: Repository<PlatformModule>
  ) {}

  async onModuleInit() {
    try {
      for (const m of DEFAULT_MODULES) {
        const existing = await this.moduleRepo.findOne({ where: { code: m.code } });
        if (!existing) {
          await this.moduleRepo.save(this.moduleRepo.create(m));
          this.logger.log(`Seeded platform module: ${m.name}`);
        }
      }
    } catch (e: any) {
      this.logger.warn(`Module initialization deferred: ${e?.message}`);
    }
  }

  async getAllModules() {
    try {
      const modules = await this.moduleRepo.find({
        where: { is_deleted: false },
        order: { display_order: "ASC", created_at: "ASC" },
      });
      return {
        success: true,
        data: modules,
      };
    } catch (error: any) {
      throw new HttpException(
        { success: false, message: error?.message || "Failed to fetch modules" },
        HttpStatus.INTERNAL_SERVER_ERROR
      );
    }
  }

  async getModuleById(id: string) {
    const module = await this.moduleRepo.findOne({ where: { id, is_deleted: false } });
    if (!module) {
      throw new NotFoundException("Module not found");
    }
    return { success: true, data: module };
  }

  async createModule(dto: CreateModuleDto) {
    const existing = await this.moduleRepo.findOne({
      where: [{ code: dto.code }, { name: dto.name }],
    });
    if (existing) {
      throw new BadRequestException("Module with this code or name already exists");
    }

    const module = this.moduleRepo.create({
      ...dto,
      dependencies: dto.dependencies || [],
    });

    const saved = await this.moduleRepo.save(module);
    return {
      success: true,
      message: "Module created successfully",
      data: saved,
    };
  }

  async updateModule(id: string, dto: UpdateModuleDto) {
    const module = await this.moduleRepo.findOne({ where: { id, is_deleted: false } });
    if (!module) {
      throw new NotFoundException("Module not found");
    }

    this.moduleRepo.merge(module, dto);
    const updated = await this.moduleRepo.save(module);

    return {
      success: true,
      message: "Module updated successfully",
      data: updated,
    };
  }

  async toggleModuleStatus(id: string, is_active: boolean) {
    const module = await this.moduleRepo.findOne({ where: { id, is_deleted: false } });
    if (!module) {
      throw new NotFoundException("Module not found");
    }

    module.is_active = is_active;
    await this.moduleRepo.save(module);

    return {
      success: true,
      message: `Module ${is_active ? "enabled" : "disabled"} successfully`,
      data: module,
    };
  }

  async softDeleteModule(id: string) {
    const module = await this.moduleRepo.findOne({ where: { id, is_deleted: false } });
    if (!module) {
      throw new NotFoundException("Module not found");
    }

    module.is_deleted = true;
    module.is_active = false;
    await this.moduleRepo.save(module);

    return {
      success: true,
      message: "Module deleted successfully",
    };
  }
}
