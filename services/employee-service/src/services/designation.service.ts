import {
  Injectable,
  NotFoundException,
  HttpException,
  HttpStatus,
} from "@nestjs/common";
import { CreateDesignationDto, UpdateDesignationDto } from "../dto/designation.dto";
import { Designation } from "../entities/employee/designation.entity";
import { ConnectionManagerService } from "../utils/db_connection_manager.service";

@Injectable()
export class DesignationService {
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

  async getAllDesignations(req: any, departmentId?: string) {
    const dbName = this.getDbName(req);
    const connection = await this.connectionManager.getConnection(dbName);
    const repo = connection.getRepository(Designation);

    const qb = repo.createQueryBuilder("d");

    if (req.query?.activeOnly !== 'false' && req.query?.all !== 'true') {
      qb.andWhere("d.is_active = :active", { active: true });
    }

    if (departmentId) {
      qb.andWhere("(d.department_id = :deptId OR d.department_name = :deptId)", {
        deptId: departmentId,
      });
    }

    qb.orderBy("d.title", "ASC");

    const designations = await qb.getMany();

    return {
      success: true,
      message: "Designations fetched successfully",
      data: designations,
      total: designations.length,
    };
  }

  async getDesignationById(req: any, id: string) {
    const dbName = this.getDbName(req);
    const connection = await this.connectionManager.getConnection(dbName);
    const repo = connection.getRepository(Designation);

    const desig = await repo.findOne({ where: { id } });
    if (!desig) {
      throw new NotFoundException(`Designation with ID ${id} not found`);
    }

    return {
      success: true,
      data: desig,
    };
  }

  async createDesignation(req: any, dto: CreateDesignationDto) {
    const dbName = this.getDbName(req);
    const connection = await this.connectionManager.getConnection(dbName);
    const repo = connection.getRepository(Designation);

    const desig = repo.create({
      title: dto.title,
      code: dto.code.toUpperCase(),
      department_id: dto.department_id,
      department_name: dto.department_name,
      description: dto.description,
      level: dto.level || "Mid",
      is_active: dto.is_active ?? true,
    });

    const saved = await repo.save(desig);

    return {
      success: true,
      message: `Designation ${saved.title} created successfully`,
      data: saved,
    };
  }

  async updateDesignation(req: any, id: string, dto: UpdateDesignationDto) {
    const dbName = this.getDbName(req);
    const connection = await this.connectionManager.getConnection(dbName);
    const repo = connection.getRepository(Designation);

    const desig = await repo.findOne({ where: { id } });
    if (!desig) {
      throw new NotFoundException(`Designation with ID ${id} not found`);
    }

    if (dto.title !== undefined) desig.title = dto.title;
    if (dto.code !== undefined) desig.code = dto.code.toUpperCase();
    if (dto.department_id !== undefined) desig.department_id = dto.department_id;
    if (dto.department_name !== undefined) desig.department_name = dto.department_name;
    if (dto.description !== undefined) desig.description = dto.description;
    if (dto.level !== undefined) desig.level = dto.level;
    if (dto.is_active !== undefined) desig.is_active = dto.is_active;

    const saved = await repo.save(desig);

    return {
      success: true,
      message: `Designation ${saved.title} updated successfully`,
      data: saved,
    };
  }

  async deleteDesignation(req: any, id: string) {
    const dbName = this.getDbName(req);
    const connection = await this.connectionManager.getConnection(dbName);
    const repo = connection.getRepository(Designation);

    const desig = await repo.findOne({ where: { id } });
    if (!desig) {
      throw new NotFoundException(`Designation with ID ${id} not found`);
    }

    await repo.delete({ id });

    return {
      success: true,
      message: `Designation ${desig.title} deleted successfully`,
    };
  }
}
