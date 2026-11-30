import {
  Injectable,
  NotFoundException,
  HttpException,
  HttpStatus,
} from "@nestjs/common";
import { CreateDepartmentDto, UpdateDepartmentDto } from "../dto/department.dto";
import { Department } from "../entities/employee/department.entity";
import { ConnectionManagerService } from "../utils/db_connection_manager.service";

@Injectable()
export class DepartmentService {
  constructor(private connectionManager: ConnectionManagerService) {}

  private getDbName(req: any): string {
    const dbName =
      req.dbName ||
      req.tenant?.database_name ||
      req.tenant?.data?.database_name ||
      req.headers?.["x-tenant-db"] ||
      (req.headers?.["x-tenant"] as string);

    if (!dbName) {
      throw new HttpException(
        "Tenant database context missing",
        HttpStatus.BAD_REQUEST
      );
    }
    return dbName;
  }

  async getAllDepartments(req: any) {
    const dbName = this.getDbName(req);
    const connection = await this.connectionManager.getConnection(dbName);
    const repo = connection.getRepository(Department);

    const where: any = {};
    if (req.query?.activeOnly !== 'false' && req.query?.all !== 'true') {
      where.is_active = true;
    }

    const [departments, count] = await repo.findAndCount({
      where,
      order: { name: "ASC" },
    });

    return {
      success: true,
      message: "Departments fetched successfully",
      data: departments,
      total: count,
    };
  }

  async getDepartmentById(req: any, id: string) {
    const dbName = this.getDbName(req);
    const connection = await this.connectionManager.getConnection(dbName);
    const repo = connection.getRepository(Department);

    const dept = await repo.findOne({ where: { id } });
    if (!dept) {
      throw new NotFoundException(`Department with ID ${id} not found`);
    }

    return {
      success: true,
      data: dept,
    };
  }

  async createDepartment(req: any, dto: CreateDepartmentDto) {
    const dbName = this.getDbName(req);
    const connection = await this.connectionManager.getConnection(dbName);
    const repo = connection.getRepository(Department);

    const dept = repo.create({
      name: dto.name,
      code: dto.code.toUpperCase(),
      description: dto.description,
      head_employee_id: dto.head_employee_id,
      head_name: dto.head_name,
      is_active: dto.is_active ?? true,
    });

    const saved = await repo.save(dept);

    return {
      success: true,
      message: `Department ${saved.name} created successfully`,
      data: saved,
    };
  }

  async updateDepartment(req: any, id: string, dto: UpdateDepartmentDto) {
    const dbName = this.getDbName(req);
    const connection = await this.connectionManager.getConnection(dbName);
    const repo = connection.getRepository(Department);

    const dept = await repo.findOne({ where: { id } });
    if (!dept) {
      throw new NotFoundException(`Department with ID ${id} not found`);
    }

    if (dto.name !== undefined) dept.name = dto.name;
    if (dto.code !== undefined) dept.code = dto.code.toUpperCase();
    if (dto.description !== undefined) dept.description = dto.description;
    if (dto.head_employee_id !== undefined) dept.head_employee_id = dto.head_employee_id;
    if (dto.head_name !== undefined) dept.head_name = dto.head_name;
    if (dto.is_active !== undefined) dept.is_active = dto.is_active;

    const saved = await repo.save(dept);

    return {
      success: true,
      message: `Department ${saved.name} updated successfully`,
      data: saved,
    };
  }

  async deleteDepartment(req: any, id: string) {
    const dbName = this.getDbName(req);
    const connection = await this.connectionManager.getConnection(dbName);
    const repo = connection.getRepository(Department);

    const dept = await repo.findOne({ where: { id } });
    if (!dept) {
      throw new NotFoundException(`Department with ID ${id} not found`);
    }

    await repo.delete({ id });

    return {
      success: true,
      message: `Department ${dept.name} deleted successfully`,
    };
  }
}
