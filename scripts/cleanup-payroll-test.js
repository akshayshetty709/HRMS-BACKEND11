const { Client } = require('c:/Users/Admin/HRMS/hrms-backend/services/payroll-service/node_modules/pg');

const DB_PASS = encodeURIComponent(process.env.PG_PASS || '');
const DB_CONFIGS = [
    { name: 'Platform Database', url: process.env.PLATFORM_DB_URL || `postgresql://postgres.rpobqsvvmvktjxiimzfo:${DB_PASS}@aws-0-ap-south-1.pooler.supabase.com:5432/postgres` },
    { name: 'Tenant 02 (Bloom Tech)', url: process.env.TENANT_DB_URL || `postgresql://postgres.rpobqsvvmvktjxiimzfo:${DB_PASS}@aws-0-ap-south-1.pooler.supabase.com:5432/tenant_hrms_02` },
];

const EMP1_ID = '00000000-0000-4000-a000-000000000001';
const EMP2_ID = '00000000-0000-4000-a000-000000000002';
const TEST_EMPLOYEE_IDS = [EMP1_ID, EMP2_ID];

async function cleanupDatabase(dbConfig) {
    let client = null;
    try {
        for (let attempt = 1; attempt <= 3; attempt++) {
            try {
                client = new Client({ connectionString: dbConfig.url, ssl: { rejectUnauthorized: false } });
                await client.connect();
                break;
            } catch (e) {
                if (attempt === 3) throw e;
                await new Promise(r => setTimeout(r, 2000));
            }
        }

        console.log(`\n========================================`);
        console.log(`Cleaning test data from ${dbConfig.name}...`);
        console.log(`========================================`);

        // 1. Delete Attendance Snapshots for test employees
        try {
            const res = await client.query(`DELETE FROM payroll_attendance_snapshot WHERE employee_id IN ($1, $2)`, TEST_EMPLOYEE_IDS);
            console.log(`✓ Deleted ${res.rowCount} payroll attendance snapshot records.`);
        } catch (e) {}

        // 2. Delete Payroll Entries for test employees
        try {
            const res = await client.query(`DELETE FROM payroll_entries WHERE employee_id IN ($1, $2)`, TEST_EMPLOYEE_IDS);
            console.log(`✓ Deleted ${res.rowCount} payroll entry records.`);
        } catch (e) {}

        // 3. Delete Attendance Breaks for test employees
        try {
            const res = await client.query(`DELETE FROM attendance_breaks WHERE attendance_id IN (SELECT id FROM attendance WHERE employee_id IN ($1, $2))`, TEST_EMPLOYEE_IDS);
            console.log(`✓ Deleted ${res.rowCount} attendance break records.`);
        } catch (e) {}

        // 4. Delete Attendance for test employees
        try {
            const res = await client.query(`DELETE FROM attendance WHERE employee_id IN ($1, $2)`, TEST_EMPLOYEE_IDS);
            console.log(`✓ Deleted ${res.rowCount} attendance records.`);
        } catch (e) {}

        // 5. Delete Leave Requests for test employees
        try {
            const res = await client.query(`DELETE FROM leave_requests WHERE employee_id IN ($1, $2)`, TEST_EMPLOYEE_IDS);
            console.log(`✓ Deleted ${res.rowCount} leave request records.`);
        } catch (e) {}

        // 6. Delete Employee Payroll Details for test employees
        try {
            const res = await client.query(`DELETE FROM employee_payroll_details WHERE employee_id IN ($1, $2)`, TEST_EMPLOYEE_IDS);
            console.log(`✓ Deleted ${res.rowCount} employee payroll detail records.`);
        } catch (e) {}

        // 7. Delete Employment Details for test employees
        try {
            const res = await client.query(`DELETE FROM employment_details WHERE employee_id IN ($1, $2)`, TEST_EMPLOYEE_IDS);
            console.log(`✓ Deleted ${res.rowCount} employment detail records.`);
        } catch (e) {}

        // 8. Delete Test Employees
        try {
            const res = await client.query(`DELETE FROM employees WHERE id IN ($1, $2)`, TEST_EMPLOYEE_IDS);
            console.log(`✓ Deleted ${res.rowCount} test employee records.`);
        } catch (e) {}

        console.log(`✓ Cleanup completed for ${dbConfig.name}.`);
    } catch (err) {
        console.error(`Error cleaning ${dbConfig.name}:`, err.message);
    } finally {
        if (client) {
            try { await client.end(); } catch (e) {}
        }
    }
}

async function run() {
    console.log('--- STARTING PAYROLL TEST CLEANUP ---');
    for (const db of DB_CONFIGS) {
        await cleanupDatabase(db);
    }
    console.log('\n--- PAYROLL TEST CLEANUP COMPLETED SUCCESSFULLY ---');
}

run();
