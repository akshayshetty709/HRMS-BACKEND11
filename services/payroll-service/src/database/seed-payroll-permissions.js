const path = require('path');
const { Client } = require(path.join(process.cwd(), 'node_modules/pg'));

async function seedPayrollPermissions() {
  const client = new Client({
    host: 'localhost',
    port: 5432,
    user: 'hrms_pg',
    password: 'hrms_pg',
    database: 'tenant_csktech_00002',
  });

  const payrollPermissions = [
    { code: 'payroll.details.read', name: 'Read Employee Payroll Details', module: 'payroll', resource: 'employee_details', action: 'read', is_sensitive: false },
    { code: 'payroll.details.create', name: 'Create Employee Payroll Details', module: 'payroll', resource: 'employee_details', action: 'create', is_sensitive: false },
    { code: 'payroll.details.update', name: 'Update Employee Payroll Details', module: 'payroll', resource: 'employee_details', action: 'update', is_sensitive: false },
    { code: 'payroll.details.delete', name: 'Delete Employee Payroll Details', module: 'payroll', resource: 'employee_details', action: 'delete', is_sensitive: false },
    { code: 'payroll.details.manage', name: 'Manage Employee Payroll Details', module: 'payroll', resource: 'employee_details', action: 'manage', is_sensitive: false },
    { code: 'payroll.salary.read', name: 'Read Sensitive Salary Figures', module: 'payroll', resource: 'salary', action: 'read', is_sensitive: true },
    { code: 'payroll.salary.manage', name: 'Manage Salary Components & Rates', module: 'payroll', resource: 'salary', action: 'manage', is_sensitive: true },
    { code: 'payroll.run.create', name: 'Create & Calculate Payroll Runs', module: 'payroll', resource: 'payroll_run', action: 'create', is_sensitive: false },
    { code: 'payroll.run.approve', name: 'Approve & Lock Payroll Runs', module: 'payroll', resource: 'payroll_run', action: 'approve', is_sensitive: false },
    { code: 'payroll.run.process', name: 'Process & Mark Payroll Paid', module: 'payroll', resource: 'payroll_run', action: 'process', is_sensitive: false },
    { code: 'payslip.read', name: 'Read Payslips', module: 'payroll', resource: 'payslip', action: 'read', is_sensitive: false },
    { code: 'payslip.create', name: 'Create Payslips', module: 'payroll', resource: 'payslip', action: 'create', is_sensitive: false },
    { code: 'payslip.update', name: 'Update Payslips', module: 'payroll', resource: 'payslip', action: 'update', is_sensitive: false },
    { code: 'payslip.delete', name: 'Delete Payslips', module: 'payroll', resource: 'payslip', action: 'delete', is_sensitive: false },
    { code: 'loan.read', name: 'Read Loans', module: 'payroll', resource: 'loan', action: 'read', is_sensitive: false },
    { code: 'reimbursement.read', name: 'Read Reimbursements', module: 'payroll', resource: 'reimbursement', action: 'read', is_sensitive: false },
    { code: 'contract.read', name: 'Read Contracts', module: 'payroll', resource: 'contract', action: 'read', is_sensitive: false },
    { code: 'income_tax.read', name: 'Read Income Tax', module: 'payroll', resource: 'income_tax', action: 'read', is_sensitive: false },
  ];

  try {
    await client.connect();
    console.log('Connected to tenant DB...');

    for (const p of payrollPermissions) {
      await client.query(`
        INSERT INTO tenant_permissions (id, module, resource, action, code, name, description, is_system_permission, is_sensitive, created_at, updated_at)
        VALUES (gen_random_uuid(), $1, $2, $3, $4, $5, $5, true, $6, NOW(), NOW())
        ON CONFLICT (code) DO UPDATE 
        SET module = EXCLUDED.module, resource = EXCLUDED.resource, action = EXCLUDED.action, name = EXCLUDED.name, is_sensitive = EXCLUDED.is_sensitive;
      `, [p.module, p.resource, p.action, p.code, p.name, p.is_sensitive]);
    }
    console.log(`Successfully ensured ${payrollPermissions.length} permissions in tenant_permissions.`);

    // Link to admin roles
    const rolesRes = await client.query(`
      SELECT id, code FROM tenant_roles 
      WHERE UPPER(code) IN ('SUPER_ADMIN', 'TENANT_OWNER', 'HR_ADMIN', 'HR_MANAGER', 'PAYROLL_ADMIN', 'ADMIN')
    `);

    for (const r of rolesRes.rows) {
      for (const p of payrollPermissions) {
        const permRes = await client.query(`SELECT id FROM tenant_permissions WHERE code = $1 LIMIT 1`, [p.code]);
        if (permRes.rows.length > 0) {
          const permId = permRes.rows[0].id;
          await client.query(`
            INSERT INTO tenant_role_permissions (id, role_id, permission_id, scope, created_at, updated_at)
            VALUES (gen_random_uuid(), $1, $2, 'all', NOW(), NOW())
            ON CONFLICT DO NOTHING;
          `, [r.id, permId]);
        }
      }
      console.log(`Assigned payroll permissions to role: ${r.code}`);
    }
  } catch (err) {
    console.error('Seed error:', err.message);
  } finally {
    await client.end();
  }
}

seedPayrollPermissions();
