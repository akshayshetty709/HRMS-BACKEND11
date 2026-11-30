const { ConnectionManagerService } = require('./dist/config/db_connection_manager.service');
const { PayslipService } = require('./dist/services/payslip.service');

async function testPayslipsService() {
  const connMgr = new ConnectionManagerService();
  const psService = new PayslipService(null, null, null, null, null, null, null, connMgr);

  try {
    console.log('Testing getPayslips...');
    const payslips = await psService.getPayslips('tenant_csktech_00002', {});
    console.log('✔ getPayslips result:', payslips);
  } catch (err) {
    console.error('✖ getPayslips error:', err);
  }

  try {
    console.log('Testing getPayrollRuns...');
    const runs = await psService.getPayrollRuns('tenant_csktech_00002', {});
    console.log('✔ getPayrollRuns result:', runs);
  } catch (err) {
    console.error('✖ getPayrollRuns error:', err);
  }

  await connMgr.onModuleDestroy();
}

testPayslipsService();
