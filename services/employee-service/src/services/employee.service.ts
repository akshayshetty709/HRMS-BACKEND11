import {
  HttpException,
  HttpStatus,
  Injectable,
  NotFoundException,
  Logger,
} from "@nestjs/common";
import { createEmployeeDto, UpdateEmployeeDto } from "../dto/employee.dto";
import { PaginationDto } from "../dto/pagination.dto";
import { Employee } from "../entities/employee/employee.entity";
import { EmploymentDetails } from "../entities/employee/employee-employement.entity";
import { EmployeeContract } from "../entities/employee/employee-contract.entity";
import { EmployeeBankDetails } from "../entities/employee/employee-bankinfo.entity";
import { EmployeeStatutoryDetails } from "../entities/employee/employee-statutory.entity";
import { EmployeeAddress } from "../entities/employee/employee-address.entity";
import { EmployeeContact } from "../entities/employee/employee-contact.entity";
import { EmployeeDocument } from "../entities/employee/employee-document.entity";
import { kafkaService } from "../kafka/kafka.service";
import { SubscriptionClientService } from "../middlewares/clients/subscriptionClient.service";
import { CacheService } from "../redis/cache.service";
import { ConnectionManagerService } from "../utils/db_connection_manager.service";

@Injectable()
export class EmployeeService {
  private readonly logger = new Logger(EmployeeService.name);

  constructor(
    private cache: CacheService,
    private readonly kafkaService: kafkaService,
    private connectionManager: ConnectionManagerService,
    private subClient: SubscriptionClientService
  ) {}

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

  async createEmployee(req: any, dto: createEmployeeDto) {
    try {
      const dbName = this.getDbName(req);
      const tenant = req.tenant?.data || req.tenant;
      const tenantId = tenant?.id || tenant?.tenant_id || req.user?.tenantId;

      const connection = await this.connectionManager.getConnection(dbName);
      const employeeRepo = connection.getRepository(Employee);
      const employmentRepo = connection.getRepository(EmploymentDetails);
      const contractRepo = connection.getRepository(EmployeeContract);
      const bankRepo = connection.getRepository(EmployeeBankDetails);
      const statutoryRepo = connection.getRepository(EmployeeStatutoryDetails);
      const addressRepo = connection.getRepository(EmployeeAddress);
      const contactRepo = connection.getRepository(EmployeeContact);
      const docRepo = connection.getRepository(EmployeeDocument);

      const employee = employeeRepo.create({
        first_name: dto.first_name,
        last_name: dto.last_name,
        email: dto.email,
        phone: dto.phone,
        dob: dto.dob ? new Date(dto.dob) : null,
        gender: dto.gender,
        marital_status: dto.marital_status,
        nationality: dto.nationality,
        metaData: dto.metaData,
        is_active: true,
        is_reporting_manager: !!dto.is_reporting_manager,
        is_deleted: false,
      });

      // 1. Employment Details
      if (dto.employmentDetails) {
        const isMgr = !!dto.is_reporting_manager || !!dto.employmentDetails.is_reporting_manager;
        employee.is_reporting_manager = isMgr;
        employee.employmentDetails = employmentRepo.create({
          employeeId:
            dto.employmentDetails.employeeId ||
            dto.employee_code ||
            `EMP-${Math.floor(1000 + Math.random() * 9000)}`,
          department: dto.employmentDetails.department,
          designation: dto.employmentDetails.designation,
          is_reporting_manager: isMgr,
          reporting_manager_id: dto.employmentDetails.reporting_manager_id || undefined,
          reporting_manager: dto.employmentDetails.reporting_manager || dto.employmentDetails.reporting_manager_name || undefined,
          reporting_manager_name: dto.employmentDetails.reporting_manager_name || dto.employmentDetails.reporting_manager || undefined,
          office_email:
            dto.employmentDetails.office_email ||
            dto.employmentDetails.official_email ||
            dto.email,
          employment_type: dto.employmentDetails.employment_type,
          work_mode: dto.employmentDetails.work_mode,
          work_location: dto.employmentDetails.work_location,
          join_date: dto.employmentDetails.join_date
            ? new Date(dto.employmentDetails.join_date)
            : undefined,
          exit_date: dto.employmentDetails.exit_date
            ? new Date(dto.employmentDetails.exit_date)
            : undefined,
        });
      }

      // 2. Contract
      if (dto.contract) {
        employee.contract = contractRepo.create({
          contract_type: dto.contract.contract_type,
          start_date: dto.contract.start_date
            ? new Date(dto.contract.start_date)
            : undefined,
          end_date: dto.contract.end_date
            ? new Date(dto.contract.end_date)
            : undefined,
        });
      }

      // 3. Bank Details
      if (dto.bankDetails) {
        employee.bankDetails = bankRepo.create({
          bank_name: dto.bankDetails.bank_name || "",
          account_no: dto.bankDetails.account_no || "",
          ifsc_code: dto.bankDetails.ifsc_code || "",
        });
      }

      // 4. Statutory Details
      if (dto.statutoryDetails) {
        employee.statutoryDetails = statutoryRepo.create({
          pf_number: dto.statutoryDetails.pf_number || "",
          esi_number: dto.statutoryDetails.esi_number || "",
          uan_number: dto.statutoryDetails.uan_number || "",
          aadhar_number: dto.statutoryDetails.aadhar_number || "",
          pan_number: dto.statutoryDetails.pan_number || "",
        });
      }

      // 5. Addresses
      if (dto.addresses && dto.addresses.length > 0) {
        employee.addresses = dto.addresses.map((a) =>
          addressRepo.create({
            type: a.type,
            door_no: a.door_no || "",
            street: a.street || "",
            village: a.village || "",
            city: a.city || "",
            district: a.district || "",
            state: a.state || "",
            country: a.country || "",
            pin_code: a.pin_code || "",
          })
        );
      }

      // 6. Contacts
      if (dto.contacts && dto.contacts.length > 0) {
        employee.contacts = dto.contacts.map((c) =>
          contactRepo.create({
            name: c.name || "",
            dob: c.dob || "",
            phone: c.phone || "",
            relation: c.relation || "",
            address: c.address || "",
            dependent: !!c.dependent,
          })
        );
      }

      // 7. Documents
      if (dto.documents && dto.documents.length > 0) {
        employee.documents = dto.documents.map((d) =>
          docRepo.create({
            file_name: d.file_name || "",
            file_type: d.file_type || "",
            file_url: d.file_url || "",
          })
        );
      }

      const savedEmployee = await employeeRepo.save(employee);

      // Usage tracking
      if (tenantId) {
        await this.subClient.incrementUsage(tenantId, "EMPLOYEE");
      }

      // Kafka sync to auth-service for tenant_user creation
      const officeEmail =
        savedEmployee.employmentDetails?.office_email || savedEmployee.email;
      const empBadgeId =
        savedEmployee.employmentDetails?.employeeId || savedEmployee.id;

      try {
        await this.kafkaService.emit("employee.events", {
          eventType: "EMPLOYEE_CREATED",
          eventVersion: 1,
          tenantId: tenantId,
          dbName: dbName,
          payload: {
            userId: savedEmployee.id,
            email: officeEmail,
            phone: savedEmployee.phone,
            firstName: savedEmployee.first_name,
            lastName: savedEmployee.last_name,
            department: savedEmployee.employmentDetails?.department,
            designation: savedEmployee.employmentDetails?.designation,
            employeeId: empBadgeId,
            role: dto.role || "EMPLOYEE",
            dbName: dbName,
          },
        });
      } catch (kErr: any) {
        this.logger.warn(`Kafka event dispatch deferred: ${kErr.message}`);
      }

      await this.cache.invalidateEmployeeCache(dbName, savedEmployee.id);

      return {
        success: true,
        message: `Employee ${savedEmployee.first_name} created successfully`,
        data: savedEmployee,
      };
    } catch (error: any) {
      this.logger.error(`Create employee error: ${error.message}`, error.stack);
      throw new HttpException(
        { success: false, message: error?.message || "Failed to create employee" },
        HttpStatus.BAD_REQUEST
      );
    }
  }

  async getAllEmployees(req: any, query: PaginationDto) {
    try {
      const dbName = this.getDbName(req);
      const connection = await this.connectionManager.getConnection(dbName);
      const employeeRepo = connection.getRepository(Employee);

      const page = Math.max(Number(query.page) || 1, 1);
      const limit = Math.max(Number(query.limit) || 10, 1);

      const cached = await this.cache.getAllEmployeesCache(dbName, page, limit);
      if (cached) {
        return {
          success: true,
          message: "Employees retrieved successfully (cache)",
          data: cached.data,
          total: cached.total,
          currentPage: page,
          totalPages: Math.ceil(cached.total / limit),
        };
      }

      const [employees, total] = await employeeRepo.findAndCount({
        relations: [
          "addresses",
          "employmentDetails",
          "bankDetails",
          "statutoryDetails",
          "contacts",
          "contract",
          "documents",
        ],
        skip: (page - 1) * limit,
        take: limit,
        order: { created_at: "DESC" },
      });

      await this.cache.cacheAllEmployees(dbName, page, limit, {
        data: employees,
        total,
      });

      return {
        success: true,
        message: "Employees retrieved successfully",
        data: employees,
        total,
        currentPage: page,
        totalPages: Math.ceil(total / limit),
      };
    } catch (error: any) {
      throw new HttpException(
        { success: false, message: error?.message || "Failed to fetch employees" },
        HttpStatus.BAD_REQUEST
      );
    }
  }

  async getByIdEmployee(req: any, id: string) {
    try {
      const dbName = this.getDbName(req);
      const cached = await this.cache.getEmployeeFromCache(dbName, id);
      if (cached) {
        return {
          success: true,
          message: "Employee retrieved successfully (cache)",
          data: cached,
        };
      }

      const connection = await this.connectionManager.getConnection(dbName);
      const employeeRepo = connection.getRepository(Employee);

      const isUUID =
        /^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/.test(
          id
        );
      const whereConditions: any[] = [
        { email: id },
        { employmentDetails: { employeeId: id } },
      ];
      if (isUUID) {
        whereConditions.push({ id });
      }

      const employee = await employeeRepo.findOne({
        where: whereConditions,
        relations: [
          "addresses",
          "employmentDetails",
          "bankDetails",
          "statutoryDetails",
          "contacts",
          "contract",
          "documents",
        ],
      });

      if (!employee) {
        throw new NotFoundException(`Employee with ID ${id} not found`);
      }

      await this.cache.cacheEmployee(dbName, id, employee);

      return {
        success: true,
        message: "Employee retrieved successfully",
        data: employee,
      };
    } catch (error: any) {
      throw new HttpException(
        { success: false, message: error?.message || "Failed to fetch employee" },
        error instanceof NotFoundException
          ? HttpStatus.NOT_FOUND
          : HttpStatus.BAD_REQUEST
      );
    }
  }

  async getByIdEmployeeforGRPC(dbName: string, id: string) {
    try {
      const connection = await this.connectionManager.getConnection(dbName);
      const employeeRepo = connection.getRepository(Employee);

      const cached = await this.cache.getEmployeeFromCache(dbName, id);
      if (cached) {
        return {
          success: true,
          message: "Employee retrieved successfully (cache)",
          data: cached,
        };
      }

      const isUUID =
        /^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/.test(
          id
        );
      const whereConditions: any[] = [
        { employmentDetails: { employeeId: id } },
      ];
      if (isUUID) {
        whereConditions.push({ id });
      }

      const employee = await employeeRepo.findOne({
        where: whereConditions,
        relations: [
          "addresses",
          "employmentDetails",
          "bankDetails",
          "statutoryDetails",
          "contacts",
          "contract",
          "documents",
        ],
      });

      if (!employee) {
        throw new NotFoundException(`Employee with ID ${id} not found`);
      }

      await this.cache.cacheEmployee(dbName, id, employee);

      return {
        success: true,
        message: "Employee retrieved successfully",
        data: employee,
      };
    } catch (error: any) {
      throw new HttpException(
        { success: false, message: error?.message },
        HttpStatus.BAD_REQUEST
      );
    }
  }

  async updateEmployee(req: any, id: string, dto: UpdateEmployeeDto) {
    try {
      const dbName = this.getDbName(req);
      const connection = await this.connectionManager.getConnection(dbName);
      const employeeRepo = connection.getRepository(Employee);
      const employmentRepo = connection.getRepository(EmploymentDetails);
      const contractRepo = connection.getRepository(EmployeeContract);
      const bankRepo = connection.getRepository(EmployeeBankDetails);
      const statutoryRepo = connection.getRepository(EmployeeStatutoryDetails);
      const addressRepo = connection.getRepository(EmployeeAddress);
      const contactRepo = connection.getRepository(EmployeeContact);
      const docRepo = connection.getRepository(EmployeeDocument);

      const employee = await employeeRepo.findOne({
        where: [{ id }, { employmentDetails: { employeeId: id } }],
        relations: [
          "addresses",
          "employmentDetails",
          "bankDetails",
          "statutoryDetails",
          "contacts",
          "contract",
          "documents",
        ],
      });

      if (!employee) {
        throw new NotFoundException(`Employee with ID ${id} not found`);
      }

      // 1. Basic Fields
      if (dto.first_name !== undefined) employee.first_name = dto.first_name;
      if (dto.last_name !== undefined) employee.last_name = dto.last_name;
      if (dto.email !== undefined) employee.email = dto.email;
      if (dto.phone !== undefined) employee.phone = dto.phone;
      if (dto.dob !== undefined) employee.dob = dto.dob ? new Date(dto.dob) : null;
      if (dto.gender !== undefined) employee.gender = dto.gender;
      if (dto.marital_status !== undefined) employee.marital_status = dto.marital_status;
      if (dto.nationality !== undefined) employee.nationality = dto.nationality;
      if (dto.is_reporting_manager !== undefined) {
        employee.is_reporting_manager = !!dto.is_reporting_manager;
        if (employee.employmentDetails) {
          employee.employmentDetails.is_reporting_manager = !!dto.is_reporting_manager;
        }
      }
      if (dto.employmentDetails?.is_reporting_manager !== undefined) {
        employee.is_reporting_manager = !!dto.employmentDetails.is_reporting_manager;
        if (employee.employmentDetails) {
          employee.employmentDetails.is_reporting_manager = !!dto.employmentDetails.is_reporting_manager;
        }
      }
      if (dto.metaData !== undefined) {
        employee.metaData = { ...employee.metaData, ...dto.metaData };
      }

      // 2. Employment Details
      if (dto.employmentDetails) {
        if (
          dto.employmentDetails.reporting_manager_id &&
          (dto.employmentDetails.reporting_manager_id === employee.id ||
            dto.employmentDetails.reporting_manager_id === employee.employmentDetails?.employeeId)
        ) {
          throw new HttpException(
            { success: false, message: "An employee cannot be their own reporting manager" },
            HttpStatus.BAD_REQUEST
          );
        }

        if (!employee.employmentDetails) {
          employee.employmentDetails = employmentRepo.create({
            employeeId: dto.employmentDetails.employeeId || id,
          });
        }
        if (dto.employmentDetails.employeeId) {
          employee.employmentDetails.employeeId = dto.employmentDetails.employeeId;
        }
        if (dto.employmentDetails.department !== undefined) {
          employee.employmentDetails.department = dto.employmentDetails.department;
        }
        if (dto.employmentDetails.designation !== undefined) {
          employee.employmentDetails.designation = dto.employmentDetails.designation;
        }
        if (dto.employmentDetails.reporting_manager_id !== undefined) {
          employee.employmentDetails.reporting_manager_id = dto.employmentDetails.reporting_manager_id;
        }
        if (dto.employmentDetails.reporting_manager !== undefined || dto.employmentDetails.reporting_manager_name !== undefined) {
          employee.employmentDetails.reporting_manager = dto.employmentDetails.reporting_manager || dto.employmentDetails.reporting_manager_name;
          employee.employmentDetails.reporting_manager_name = dto.employmentDetails.reporting_manager_name || dto.employmentDetails.reporting_manager;
        }
        if (dto.employmentDetails.office_email !== undefined) {
          employee.employmentDetails.office_email = dto.employmentDetails.office_email;
        }
        if (dto.employmentDetails.official_email !== undefined) {
          employee.employmentDetails.office_email = dto.employmentDetails.official_email;
        }
        if (dto.employmentDetails.employment_type !== undefined) {
          employee.employmentDetails.employment_type = dto.employmentDetails.employment_type;
        }
        if (dto.employmentDetails.work_mode !== undefined) {
          employee.employmentDetails.work_mode = dto.employmentDetails.work_mode;
        }
        if (dto.employmentDetails.work_location !== undefined) {
          employee.employmentDetails.work_location = dto.employmentDetails.work_location;
        }
        if (dto.employmentDetails.join_date !== undefined) {
          employee.employmentDetails.join_date = dto.employmentDetails.join_date
            ? new Date(dto.employmentDetails.join_date)
            : undefined;
        }
        if (dto.employmentDetails.exit_date !== undefined) {
          employee.employmentDetails.exit_date = dto.employmentDetails.exit_date
            ? new Date(dto.employmentDetails.exit_date)
            : undefined;
        }
      }

      // 3. Contract
      if (dto.contract) {
        if (!employee.contract) {
          employee.contract = contractRepo.create();
        }
        if (dto.contract.contract_type !== undefined) {
          employee.contract.contract_type = dto.contract.contract_type;
        }
        if (dto.contract.start_date !== undefined) {
          employee.contract.start_date = dto.contract.start_date
            ? new Date(dto.contract.start_date)
            : (undefined as any);
        }
        if (dto.contract.end_date !== undefined) {
          employee.contract.end_date = dto.contract.end_date
            ? new Date(dto.contract.end_date)
            : (undefined as any);
        }
      }

      // 4. Bank Details
      if (dto.bankDetails) {
        if (!employee.bankDetails) {
          employee.bankDetails = bankRepo.create();
        }
        if (dto.bankDetails.bank_name !== undefined) {
          employee.bankDetails.bank_name = dto.bankDetails.bank_name;
        }
        if (dto.bankDetails.account_no !== undefined) {
          employee.bankDetails.account_no = dto.bankDetails.account_no;
        }
        if (dto.bankDetails.ifsc_code !== undefined) {
          employee.bankDetails.ifsc_code = dto.bankDetails.ifsc_code;
        }
      }

      // 5. Statutory Details
      if (dto.statutoryDetails) {
        if (!employee.statutoryDetails) {
          employee.statutoryDetails = statutoryRepo.create();
        }
        if (dto.statutoryDetails.pf_number !== undefined) {
          employee.statutoryDetails.pf_number = dto.statutoryDetails.pf_number;
        }
        if (dto.statutoryDetails.esi_number !== undefined) {
          employee.statutoryDetails.esi_number = dto.statutoryDetails.esi_number;
        }
        if (dto.statutoryDetails.uan_number !== undefined) {
          employee.statutoryDetails.uan_number = dto.statutoryDetails.uan_number;
        }
        if (dto.statutoryDetails.aadhar_number !== undefined) {
          employee.statutoryDetails.aadhar_number = dto.statutoryDetails.aadhar_number;
        }
        if (dto.statutoryDetails.pan_number !== undefined) {
          employee.statutoryDetails.pan_number = dto.statutoryDetails.pan_number;
        }
      }

      // 6. Addresses (Sync)
      if (dto.addresses && Array.isArray(dto.addresses)) {
        await addressRepo.delete({ employee: { id: employee.id } });
        employee.addresses = dto.addresses.map((a) =>
          addressRepo.create({
            type: a.type,
            door_no: a.door_no || "",
            street: a.street || "",
            village: a.village || "",
            city: a.city || "",
            district: a.district || "",
            state: a.state || "",
            country: a.country || "",
            pin_code: a.pin_code || "",
            employee,
          })
        );
      }

      // 7. Contacts (Sync)
      if (dto.contacts && Array.isArray(dto.contacts)) {
        await contactRepo.delete({ employee: { id: employee.id } });
        employee.contacts = dto.contacts.map((c) =>
          contactRepo.create({
            name: c.name || "",
            dob: c.dob || "",
            phone: c.phone || "",
            relation: c.relation || "",
            address: c.address || "",
            dependent: !!c.dependent,
            employee,
          })
        );
      }

      // 8. Documents (Sync/Append)
      if (dto.documents && Array.isArray(dto.documents)) {
        await docRepo.delete({ employee: { id: employee.id } });
        employee.documents = dto.documents.map((d) =>
          docRepo.create({
            file_name: d.file_name || "",
            file_type: d.file_type || "",
            file_url: d.file_url || "",
            employee,
          })
        );
      }

      const savedEmployee = await employeeRepo.save(employee);

      await this.cache.invalidateEmployeeCache(dbName, employee.id);

      return {
        success: true,
        message: "Employee profile updated successfully",
        data: savedEmployee,
      };
    } catch (error: any) {
      this.logger.error(`Update employee error: ${error.message}`, error.stack);
      throw new HttpException(
        { success: false, message: error?.message || "Failed to update employee" },
        error instanceof NotFoundException
          ? HttpStatus.NOT_FOUND
          : HttpStatus.BAD_REQUEST
      );
    }
  }

  async bulkCreateEmployees(req: any, employeesDto: createEmployeeDto[]) {
    const dbName = this.getDbName(req);
    const tenant = req.tenant?.data || req.tenant;
    const tenantId = tenant?.id || tenant?.tenant_id || req.user?.tenantId;

    const connection = await this.connectionManager.getConnection(dbName);
    const employeeRepo = connection.getRepository(Employee);
    const employmentRepo = connection.getRepository(EmploymentDetails);
    const contractRepo = connection.getRepository(EmployeeContract);
    const bankRepo = connection.getRepository(EmployeeBankDetails);
    const statutoryRepo = connection.getRepository(EmployeeStatutoryDetails);
    const addressRepo = connection.getRepository(EmployeeAddress);
    const contactRepo = connection.getRepository(EmployeeContact);

    let successCount = 0;
    const errors: Array<{ index: number; name: string; reason: string }> = [];

    for (let i = 0; i < employeesDto.length; i++) {
      const dto = employeesDto[i];
      try {
        if (!dto.first_name || !dto.email) {
          errors.push({
            index: i + 1,
            name: dto.first_name || `Row ${i + 1}`,
            reason: "First name and email are required",
          });
          continue;
        }

        const employee = employeeRepo.create({
          first_name: dto.first_name,
          last_name: dto.last_name,
          email: dto.email,
          phone: dto.phone,
          dob: dto.dob ? new Date(dto.dob) : null,
          gender: dto.gender || "Male",
          marital_status: dto.marital_status || "Single",
          nationality: dto.nationality || "Indian",
          metaData: dto.metaData,
          is_active: true,
          is_deleted: false,
        });

        if (dto.employmentDetails) {
          employee.employmentDetails = employmentRepo.create({
            employeeId:
              dto.employmentDetails.employeeId ||
              dto.employee_code ||
              `EMP-${Math.floor(1000 + Math.random() * 9000)}`,
            department: dto.employmentDetails.department,
            designation: dto.employmentDetails.designation,
            office_email:
              dto.employmentDetails.office_email ||
              dto.employmentDetails.official_email ||
              dto.email,
            employment_type: dto.employmentDetails.employment_type || "full-time",
            work_mode: dto.employmentDetails.work_mode || "on-site",
            work_location: dto.employmentDetails.work_location,
            join_date: dto.employmentDetails.join_date
              ? new Date(dto.employmentDetails.join_date)
              : undefined,
            exit_date: dto.employmentDetails.exit_date
              ? new Date(dto.employmentDetails.exit_date)
              : undefined,
          });
        }

        if (dto.contract) {
          employee.contract = contractRepo.create({
            contract_type: dto.contract.contract_type || "permanent",
            start_date: dto.contract.start_date
              ? new Date(dto.contract.start_date)
              : undefined,
            end_date: dto.contract.end_date
              ? new Date(dto.contract.end_date)
              : undefined,
          });
        }

        if (dto.bankDetails) {
          employee.bankDetails = bankRepo.create({
            bank_name: dto.bankDetails.bank_name || "",
            account_no: dto.bankDetails.account_no || "",
            ifsc_code: dto.bankDetails.ifsc_code || "",
          });
        }

        if (dto.statutoryDetails) {
          employee.statutoryDetails = statutoryRepo.create({
            pf_number: dto.statutoryDetails.pf_number || "",
            esi_number: dto.statutoryDetails.esi_number || "",
            uan_number: dto.statutoryDetails.uan_number || "",
            aadhar_number: dto.statutoryDetails.aadhar_number || "",
            pan_number: dto.statutoryDetails.pan_number || "",
          });
        }

        if (dto.addresses && dto.addresses.length > 0) {
          employee.addresses = dto.addresses.map((a) =>
            addressRepo.create({
              type: a.type,
              door_no: a.door_no || "",
              street: a.street || "",
              village: a.village || "",
              city: a.city || "",
              district: a.district || "",
              state: a.state || "",
              country: a.country || "",
              pin_code: a.pin_code || "",
            })
          );
        }

        if (dto.contacts && dto.contacts.length > 0) {
          employee.contacts = dto.contacts.map((c) =>
            contactRepo.create({
              name: c.name || "",
              dob: c.dob || "",
              phone: c.phone || "",
              relation: c.relation || "",
              address: c.address || "",
              dependent: !!c.dependent,
            })
          );
        }

        const saved = await employeeRepo.save(employee);
        successCount++;

        if (tenantId) {
          await this.subClient.incrementUsage(tenantId, "EMPLOYEE");
        }

        try {
          await this.kafkaService.emit("employee.events", {
            eventType: "EMPLOYEE_CREATED",
            eventVersion: 1,
            tenantId: tenantId,
            payload: {
              userId: saved.id,
              email: saved.employmentDetails?.office_email || saved.email,
              phone: saved.phone,
              firstName: saved.first_name,
              lastName: saved.last_name,
              department: saved.employmentDetails?.department,
              designation: saved.employmentDetails?.designation,
              employeeId: saved.employmentDetails?.employeeId || saved.id,
              role: dto.role || "EMPLOYEE",
            },
          });
        } catch {}
      } catch (err: any) {
        errors.push({
          index: i + 1,
          name: dto.first_name || `Row ${i + 1}`,
          reason: err.message || "Failed to save record",
        });
      }
    }

    await this.cache.invalidateEmployeeCache(dbName);

    return {
      success: true,
      message: `Bulk import completed: ${successCount} imported, ${errors.length} failed`,
      importedCount: successCount,
      errors,
    };
  }

  async getReportingManagers(req: any) {
    const dbName = this.getDbName(req);
    const connection = await this.connectionManager.getConnection(dbName);
    const employeeRepo = connection.getRepository(Employee);

    let managers = await employeeRepo.find({
      where: {
        is_reporting_manager: true,
        is_active: true,
        is_deleted: false,
      },
      relations: ["employmentDetails"],
      order: {
        first_name: "ASC",
      },
    });

    if (!managers || managers.length === 0) {
      managers = await employeeRepo.find({
        where: {
          is_active: true,
          is_deleted: false,
        },
        relations: ["employmentDetails"],
        order: {
          first_name: "ASC",
        },
      });
    }

    return {
      success: true,
      message: "Reporting managers fetched successfully",
      data: managers,
      total: managers.length,
    };
  }
}