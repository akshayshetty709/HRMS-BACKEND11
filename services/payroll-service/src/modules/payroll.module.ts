import { MiddlewareConsumer, Module, NestModule } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { PayrollController } from "../controllers/payroll.controller";
import { PayrollDashboardController } from "../controllers/payroll-dashboard.controller";
import { PayslipController } from "../controllers/payslip.controller";
import { PayrollLoanController } from "../controllers/payroll-loan.controller";
import { PayrollReimbursementController } from "../controllers/payroll-reimbursement.controller";
import { PayrollContractController } from "../controllers/payroll-contract.controller";
import { PayrollIncomeTaxController } from "../controllers/payroll-income-tax.controller";
import { PayrollConfigController } from "../controllers/payroll-config.controller";
import { EmployeePayrollDetailsController } from "../controllers/employee_payroll_details.controller";

import { PayrollComponents } from "../Entities/payroll_components.entity";
import { PayrollEntries } from "../Entities/payroll_entries.entity";
import { PayrollComponentsEntry } from "../Entities/payroll_entry_components.entity";
import { PayrollLock } from "../Entities/payroll.lock.entity";
import { PayrollRuns } from "../Entities/payroll.runs.entity";
import { SalaryStructures } from "../Entities/salary_structures.entity";
import { SalaryStructureComponents } from "../Entities/salary_structute_components.entity";
import { EmployeeSalary } from "../Entities/employee_salary.entity";
import { PayrollLoans } from "../Entities/payroll_loans.entity";
import { PayrollLoanRepayments } from "../Entities/payroll_loan_repayments.entity";
import { PayrollReimbursements } from "../Entities/payroll_reimbursements.entity";
import { PayrollContracts } from "../Entities/payroll_contracts.entity";
import { PayrollIncomeTax } from "../Entities/payroll_income_tax.entity";
import { PayrollConfiguration } from "../Entities/payroll_configuration.entity";
import { PayrollAuditLogs } from "../Entities/payroll_audit_logs.entity";
import { EmployeePayrollDetails } from "../Entities/employee_payroll_details.entity";
import { PayrollAttendanceSnapshot } from "../Entities/payroll_attendance_snapshot.entity";

import { PayrollCalculationService } from "../services/payroll_calculation.service";
import { PayrollComponentService } from "../services/payroll_component.service";
import { PayrollDashboardService } from "../services/payroll_dashboard.service";
import { PayslipService } from "../services/payslip.service";
import { PayrollLoanService } from "../services/payroll_loan.service";
import { PayrollReimbursementService } from "../services/payroll_reimbursement.service";
import { PayrollContractService } from "../services/payroll_contract.service";
import { PayrollIncomeTaxService } from "../services/payroll_income_tax.service";
import { PayrollConfigService } from "../services/payroll_config.service";
import { PayrollAuditService } from "../services/payroll_audit.service";
import { EmployeePayrollDetailsService } from "../services/employee_payroll_details.service";
import { PayrollPeriodService } from "../services/payroll_period.service";
import { PayslipPdfService } from "../services/payslip_pdf.service";
import { ConnectionManagerService } from "../config/db_connection_manager.service";
import { payrollLockGrpc } from "../gRPC/controllers/payroll-lock.grpc.controller";
import { EventBusService } from "../kafka/event-bus.service";
import { JwtAuthGuard } from "src/guards/jwt_auth.guard";
import { TenantGuard } from "src/guards/tenant.guard";
import { SubscriptionGuard } from "src/guards/subscription.guard";
import { PermissionGuard } from "src/guards/permission.guard";
import { JwtStrategy } from "src/guards/jwt.strategy.service";
import { SubscriptionClientService } from "src/clients/subscriptionClient.service";
import { ClientTenantService } from "src/clients/clientTenant.service";
import { TenantMiddleware } from "src/guards/tenant.middleware";
import { RedisClientModule } from "src/redis/redis.module";

@Module({
    imports: [
        TypeOrmModule.forFeature([
            PayrollComponents,
            PayrollEntries,
            PayrollComponentsEntry,
            PayrollLock,
            PayrollRuns,
            SalaryStructures,
            SalaryStructureComponents,
            EmployeeSalary,
            PayrollLoans,
            PayrollLoanRepayments,
            PayrollReimbursements,
            PayrollContracts,
            PayrollIncomeTax,
            PayrollConfiguration,
            PayrollAuditLogs,
            EmployeePayrollDetails,
            PayrollAttendanceSnapshot,
        ]),
        RedisClientModule
    ],
    controllers: [
        PayrollController,
        PayrollDashboardController,
        PayslipController,
        PayrollLoanController,
        PayrollReimbursementController,
        PayrollContractController,
        PayrollIncomeTaxController,
        PayrollConfigController,
        EmployeePayrollDetailsController,
    ],
    providers: [
        PayrollCalculationService,
        PayrollComponentService,
        PayrollDashboardService,
        PayslipService,
        PayrollLoanService,
        PayrollReimbursementService,
        PayrollContractService,
        PayrollIncomeTaxService,
        PayrollConfigService,
        PayrollAuditService,
        EmployeePayrollDetailsService,
        ConnectionManagerService,
        payrollLockGrpc,
        EventBusService,
        JwtAuthGuard,
        TenantGuard,
        SubscriptionGuard,
        PermissionGuard,
        JwtStrategy,
        PayrollPeriodService,
        PayslipPdfService,
        ConnectionManagerService,
        SubscriptionClientService,
        ClientTenantService
    ],
    exports: [
        PayrollCalculationService,
        PayrollComponentService,
        PayrollDashboardService,
        PayslipService,
        PayrollLoanService,
        PayrollReimbursementService,
        PayrollContractService,
        PayrollIncomeTaxService,
        PayrollConfigService,
        PayrollAuditService,
        EmployeePayrollDetailsService,
        PayrollPeriodService,
        PayslipPdfService,
        ConnectionManagerService,
        payrollLockGrpc,
        EventBusService,
    ]
})
export class PayrollModule implements NestModule{
    configure(consumer: MiddlewareConsumer) {
        consumer.apply(TenantMiddleware).forRoutes("*")
    }
}
