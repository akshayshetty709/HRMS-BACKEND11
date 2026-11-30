import { Module } from '@nestjs/common';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ConfigModule } from '@nestjs/config';
import { PayrollModule } from './modules/payroll.module';
import { PayrollComponents } from './Entities/payroll_components.entity';
import { PayrollEntries } from './Entities/payroll_entries.entity';
import { PayrollLock } from './Entities/payroll.lock.entity';
import { PayrollRuns } from './Entities/payroll.runs.entity';
import { SalaryStructureComponents } from './Entities/salary_structute_components.entity';
import { SalaryStructures } from './Entities/salary_structures.entity';
import { EmployeeSalary } from './Entities/employee_salary.entity';
import { PayrollComponentsEntry } from './Entities/payroll_entry_components.entity';
import { PayrollLoans } from './Entities/payroll_loans.entity';
import { PayrollLoanRepayments } from './Entities/payroll_loan_repayments.entity';
import { PayrollReimbursements } from './Entities/payroll_reimbursements.entity';
import { PayrollContracts } from './Entities/payroll_contracts.entity';
import { PayrollIncomeTax } from './Entities/payroll_income_tax.entity';
import { PayrollConfiguration } from './Entities/payroll_configuration.entity';
import { PayrollAuditLogs } from './Entities/payroll_audit_logs.entity';
import { EmployeePayrollDetails } from './Entities/employee_payroll_details.entity';
import { PayrollAttendanceSnapshot } from './Entities/payroll_attendance_snapshot.entity';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: '.env'
    }),
    TypeOrmModule.forRootAsync({
      useFactory: () => {
        return {
          type: 'postgres',
          host: process.env.PG_HOST || 'aws-0-ap-south-1.pooler.supabase.com' || 'aws-0-ap-south-1.pooler.supabase.com',
          port: Number(process.env.PG_PORT) || 5432,
          username: process.env.PG_USER || 'postgres.rpobqsvvmvktjxiimzfo' || 'postgres',
          password: process.env.PG_PASS || 'hrms_pg',
          ssl: (process.env.PG_SSL === 'true' || Boolean(process.env.PG_HOST?.includes('supabase')) || !process.env.PG_HOST || process.env.PG_HOST === 'aws-0-ap-south-1.pooler.supabase.com') ? { rejectUnauthorized: false } : false,
          database: process.env.PG_DB || 'hrms_pg_db',
          entities: [
            PayrollComponents,
            PayrollEntries,
            PayrollLock,
            PayrollRuns,
            SalaryStructureComponents,
            SalaryStructures,
            EmployeeSalary,
            PayrollComponentsEntry,
            PayrollLoans,
            PayrollLoanRepayments,
            PayrollReimbursements,
            PayrollContracts,
            PayrollIncomeTax,
            PayrollConfiguration,
            PayrollAuditLogs,
            EmployeePayrollDetails,
            PayrollAttendanceSnapshot
          ],
          synchronize: true,
          migrationsRun: false,
        };
      },
    }),
    PayrollModule
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
