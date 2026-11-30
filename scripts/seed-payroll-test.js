const { Client } = require('c:/Users/Admin/HRMS/hrms-backend/services/payroll-service/node_modules/pg');

if (process.env.NODE_ENV === 'production' && process.env.PAYROLL_TEST_SEED_ENABLED !== 'true') {
    console.error('CRITICAL ERROR: Payroll test seeding is disabled in production environments!');
    process.exit(1);
}

const DB_PASS = encodeURIComponent(process.env.PG_PASS || '');
const DB_CONFIGS = [
    { name: 'Platform Database', url: process.env.PLATFORM_DB_URL || `postgresql://postgres.rpobqsvvmvktjxiimzfo:${DB_PASS}@aws-0-ap-south-1.pooler.supabase.com:5432/postgres` },
    { name: 'Tenant 02 (Bloom Tech)', url: process.env.TENANT_DB_URL || `postgresql://postgres.rpobqsvvmvktjxiimzfo:${DB_PASS}@aws-0-ap-south-1.pooler.supabase.com:5432/tenant_hrms_02` },
];

const TEST_RUN_TAG = 'PAYROLL_TEST_SEED_2026_09';
const EMP1_ID = '00000000-0000-4000-a000-000000000001';
const EMP2_ID = '00000000-0000-4000-a000-000000000002';
const TENANT_ID = 'bloomtech';

async function seedDatabase(dbConfig) {
    const client = new Client({ connectionString: dbConfig.url, ssl: { rejectUnauthorized: false } });
    try {
        await client.connect();
        console.log(`\n========================================`);
        console.log(`Connected to ${dbConfig.name}`);
        console.log(`========================================`);

        // 1. Insert into employees
        const checkEmp = await client.query(`SELECT EXISTS (SELECT FROM information_schema.tables WHERE table_name = 'employees')`);
        if (checkEmp.rows[0].exists) {
            await client.query(`
                INSERT INTO employees (id, tenant_id, first_name, last_name, email, phone, is_active, is_deleted)
                VALUES 
                ($1, $3, 'PayrollTest', 'EmployeeOne', 'emp1.payroll@test.com', '9876543210', true, false),
                ($2, $3, 'PayrollTest', 'EmployeeTwo', 'emp2.payroll@test.com', '9876543211', true, false)
                ON CONFLICT (id) DO UPDATE SET 
                    first_name = EXCLUDED.first_name,
                    last_name = EXCLUDED.last_name,
                    is_active = true,
                    is_deleted = false;
            `, [EMP1_ID, EMP2_ID, TENANT_ID]);
            console.log(`✓ Seeded test employee records in employees table`);
        }

        // 2. Insert into employment_details
        const checkEmpDet = await client.query(`SELECT EXISTS (SELECT FROM information_schema.tables WHERE table_name = 'employment_details')`);
        if (checkEmpDet.rows[0].exists) {
            await client.query(`DELETE FROM employment_details WHERE employee_id IN ($1, $2)`, [EMP1_ID, EMP2_ID]);
            await client.query(`
                INSERT INTO employment_details 
                (id, employee_id, "employeeId", department, designation, office_email, join_date)
                VALUES 
                (gen_random_uuid(), $1, 'TEST-PAYROLL-001', 'Engineering', 'Senior Software Engineer', 'emp1.payroll@test.com', '2025-01-01'),
                (gen_random_uuid(), $2, 'TEST-PAYROLL-002', 'Design', 'Lead Product Designer', 'emp2.payroll@test.com', '2025-01-01')
            `, [EMP1_ID, EMP2_ID]);
            console.log(`✓ Seeded employment_details for Test Employees 1 & 2`);
        }

        // 3. Create Employee Payroll Details
        const checkPayrollDetails = await client.query(`SELECT EXISTS (SELECT FROM information_schema.tables WHERE table_name = 'employee_payroll_details')`);
        if (checkPayrollDetails.rows[0].exists) {
            await client.query(`DELETE FROM employee_payroll_details WHERE employee_id IN ($1, $2)`, [EMP1_ID, EMP2_ID]);

            // Employee 1: ₹50k Gross (Basic 30k, HRA 15k, Transport 5k, PF 1.8k, PT 200)
            const earnings1 = JSON.stringify([
                { name: 'HRA', calculation_type: 'fixed', amount: 15000, is_taxable: true },
                { name: 'Transport Allowance', calculation_type: 'fixed', amount: 5000, is_taxable: true }
            ]);
            const deductions1 = JSON.stringify([
                { name: 'Provident Fund', calculation_type: 'fixed', amount: 1800, is_statutory: true },
                { name: 'Professional Tax', calculation_type: 'fixed', amount: 200, is_statutory: true }
            ]);

            // Employee 2: ₹70k Gross (Basic 45k, Special Allowance 25k, PF 1.8k, TDS 3k)
            const earnings2 = JSON.stringify([
                { name: 'Special Allowance', calculation_type: 'fixed', amount: 25000, is_taxable: true }
            ]);
            const deductions2 = JSON.stringify([
                { name: 'Provident Fund', calculation_type: 'fixed', amount: 1800, is_statutory: true },
                { name: 'Income Tax', calculation_type: 'fixed', amount: 3000, is_statutory: true }
            ]);

            await client.query(`
                INSERT INTO employee_payroll_details 
                (id, tenant_id, employee_id, employee_name, employee_code, department, designation, basic_salary, gross_salary, net_salary, currency, earnings_components, deductions_components, overtime_eligible, overtime_rate, is_active, payroll_status)
                VALUES 
                (gen_random_uuid(), $1, $2, 'PayrollTest EmployeeOne', 'TEST-PAYROLL-001', 'Engineering', 'Senior Software Engineer', 30000, 50000, 48000, 'INR', $4::jsonb, $5::jsonb, true, 1.5, true, 'active'),
                (gen_random_uuid(), $1, $3, 'PayrollTest EmployeeTwo', 'TEST-PAYROLL-002', 'Design', 'Lead Product Designer', 45000, 70000, 65200, 'INR', $6::jsonb, $7::jsonb, true, 1.5, true, 'active')
            `, [TENANT_ID, EMP1_ID, EMP2_ID, earnings1, deductions1, earnings2, deductions2]);
            console.log(`✓ Seeded employee_payroll_details for Employee 1 (₹50k Gross) and Employee 2 (₹70k Gross)`);
        }

        // 4. Seed Attendance & Breaks for September 2026
        const checkAtt = await client.query(`SELECT EXISTS (SELECT FROM information_schema.tables WHERE table_name = 'attendance')`);
        if (checkAtt.rows[0].exists) {
            await client.query(`DELETE FROM attendance_breaks WHERE attendance_id IN (SELECT id FROM attendance WHERE employee_id IN ($1, $2))`, [EMP1_ID, EMP2_ID]);
            await client.query(`DELETE FROM attendance WHERE employee_id IN ($1, $2)`, [EMP1_ID, EMP2_ID]);

            const workingDays = [
                '2026-09-01', '2026-09-02', '2026-09-03', '2026-09-04',
                '2026-09-07', '2026-09-08', '2026-09-09', '2026-09-10', '2026-09-11',
                '2026-09-14', '2026-09-15', '2026-09-16', '2026-09-17', '2026-09-18',
                '2026-09-21', '2026-09-22', '2026-09-23', '2026-09-24', '2026-09-25',
                '2026-09-28', '2026-09-29', '2026-09-30'
            ];

            // --- EMPLOYEE 1 ---
            for (const d of workingDays) {
                if (d === '2026-09-21') continue; // Paid Leave day
                if (d === '2026-09-22') continue; // Absent day

                let clockIn = `${d}T09:00:00Z`;
                let clockOut = `${d}T18:00:00Z`;
                let totalWorkMinutes = 8 * 60;
                let totalBreakMinutes = 60;
                let overtimeMinutes = 0;

                if (d === '2026-09-10' || d === '2026-09-15') {
                    clockOut = `${d}T22:00:00Z`;
                    totalWorkMinutes = 12 * 60;
                    overtimeMinutes = 240; // 4h approved
                }

                const attRes = await client.query(`
                    INSERT INTO attendance 
                    (id, tenant_id, employee_id, date, clock_in, clock_out, status, total_work_minutes, total_break_minutes, overtime_minutes, is_regularized)
                    VALUES 
                    (gen_random_uuid(), $1, $2, $3, $4, $5, 'present', $6, $7, $8, true)
                    RETURNING id
                `, [TENANT_ID, EMP1_ID, d, clockIn, clockOut, totalWorkMinutes, totalBreakMinutes, overtimeMinutes]);

                const attId = attRes.rows[0].id;
                await client.query(`
                    INSERT INTO attendance_breaks 
                    (id, tenant_id, attendance_id, break_in, break_out, durations, break_number, status)
                    VALUES 
                    (gen_random_uuid(), $1, $2, $3, $4, 60, 1, 'completed')
                `, [TENANT_ID, attId, `${d}T13:00:00Z`, `${d}T14:00:00Z`]);
            }
            console.log(`✓ Seeded 20 attendance records with breaks and 8h approved OT for Employee 1`);

            // --- EMPLOYEE 2 ---
            for (const d of workingDays) {
                if (d === '2026-09-24' || d === '2026-09-25') continue; // Unpaid Leave days

                if (d === '2026-09-18') {
                    // Half day (5h gross - 30m break = 4.5h)
                    const attRes = await client.query(`
                        INSERT INTO attendance 
                        (id, tenant_id, employee_id, date, clock_in, clock_out, status, total_work_minutes, total_break_minutes, overtime_minutes, is_regularized)
                        VALUES 
                        (gen_random_uuid(), $1, $2, $3, $4, $5, 'half_day', 270, 30, 0, false)
                        RETURNING id
                    `, [TENANT_ID, EMP2_ID, d, `${d}T09:00:00Z`, `${d}T14:00:00Z`]);

                    await client.query(`
                        INSERT INTO attendance_breaks 
                        (id, tenant_id, attendance_id, break_in, break_out, durations, break_number, status)
                        VALUES 
                        (gen_random_uuid(), $1, $2, $3, $4, 30, 1, 'completed')
                    `, [TENANT_ID, attRes.rows[0].id, `${d}T12:00:00Z`, `${d}T12:30:00Z`]);
                    continue;
                }

                let clockIn = `${d}T09:00:00Z`;
                let clockOut = `${d}T18:00:00Z`;
                let totalWorkMinutes = 8 * 60;
                let totalBreakMinutes = 60;
                let overtimeMinutes = 0;

                if (d === '2026-09-08' || d === '2026-09-14') {
                    clockOut = `${d}T23:00:00Z`;
                    totalWorkMinutes = 13 * 60;
                    overtimeMinutes = 180; // 3h approved
                }

                const attRes = await client.query(`
                    INSERT INTO attendance 
                    (id, tenant_id, employee_id, date, clock_in, clock_out, status, total_work_minutes, total_break_minutes, overtime_minutes, is_regularized)
                    VALUES 
                    (gen_random_uuid(), $1, $2, $3, $4, $5, 'present', $6, $7, $8, true)
                    RETURNING id
                `, [TENANT_ID, EMP2_ID, d, clockIn, clockOut, totalWorkMinutes, totalBreakMinutes, overtimeMinutes]);

                const attId = attRes.rows[0].id;
                await client.query(`
                    INSERT INTO attendance_breaks (id, tenant_id, attendance_id, break_in, break_out, durations, break_number, status)
                    VALUES 
                    (gen_random_uuid(), $1, $2, $3, $4, 30, 1, 'completed'),
                    (gen_random_uuid(), $1, $2, $5, $6, 30, 2, 'completed')
                `, [TENANT_ID, attId, `${d}T13:00:00Z`, `${d}T13:30:00Z`, `${d}T16:00:00Z`, `${d}T16:30:00Z`]);
            }
            console.log(`✓ Seeded 19 present records, 1 half-day record with multi-breaks and 6h approved OT for Employee 2`);
        }

        // 5. Seed Leave Requests
        const checkLeaves = await client.query(`SELECT EXISTS (SELECT FROM information_schema.tables WHERE table_name = 'leave_requests')`);
        if (checkLeaves.rows[0].exists) {
            await client.query(`DELETE FROM leave_requests WHERE employee_id IN ($1, $2)`, [EMP1_ID, EMP2_ID]);

            let paidLeaveTypeId = null;
            let unpaidLeaveTypeId = null;

            const checkLt = await client.query(`SELECT EXISTS (SELECT FROM information_schema.tables WHERE table_name = 'leave_types')`);
            if (checkLt.rows[0].exists) {
                const paidLt = await client.query(`SELECT id FROM leave_types WHERE is_paid = true LIMIT 1`);
                if (paidLt.rows.length > 0) paidLeaveTypeId = paidLt.rows[0].id;

                const unpaidLt = await client.query(`SELECT id FROM leave_types WHERE is_paid = false LIMIT 1`);
                if (unpaidLt.rows.length > 0) unpaidLeaveTypeId = unpaidLt.rows[0].id;
            }

            // Tenant UUID if needed
            let tenantUuid = 'e87122f0-12f6-4de4-8618-819be3cee001';
            try {
                const tRes = await client.query(`SELECT id FROM tenants LIMIT 1`);
                if (tRes.rows.length > 0) tenantUuid = tRes.rows[0].id;
            } catch (e) {}

            await client.query(`
                INSERT INTO leave_requests 
                (id, tenant_id, employee_id, leave_type_id, start_date, end_date, total_days, status, reason)
                VALUES 
                (gen_random_uuid(), $1, $2, $3, '2026-09-21', '2026-09-21', 1, 'approved', 'Paid Medical Leave (Test)')
            `, [tenantUuid, EMP1_ID, paidLeaveTypeId]);

            await client.query(`
                INSERT INTO leave_requests 
                (id, tenant_id, employee_id, leave_type_id, start_date, end_date, total_days, status, reason)
                VALUES 
                (gen_random_uuid(), $1, $2, $3, '2026-09-24', '2026-09-25', 2, 'approved', 'Unpaid Personal Leave (Test)')
            `, [tenantUuid, EMP2_ID, unpaidLeaveTypeId]);

            console.log(`✓ Seeded approved paid leave for Employee 1 (1 day) and unpaid leave for Employee 2 (2 days)`);
        }

    } catch (err) {
        console.error(`Error seeding ${dbConfig.name}:`, err.message);
    } finally {
        await client.end();
    }
}

async function run() {
    console.log('--- STARTING PAYROLL TEST ATTENDANCE SEED HARNESS ---');
    for (const db of DB_CONFIGS) {
        await seedDatabase(db);
    }
    console.log('\n--- PAYROLL TEST SEED HARNESS COMPLETED SUCCESSFULLY ---');
}

if (require.main === module) {
    run();
}

module.exports = { run };
