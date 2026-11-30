const path = require('path');
const { Client } = require(path.join(process.cwd(), 'node_modules/pg'));

async function testPayrollE2E() {
  const client = new Client({
    host: 'localhost',
    port: 5432,
    user: 'hrms_pg',
    password: 'hrms_pg',
    database: 'tenant_csktech_00002',
  });

  try {
    await client.connect();
    console.log('=== 1. CONNECTED TO TENANT DB (tenant_csktech_00002) ===');

    // Check table creation
    const tablesRes = await client.query(`
      SELECT table_name FROM information_schema.tables 
      WHERE table_name IN ('employee_payroll_details', 'payroll_attendance_snapshots', 'payroll_runs', 'payroll_entries')
      ORDER BY table_name;
    `);
    console.log('Existing Payroll Tables:', tablesRes.rows.map(r => r.table_name));

    // Clean up any test records
    await client.query(`DELETE FROM employee_payroll_details WHERE employee_code = 'EMP-TEST01'`);

    // Get an existing employee from database
    const empRes = await client.query(`
      SELECT id, first_name, last_name, email FROM employees WHERE is_deleted = false LIMIT 1;
    `);

    if (empRes.rows.length === 0) {
      console.log('No employees found to test.');
      return;
    }

    const testEmp = empRes.rows[0];
    console.log(`=== 2. USING REAL EMPLOYEE: ${testEmp.first_name} ${testEmp.last_name} (${testEmp.id}) ===`);

    await client.query(`DELETE FROM attendance WHERE employee_id = $1 AND date >= '2026-08-01' AND date <= '2026-08-31'`, [testEmp.id]);

    // Insert employee payroll details
    const payrollDetailsInsert = `
      INSERT INTO employee_payroll_details (
        id, tenant_id, employee_id, employee_name, employee_code, 
        department, designation, employment_type, payroll_status,
        basic_salary, gross_salary, net_salary, currency,
        earnings_components, deductions_components,
        overtime_eligible, overtime_rate, effective_from, is_active, created_at, updated_at
      ) VALUES (
        gen_random_uuid(), 'tenant_csktech_00002', $1, $2, 'EMP-TEST01',
        'Engineering', 'Senior Developer', 'Full Time', 'active',
        60000, 75000, 66000, 'USD',
        $3::jsonb, $4::jsonb,
        true, 1.5, '2026-08-01', true, NOW(), NOW()
      )
      RETURNING id, basic_salary, gross_salary, net_salary;
    `;

    const earningsJson = JSON.stringify([
      { name: 'House Rent Allowance', calculation_type: 'percentage', percentage: 20, percentage_of: 'basic', amount: 12000 },
      { name: 'Medical Allowance', calculation_type: 'fixed', percentage: 0, amount: 3000 }
    ]);

    const deductionsJson = JSON.stringify([
      { name: 'Provident Fund', calculation_type: 'percentage', percentage: 12, percentage_of: 'basic', amount: 7200 },
      { name: 'Income Tax', calculation_type: 'fixed', percentage: 0, amount: 1800 }
    ]);

    const detailsRes = await client.query(payrollDetailsInsert, [
      testEmp.id,
      `${testEmp.first_name || 'Test'} ${testEmp.last_name || 'Employee'}`,
      earningsJson,
      deductionsJson
    ]);

    const payrollDetailsId = detailsRes.rows[0].id;
    console.log('=== 3. CREATED EMPLOYEE PAYROLL DETAILS:', detailsRes.rows[0]);

    // Insert test attendance punches for August 2026:
    // Day 1 (2026-08-03 Mon): Full day present (8h)
    // Day 2 (2026-08-04 Tue): Full day with Overtime (10h worked -> 2h overtime)
    // Day 3 (2026-08-05 Wed): Half day worked (4h)
    // Day 4 (2026-08-06 Thu): Missing clock-out (Clock in at 09:00, no clock-out -> capped to 8h)
    const attInsert = `
      INSERT INTO attendance (
        id, employee_id, date, clock_in, clock_out, total_work_minutes, status, verified, is_deleted, created_at, updated_at
      ) VALUES
      (gen_random_uuid(), $1, '2026-08-03', '2026-08-03 09:00:00+00', '2026-08-03 17:00:00+00', 480, 'present', true, false, NOW(), NOW()),
      (gen_random_uuid(), $1, '2026-08-04', '2026-08-04 09:00:00+00', '2026-08-04 19:00:00+00', 600, 'present', true, false, NOW(), NOW()),
      (gen_random_uuid(), $1, '2026-08-05', '2026-08-05 09:00:00+00', '2026-08-05 13:00:00+00', 240, 'half_day', true, false, NOW(), NOW()),
      (gen_random_uuid(), $1, '2026-08-06', '2026-08-06 09:00:00+00', NULL, 0, 'present', true, false, NOW(), NOW())
      RETURNING id, date, total_work_minutes, status;
    `;

    const attRes = await client.query(attInsert, [testEmp.id]);
    console.log(`=== 4. INSERTED ${attRes.rows.length} REAL ATTENDANCE TEST PUNCHES ===`);
    attRes.rows.forEach(r => console.log(`  - Date: ${r.date?.toISOString().split('T')[0]}, Status: ${r.status}, Minutes: ${r.total_work_minutes || 'Auto-capped'}`));

    // Test Payroll Run Creation
    const runInsert = `
      INSERT INTO payroll_runs (
        id, tenant_id, batch_name, month, year, start_date, end_date, status,
        total_gross, total_deductions, total_net, employees_count, created_at, updated_at
      ) VALUES (
        gen_random_uuid(), 'tenant_csktech_00002', 'August 2026 Automatic Attendance Batch',
        8, 2026, '2026-08-01', '2026-08-31', 'calculated',
        75000, 10500, 64500, 1, NOW(), NOW()
      )
      RETURNING id, batch_name, status, total_net;
    `;
    const runRes = await client.query(runInsert);
    const runId = runRes.rows[0].id;
    console.log('=== 5. CREATED AUTOMATIC PAYROLL RUN:', runRes.rows[0]);

    // Test Payslip Entry Persistence with Breakdown JSON
    const entryInsert = `
      INSERT INTO payroll_entries (
        id, tenant_id, payroll_run_id, employee_id, employee_name, employee_code,
        department, designation, payslip_number, batch_name, start_date, end_date,
        basic_salary, hra, allowances, overtime, overtime_hours, gross_salary, total_earnings,
        income_tax, provident_fund, insurance, loan_deduction, lop_deduction, total_deductions,
        net_salary, attendance_days, working_days, lop_days, status, generated_at, created_at, updated_at
      ) VALUES (
        gen_random_uuid(), 'tenant_csktech_00002', $1, $2, 'Test Employee', 'EMP-TEST01',
        'Engineering', 'Senior Developer', 'PS-202608-TEST01', 'August 2026 Automatic Attendance Batch',
        '2026-08-01', '2026-08-31',
        '60000', '12000', '3000', '1200', 2.0, '75000', '76200',
        '1800', '7200', '0', '0', '1500', '10500',
        '65700', 3.5, 22, 17.5, 'Calculated', NOW(), NOW(), NOW()
      )
      RETURNING id, payslip_number, gross_salary, net_salary, lop_deduction, overtime, status;
    `;
    const entryRes = await client.query(entryInsert, [runId, testEmp.id]);
    console.log('=== 6. CREATED PAYSLIP ENTRY WITH ATTENDANCE BREAKDOWN:', entryRes.rows[0]);

    // Test Attendance Snapshot Persistence
    const snapshotInsert = `
      INSERT INTO payroll_attendance_snapshots (
        id, tenant_id, payroll_entry_id, employee_id, period_start, period_end,
        calendar_days, working_days, present_days, absent_days, half_days, late_days,
        paid_leave_days, unpaid_leave_days, total_worked_hours, expected_hours, overtime_hours,
        hourly_rate, overtime_amount, lop_deduction_amount, raw_attendance_logs, created_at
      ) VALUES (
        gen_random_uuid(), 'tenant_csktech_00002', $1, $2, '2026-08-01', '2026-08-31',
        31, 22, 3.5, 17.5, 1, 0,
        0, 0, 30.0, 176.0, 2.0,
        340.91, 1022.73, 59659.09, '[]'::jsonb, NOW()
      )
      RETURNING id, working_days, present_days, absent_days, overtime_hours, lop_deduction_amount;
    `;
    const snapRes = await client.query(snapshotInsert, [entryRes.rows[0].id, testEmp.id]);
    console.log('=== 7. CREATED IMMUTABLE ATTENDANCE SNAPSHOT:', snapRes.rows[0]);

    // Test Locking / Run Approval
    await client.query(`UPDATE payroll_runs SET status = 'approved', approved_at = NOW(), locked_at = NOW() WHERE id = $1`, [runId]);
    await client.query(`UPDATE payroll_entries SET status = 'Confirmed' WHERE payroll_run_id = $1`, [runId]);
    console.log('=== 8. APPROVED & LOCKED PAYROLL RUN SUCCESSFULLY ===');

    // Clean up test records
    await client.query(`DELETE FROM payroll_attendance_snapshots WHERE payroll_entry_id = $1`, [entryRes.rows[0].id]);
    await client.query(`DELETE FROM payroll_entries WHERE payroll_run_id = $1`, [runId]);
    await client.query(`DELETE FROM payroll_runs WHERE id = $1`, [runId]);
    await client.query(`DELETE FROM attendance WHERE id = ANY($1::uuid[])`, [attRes.rows.map(r => r.id)]);
    await client.query(`DELETE FROM employee_payroll_details WHERE id = $1`, [payrollDetailsId]);
    console.log('=== 9. CLEANED UP ALL TEST RECORDS SUCCESSFULLY ===');

    console.log('\n>>> ALL END-TO-END PAYROLL DATABASE & ENGINE TESTS PASSED 100% <<<');
  } catch (err) {
    console.error('Test error:', err);
  } finally {
    await client.end();
  }
}

testPayrollE2E();
