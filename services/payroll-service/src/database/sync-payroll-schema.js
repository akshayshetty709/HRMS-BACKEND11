const path = require('path');
const { Client } = require(path.join(process.cwd(), 'node_modules/pg'));

async function syncPayrollSchema() {
  const dbs = ['tenant_csktech_00002', 'hrms_pg_db'];

  for (const dbName of dbs) {
    const client = new Client({
      host: 'localhost',
      port: 5432,
      user: 'hrms_pg',
      password: 'hrms_pg',
      database: dbName,
    });

    try {
      await client.connect();
      console.log(`\n=== SYNCING PAYROLL SCHEMA FOR DATABASE: ${dbName} ===`);

      // 1. employee_payroll_details table
      await client.query(`
        CREATE TABLE IF NOT EXISTS employee_payroll_details (
          id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          tenant_id VARCHAR(255) NOT NULL,
          employee_id VARCHAR(255) NOT NULL,
          employee_name VARCHAR(255) NOT NULL,
          employee_code VARCHAR(100),
          department VARCHAR(255),
          designation VARCHAR(255),
          employment_type VARCHAR(100),
          joining_date DATE,
          payroll_status VARCHAR(50) DEFAULT 'active',
          salary_structure_id VARCHAR(255),
          salary_structure_name VARCHAR(255),
          basic_salary NUMERIC(15,2) NOT NULL DEFAULT 0,
          gross_salary NUMERIC(15,2) NOT NULL DEFAULT 0,
          net_salary NUMERIC(15,2) NOT NULL DEFAULT 0,
          currency VARCHAR(10) DEFAULT 'USD',
          earnings_components JSONB DEFAULT '[]'::jsonb,
          deductions_components JSONB DEFAULT '[]'::jsonb,
          overtime_eligible BOOLEAN DEFAULT true,
          overtime_rate_type VARCHAR(50) DEFAULT 'multiplier',
          overtime_rate NUMERIC(8,2) DEFAULT 1.5,
          shift_id VARCHAR(255),
          payment_mode VARCHAR(50) DEFAULT 'Bank Transfer',
          bank_name VARCHAR(255),
          account_number VARCHAR(100),
          ifsc_code VARCHAR(100),
          pan_number VARCHAR(100),
          pf_number VARCHAR(100),
          uan_number VARCHAR(100),
          esi_number VARCHAR(100),
          effective_from DATE,
          effective_to DATE,
          is_active BOOLEAN DEFAULT true,
          created_at TIMESTAMPTZ DEFAULT NOW(),
          updated_at TIMESTAMPTZ DEFAULT NOW()
        );
        CREATE INDEX IF NOT EXISTS idx_emp_payroll_tenant_emp ON employee_payroll_details (tenant_id, employee_id);
      `);
      console.log('✔ employee_payroll_details table ready');

      // 2. payroll_runs table
      await client.query(`
        CREATE TABLE IF NOT EXISTS payroll_runs (
          id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          tenant_id VARCHAR(255) NOT NULL,
          batch_name VARCHAR(255) NOT NULL,
          month INT NOT NULL,
          year INT NOT NULL,
          start_date DATE NOT NULL,
          end_date DATE NOT NULL,
          status VARCHAR(50) DEFAULT 'draft',
          total_gross NUMERIC(15,2) DEFAULT 0,
          total_deductions NUMERIC(15,2) DEFAULT 0,
          total_net NUMERIC(15,2) DEFAULT 0,
          total_overtime_pay NUMERIC(15,2) DEFAULT 0,
          total_lop_deductions NUMERIC(15,2) DEFAULT 0,
          employees_count INT DEFAULT 0,
          notes TEXT,
          processed_by VARCHAR(255),
          processed_at TIMESTAMPTZ,
          confirmed_by VARCHAR(255),
          confirmed_at TIMESTAMPTZ,
          approved_by VARCHAR(255),
          approved_at TIMESTAMPTZ,
          locked_by VARCHAR(255),
          locked_at TIMESTAMPTZ,
          paid_at TIMESTAMPTZ,
          created_at TIMESTAMPTZ DEFAULT NOW(),
          updated_at TIMESTAMPTZ DEFAULT NOW()
        );
        CREATE INDEX IF NOT EXISTS idx_payroll_runs_tenant_period ON payroll_runs (tenant_id, year, month);
      `);
      console.log('✔ payroll_runs table ready');

      // 3. payroll_entries table
      await client.query(`
        CREATE TABLE IF NOT EXISTS payroll_entries (
          id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          tenant_id VARCHAR(255) NOT NULL,
          payroll_run_id VARCHAR(255),
          employee_id VARCHAR(255) NOT NULL,
          employee_name VARCHAR(255) NOT NULL,
          employee_code VARCHAR(100),
          department VARCHAR(255),
          designation VARCHAR(255),
          payslip_number VARCHAR(100),
          batch_name VARCHAR(255),
          start_date DATE NOT NULL,
          end_date DATE NOT NULL,
          basic_salary NUMERIC(15,2) DEFAULT 0,
          hra NUMERIC(15,2) DEFAULT 0,
          allowances NUMERIC(15,2) DEFAULT 0,
          bonuses NUMERIC(15,2) DEFAULT 0,
          overtime NUMERIC(15,2) DEFAULT 0,
          overtime_hours NUMERIC(8,2) DEFAULT 0,
          gross_salary NUMERIC(15,2) DEFAULT 0,
          total_earnings NUMERIC(15,2) DEFAULT 0,
          income_tax NUMERIC(15,2) DEFAULT 0,
          provident_fund NUMERIC(15,2) DEFAULT 0,
          insurance NUMERIC(15,2) DEFAULT 0,
          loan_deduction NUMERIC(15,2) DEFAULT 0,
          lop_deduction NUMERIC(15,2) DEFAULT 0,
          total_deductions NUMERIC(15,2) DEFAULT 0,
          net_salary NUMERIC(15,2) DEFAULT 0,
          status VARCHAR(50) DEFAULT 'Draft',
          payment_method VARCHAR(50) DEFAULT 'Bank Transfer',
          bank_name VARCHAR(255),
          account_number VARCHAR(100),
          attendance_days NUMERIC(8,2) DEFAULT 0,
          working_days INT DEFAULT 0,
          lop_days NUMERIC(8,2) DEFAULT 0,
          breakdown_json JSONB DEFAULT '{}'::jsonb,
          generated_at TIMESTAMPTZ DEFAULT NOW(),
          paid_at TIMESTAMPTZ,
          created_at TIMESTAMPTZ DEFAULT NOW(),
          updated_at TIMESTAMPTZ DEFAULT NOW()
        );
        CREATE INDEX IF NOT EXISTS idx_payroll_entries_tenant_emp ON payroll_entries (tenant_id, employee_id);
        CREATE INDEX IF NOT EXISTS idx_payroll_entries_run ON payroll_entries (payroll_run_id);
      `);
      console.log('✔ payroll_entries table ready');

      // 4. payroll_attendance_snapshots table
      await client.query(`
        CREATE TABLE IF NOT EXISTS payroll_attendance_snapshots (
          id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          tenant_id VARCHAR(255) NOT NULL,
          payroll_entry_id VARCHAR(255) NOT NULL,
          employee_id VARCHAR(255) NOT NULL,
          period_start DATE NOT NULL,
          period_end DATE NOT NULL,
          calendar_days INT NOT NULL,
          working_days INT NOT NULL,
          present_days NUMERIC(8,2) NOT NULL,
          absent_days NUMERIC(8,2) NOT NULL,
          half_days NUMERIC(8,2) NOT NULL,
          late_days INT NOT NULL,
          paid_leave_days NUMERIC(8,2) NOT NULL,
          unpaid_leave_days NUMERIC(8,2) NOT NULL,
          total_worked_hours NUMERIC(10,2) NOT NULL,
          expected_hours NUMERIC(10,2) NOT NULL,
          overtime_hours NUMERIC(10,2) NOT NULL,
          hourly_rate NUMERIC(15,2) NOT NULL,
          overtime_amount NUMERIC(15,2) NOT NULL,
          lop_deduction_amount NUMERIC(15,2) NOT NULL,
          raw_attendance_logs JSONB DEFAULT '[]'::jsonb,
          created_at TIMESTAMPTZ DEFAULT NOW()
        );
        CREATE INDEX IF NOT EXISTS idx_payroll_att_snap_entry ON payroll_attendance_snapshots (payroll_entry_id);
      `);
      console.log('✔ payroll_attendance_snapshots table ready');

    } catch (err) {
      console.error(`Error syncing for ${dbName}:`, err.message);
    } finally {
      await client.end();
    }
  }
}

syncPayrollSchema();
