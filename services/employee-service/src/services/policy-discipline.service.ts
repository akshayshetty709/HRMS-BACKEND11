import { Injectable, NotFoundException, HttpException, HttpStatus } from "@nestjs/common";
import { ConnectionManagerService } from "src/utils/db_connection_manager.service";
import { Policy } from "../entities/employee/policy.entity";
import { DisciplinaryActionType } from "../entities/employee/disciplinary-action-type.entity";
import { DisciplinaryAction } from "../entities/employee/disciplinary-action.entity";
import { Employee } from "../entities/employee/employee.entity";
import { CreatePolicyDto, UpdatePolicyDto } from "../dto/policy.dto";
import { CreateDisciplinaryActionTypeDto, UpdateDisciplinaryActionTypeDto, CreateDisciplinaryActionDto, UpdateDisciplinaryActionDto } from "../dto/disciplinary.dto";
import { Like, In } from "typeorm";

@Injectable()
export class PolicyDisciplineService {
  constructor(private connectionManager: ConnectionManagerService) {}

  private getDbName(req: any): string {
    return req.tenant?.database_name || req.tenant?.data?.database_name;
  }

  // ==========================================
  // POLICY CRUD
  // ==========================================
  async createPolicy(req: any, dto: CreatePolicyDto) {
    try {
      const dbName = this.getDbName(req);
      const connection = await this.connectionManager.getConnection(dbName);
      const policyRepo = connection.getRepository(Policy);

      const policy = policyRepo.create({
        title: dto.title,
        purpose: dto.purpose,
        body: dto.body,
        is_visible_to_all: dto.is_visible_to_all ?? true,
        attachments: dto.attachments,
      });

      const saved = await policyRepo.save(policy);
      return { success: true, message: "Policy created successfully", data: saved };
    } catch (e: any) {
      throw new HttpException({ success: false, message: e.message || "Failed to create policy" }, HttpStatus.BAD_REQUEST);
    }
  }

  async updatePolicy(req: any, id: string, dto: UpdatePolicyDto) {
    try {
      const dbName = this.getDbName(req);
      const connection = await this.connectionManager.getConnection(dbName);
      const policyRepo = connection.getRepository(Policy);

      const policy = await policyRepo.findOne({ where: { id } });
      if (!policy) throw new NotFoundException("Policy not found");

      Object.assign(policy, dto);
      const saved = await policyRepo.save(policy);
      return { success: true, message: "Policy updated successfully", data: saved };
    } catch (e: any) {
      throw new HttpException({ success: false, message: e.message || "Failed to update policy" }, HttpStatus.BAD_REQUEST);
    }
  }

  async deletePolicy(req: any, id: string) {
    try {
      const dbName = this.getDbName(req);
      const connection = await this.connectionManager.getConnection(dbName);
      const policyRepo = connection.getRepository(Policy);

      const result = await policyRepo.delete({ id });
      if (result.affected === 0) throw new NotFoundException("Policy not found");

      return { success: true, message: "Policy deleted successfully" };
    } catch (e: any) {
      throw new HttpException({ success: false, message: e.message || "Failed to delete policy" }, HttpStatus.BAD_REQUEST);
    }
  }

  async getAllPolicies(req: any, search?: string) {
    try {
      const dbName = this.getDbName(req);
      const connection = await this.connectionManager.getConnection(dbName);
      const policyRepo = connection.getRepository(Policy);

      let where: any = {};
      if (search && search.length > 0) {
        where = [
          { title: Like(`%${search}%`) },
          { purpose: Like(`%${search}%`) },
          { body: Like(`%${search}%`) },
        ];
      }

      const policies = await policyRepo.find({
        where,
        order: { created_at: "DESC" }
      });
      return { success: true, data: policies };
    } catch (e: any) {
      throw new HttpException({ success: false, message: e.message || "Failed to fetch policies" }, HttpStatus.BAD_REQUEST);
    }
  }

  // ==========================================
  // DISCIPLINARY ACTION TYPE CRUD
  // ==========================================
  async createDisciplinaryType(req: any, dto: CreateDisciplinaryActionTypeDto) {
    try {
      const dbName = this.getDbName(req);
      const connection = await this.connectionManager.getConnection(dbName);
      const typeRepo = connection.getRepository(DisciplinaryActionType);

      const type = typeRepo.create({
        title: dto.title,
        type: dto.type,
        enable_login_block: dto.enable_login_block ?? false,
      });

      const saved = await typeRepo.save(type);
      return { success: true, message: "Disciplinary action type created successfully", data: saved };
    } catch (e: any) {
      throw new HttpException({ success: false, message: e.message || "Failed to create action type" }, HttpStatus.BAD_REQUEST);
    }
  }

  async updateDisciplinaryType(req: any, id: string, dto: UpdateDisciplinaryActionTypeDto) {
    try {
      const dbName = this.getDbName(req);
      const connection = await this.connectionManager.getConnection(dbName);
      const typeRepo = connection.getRepository(DisciplinaryActionType);

      const type = await typeRepo.findOne({ where: { id } });
      if (!type) throw new NotFoundException("Disciplinary action type not found");

      Object.assign(type, dto);
      const saved = await typeRepo.save(type);
      return { success: true, message: "Disciplinary action type updated successfully", data: saved };
    } catch (e: any) {
      throw new HttpException({ success: false, message: e.message || "Failed to update action type" }, HttpStatus.BAD_REQUEST);
    }
  }

  async deleteDisciplinaryType(req: any, id: string) {
    try {
      const dbName = this.getDbName(req);
      const connection = await this.connectionManager.getConnection(dbName);
      const typeRepo = connection.getRepository(DisciplinaryActionType);

      const result = await typeRepo.delete({ id });
      if (result.affected === 0) throw new NotFoundException("Disciplinary action type not found");

      return { success: true, message: "Disciplinary action type deleted successfully" };
    } catch (e: any) {
      throw new HttpException({ success: false, message: e.message || "Failed to delete action type" }, HttpStatus.BAD_REQUEST);
    }
  }

  async getAllDisciplinaryTypes(req: any, search?: string) {
    try {
      const dbName = this.getDbName(req);
      const connection = await this.connectionManager.getConnection(dbName);
      const typeRepo = connection.getRepository(DisciplinaryActionType);

      let where: any = {};
      if (search && search.length > 0) {
        where = [
          { title: Like(`%${search}%`) },
          { type: Like(`%${search}%`) },
        ];
      }

      const types = await typeRepo.find({
        where,
        order: { created_at: "DESC" }
      });
      return { success: true, data: types };
    } catch (e: any) {
      throw new HttpException({ success: false, message: e.message || "Failed to fetch action types" }, HttpStatus.BAD_REQUEST);
    }
  }

  // ==========================================
  // DISCIPLINARY ACTION CRUD
  // ==========================================
  async createDisciplinaryAction(req: any, dto: CreateDisciplinaryActionDto) {
    try {
      const dbName = this.getDbName(req);
      const connection = await this.connectionManager.getConnection(dbName);
      const actionRepo = connection.getRepository(DisciplinaryAction);

      const action = actionRepo.create({
        employee_ids: dto.employee_ids,
        action_type_id: dto.action_type_id,
        action_date: new Date(dto.action_date),
        description: dto.description,
        attachments: dto.attachments,
      });

      const saved = await actionRepo.save(action);
      return { success: true, message: "Disciplinary action created successfully", data: saved };
    } catch (e: any) {
      throw new HttpException({ success: false, message: e.message || "Failed to create disciplinary action" }, HttpStatus.BAD_REQUEST);
    }
  }

  async updateDisciplinaryAction(req: any, id: string, dto: UpdateDisciplinaryActionDto) {
    try {
      const dbName = this.getDbName(req);
      const connection = await this.connectionManager.getConnection(dbName);
      const actionRepo = connection.getRepository(DisciplinaryAction);

      const action = await actionRepo.findOne({ where: { id } });
      if (!action) throw new NotFoundException("Disciplinary action not found");

      if (dto.employee_ids) action.employee_ids = dto.employee_ids;
      if (dto.action_type_id) action.action_type_id = dto.action_type_id;
      if (dto.action_date) action.action_date = new Date(dto.action_date);
      if (dto.description) action.description = dto.description;
      if (dto.attachments) action.attachments = dto.attachments;

      const saved = await actionRepo.save(action);
      return { success: true, message: "Disciplinary action updated successfully", data: saved };
    } catch (e: any) {
      throw new HttpException({ success: false, message: e.message || "Failed to update disciplinary action" }, HttpStatus.BAD_REQUEST);
    }
  }

  async deleteDisciplinaryAction(req: any, id: string) {
    try {
      const dbName = this.getDbName(req);
      const connection = await this.connectionManager.getConnection(dbName);
      const actionRepo = connection.getRepository(DisciplinaryAction);

      const result = await actionRepo.delete({ id });
      if (result.affected === 0) throw new NotFoundException("Disciplinary action not found");

      return { success: true, message: "Disciplinary action deleted successfully" };
    } catch (e: any) {
      throw new HttpException({ success: false, message: e.message || "Failed to delete disciplinary action" }, HttpStatus.BAD_REQUEST);
    }
  }

  async getAllDisciplinaryActions(req: any, search?: string, filterType?: string, filterEmployee?: string) {
    try {
      const dbName = this.getDbName(req);
      const connection = await this.connectionManager.getConnection(dbName);
      const actionRepo = connection.getRepository(DisciplinaryAction);
      const employeeRepo = connection.getRepository(Employee);

      // Build TypeORM Query Builder to fetch actions with relation
      const queryBuilder = actionRepo.createQueryBuilder("action")
        .leftJoinAndSelect("action.actionType", "actionType")
        .orderBy("action.created_at", "DESC");

      if (filterType) {
        queryBuilder.andWhere("action.action_type_id = :filterType", { filterType });
      }

      if (search && search.length > 0) {
        queryBuilder.andWhere("action.description ILIKE :search", { search: `%${search}%` });
      }

      const actions = await queryBuilder.getMany();

      // Fetch all employees to map employee names to IDs
      const allEmployeeIds = Array.from(new Set(actions.flatMap(a => a.employee_ids || [])));
      let employees: Employee[] = [];
      if (allEmployeeIds.length > 0) {
        employees = await employeeRepo.find({
          where: { id: In(allEmployeeIds) }
        });
      }

      const employeeMap = new Map(employees.map(e => [e.id, `${e.first_name} ${e.last_name || ""}`.trim()]));

      let mappedActions = actions.map(action => {
        const actionEmployees = (action.employee_ids || []).map(id => ({
          id,
          name: employeeMap.get(id) || "Unknown Employee"
        }));

        return {
          ...action,
          employees: actionEmployees
        };
      });

      // Filter by employee on mapped data if specified
      if (filterEmployee) {
        mappedActions = mappedActions.filter(action =>
          action.employee_ids?.includes(filterEmployee)
        );
      }

      return { success: true, data: mappedActions };
    } catch (e: any) {
      throw new HttpException({ success: false, message: e.message || "Failed to fetch disciplinary actions" }, HttpStatus.BAD_REQUEST);
    }
  }
}
