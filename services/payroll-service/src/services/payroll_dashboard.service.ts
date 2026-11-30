import { Injectable } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { Repository } from "typeorm";
import { PayrollRuns } from "../Entities/payroll.runs.entity";
import { PayrollEntries, PayslipStatus } from "../Entities/payroll_entries.entity";
import { PayrollLoans, LoanStatus } from "../Entities/payroll_loans.entity";
import { PayrollReimbursements, ReimbursementStatus } from "../Entities/payroll_reimbursements.entity";
import { PayrollContracts, ContractStatus } from "../Entities/payroll_contracts.entity";
import { ConnectionManagerService } from "../config/db_connection_manager.service";

@Injectable()
export class PayrollDashboardService {
    constructor(
        @InjectRepository(PayrollRuns) private readonly runsRepo: Repository<PayrollRuns>,
        @InjectRepository(PayrollEntries) private readonly entriesRepo: Repository<PayrollEntries>,
        @InjectRepository(PayrollLoans) private readonly loansRepo: Repository<PayrollLoans>,
        @InjectRepository(PayrollReimbursements) private readonly reimbRepo: Repository<PayrollReimbursements>,
        @InjectRepository(PayrollContracts) private readonly contractsRepo: Repository<PayrollContracts>,
        private readonly connectionManager: ConnectionManagerService,
    ) {}

    private async getEntriesRepo(tenantId?: string): Promise<Repository<PayrollEntries>> {
        try {
            const connection = await this.connectionManager.getConnection(tenantId);
            return connection.getRepository(PayrollEntries);
        } catch {
            return this.entriesRepo;
        }
    }

    private async getLoansRepo(tenantId?: string): Promise<Repository<PayrollLoans>> {
        try {
            const connection = await this.connectionManager.getConnection(tenantId);
            return connection.getRepository(PayrollLoans);
        } catch {
            return this.loansRepo;
        }
    }

    private async getReimbRepo(tenantId?: string): Promise<Repository<PayrollReimbursements>> {
        try {
            const connection = await this.connectionManager.getConnection(tenantId);
            return connection.getRepository(PayrollReimbursements);
        } catch {
            return this.reimbRepo;
        }
    }

    private async getContractsRepo(tenantId?: string): Promise<Repository<PayrollContracts>> {
        try {
            const connection = await this.connectionManager.getConnection(tenantId);
            return connection.getRepository(PayrollContracts);
        } catch {
            return this.contractsRepo;
        }
    }

    async getDashboardMetrics(tenantId: string, query: {
        filterType?: string; // 'this_month' | 'last_month' | 'quarter' | 'custom'
        startDate?: string;
        endDate?: string;
        month?: number;
        year?: number;
    }) {
        const currentDate = new Date();
        const currentMonth = query.month || currentDate.getMonth() + 1;
        const currentYear = query.year || currentDate.getFullYear();

        const entriesRepo = await this.getEntriesRepo(tenantId);
        const loansRepo = await this.getLoansRepo(tenantId);
        const reimbRepo = await this.getReimbRepo(tenantId);
        const contractsRepo = await this.getContractsRepo(tenantId);

        // 1. Fetch entries for KPI computation
        let allEntries: PayrollEntries[] = [];
        try {
            allEntries = await entriesRepo.find({
                where: { is_active: true }
            });
        } catch (e) {
            allEntries = [];
        }

        // Current period entries
        let filteredEntries = allEntries;
        if (query.startDate && query.endDate) {
            filteredEntries = allEntries.filter(e => {
                if (!e.start_date) return true;
                return e.start_date >= query.startDate! && e.start_date <= query.endDate!;
            });
        }

        let grossPay = 0;
        let totalDeductions = 0;
        let netPayroll = 0;
        let payslipsCount = filteredEntries.length;

        filteredEntries.forEach(entry => {
            grossPay += Number(entry.gross_salary || entry.total_earnings || 0);
            totalDeductions += Number(entry.total_deductions || 0);
            netPayroll += Number(entry.net_salary || 0);
        });

        // Pipeline status counts
        const pipeline = {
            draft: filteredEntries.filter(e => e.status === PayslipStatus.DRAFT).length,
            review: filteredEntries.filter(e => e.status === PayslipStatus.REVIEW_ONGOING).length,
            confirmed: filteredEntries.filter(e => e.status === PayslipStatus.CONFIRMED).length,
            paid: filteredEntries.filter(e => e.status === PayslipStatus.PAID).length,
        };

        // 2. Active Loans
        let allLoans: PayrollLoans[] = [];
        try {
            allLoans = await loansRepo.find();
        } catch (e) {
            allLoans = [];
        }
        const activeLoansList = allLoans.filter(l => l.status === LoanStatus.ACTIVE || l.status === LoanStatus.APPROVED);
        const activeLoansCount = activeLoansList.length;
        const totalLoanAmount = activeLoansList.reduce((acc, l) => acc + Number(l.remaining_balance || l.amount || 0), 0);

        // 3. Pending Reimbursements
        let allReimbursements: PayrollReimbursements[] = [];
        try {
            allReimbursements = await reimbRepo.find();
        } catch (e) {
            allReimbursements = [];
        }
        const pendingReimbursementsCount = allReimbursements.filter(r => 
            r.status === ReimbursementStatus.REQUESTED || 
            r.status === ReimbursementStatus.SUBMITTED || 
            r.status === ReimbursementStatus.UNDER_REVIEW
        ).length;

        // 4. Payroll Cost Trend (past 6-8 months)
        const monthNames = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
        const pastMonths: any[] = [];
        for (let i = 5; i >= 0; i--) {
            const d = new Date(currentYear, currentMonth - 1 - i, 1);
            const m = d.getMonth() + 1;
            const y = d.getFullYear();
            const label = `${monthNames[m - 1]} ${y}`;
            
            const mEntries = allEntries.filter(e => {
                if (e.start_date) {
                    const eDate = new Date(e.start_date);
                    return eDate.getMonth() + 1 === m && eDate.getFullYear() === y;
                }
                return true;
            });

            const mGross = mEntries.reduce((s, e) => s + Number(e.gross_salary || e.total_earnings || 0), 0);
            const mDed = mEntries.reduce((s, e) => s + Number(e.total_deductions || 0), 0);
            const mNet = mGross - mDed;

            pastMonths.push({
                month: label,
                gross: mGross,
                deductions: mDed,
                net: mNet
            });
        }

        // 5. Top Earners
        const topEarners = [...filteredEntries]
            .sort((a, b) => Number(b.gross_salary || 0) - Number(a.gross_salary || 0))
            .slice(0, 7)
            .map(e => ({
                id: e.employee_id,
                name: e.employee_name || 'Employee',
                code: e.employee_code || 'EMP',
                department: e.department || 'General',
                gross: Number(e.gross_salary || 0),
                net: Number(e.net_salary || 0)
            }));

        // 6. Contracts Ending Alert
        let allContracts: PayrollContracts[] = [];
        try {
            allContracts = await contractsRepo.find({
                where: { status: ContractStatus.ACTIVE }
            });
        } catch (e) {
            allContracts = [];
        }
        const today = new Date();
        const contractsEnding = allContracts.map(c => {
            const endDate = new Date(c.end_date);
            const diffDays = Math.ceil((endDate.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
            let badge = `${diffDays}d`;
            let isExpired = false;
            if (diffDays <= 0) {
                badge = 'Expired';
                isExpired = true;
            }
            return {
                id: c.id,
                employeeId: c.employee_id,
                employeeName: c.employee_name,
                employeeCode: c.employee_code,
                contractTitle: c.contract_title,
                endDate: c.end_date,
                daysRemaining: diffDays,
                badge,
                isExpired
            };
        }).sort((a, b) => a.daysRemaining - b.daysRemaining).slice(0, 6);

        // 7. Cost by Department
        const deptMap: { [key: string]: number } = {};
        filteredEntries.forEach(e => {
            const dept = e.department || 'General';
            deptMap[dept] = (deptMap[dept] || 0) + Number(e.gross_salary || 0);
        });
        const costByDepartment = Object.keys(deptMap).map(dept => ({
            name: dept,
            value: deptMap[dept]
        }));

        // 8. Reimbursements breakdown by type
        const reimbTypeMap: { [key: string]: number } = {
            'Reimbursement': 0,
            'Leave Encashment': 0,
            'Bonus Encashment': 0
        };
        allReimbursements.forEach(r => {
            const type = r.request_type || 'Reimbursement';
            reimbTypeMap[type] = (reimbTypeMap[type] || 0) + 1;
        });

        // 9. Salary Distribution pay bands
        const salaryDistribution = [
            { band: "10,000–20,000", count: filteredEntries.filter(e => Number(e.net_salary) >= 10000 && Number(e.net_salary) < 20000).length },
            { band: "20,000–30,000", count: filteredEntries.filter(e => Number(e.net_salary) >= 20000 && Number(e.net_salary) < 30000).length },
            { band: "30,000–40,000", count: filteredEntries.filter(e => Number(e.net_salary) >= 30000 && Number(e.net_salary) < 40000).length },
            { band: "40,000–50,000", count: filteredEntries.filter(e => Number(e.net_salary) >= 40000 && Number(e.net_salary) < 50000).length },
            { band: "50,000–60,000", count: filteredEntries.filter(e => Number(e.net_salary) >= 50000).length }
        ];

        // 10. Deduction Components
        let totalPF = 0;
        let totalTax = 0;
        let totalLoan = 0;
        let totalInsurance = 0;
        filteredEntries.forEach(e => {
            totalPF += Number(e.provident_fund || 0);
            totalTax += Number(e.income_tax || 0);
            totalLoan += Number(e.loan_deduction || 0);
            totalInsurance += Number(e.insurance || 0);
        });

        const deductionComponents = [
            { name: "Provident Fund (PF)", amount: totalPF },
            { name: "Medical Loan", amount: totalLoan },
            { name: "Professional Tax", amount: totalTax },
            { name: "ESI", amount: totalInsurance }
        ];

        return {
            success: true,
            data: {
                period: {
                    month: currentMonth,
                    year: currentYear,
                    startDate: query.startDate || `${currentYear}-${String(currentMonth).padStart(2, '0')}-01`,
                    endDate: query.endDate || `${currentYear}-${String(currentMonth).padStart(2, '0')}-28`,
                },
                kpis: {
                    netPayroll,
                    grossPay,
                    totalDeductions,
                    payslipsCount,
                    activeLoansCount,
                    totalLoanAmount,
                    pendingReimbursementsCount,
                    growthPercentage: 0
                },
                pipeline: {
                    draft: pipeline.draft,
                    review: pipeline.review,
                    confirmed: pipeline.confirmed,
                    paid: pipeline.paid
                },
                costTrend: pastMonths,
                topEarners,
                contractsEnding,
                costByDepartment,
                reimbursementsBreakdown: [
                    { name: "Reimbursement", count: reimbTypeMap['Reimbursement'] || 0 },
                    { name: "Leave Encashment", count: reimbTypeMap['Leave Encashment'] || 0 },
                    { name: "Bonus Encashment", count: reimbTypeMap['Bonus Encashment'] || 0 }
                ],
                salaryDistribution,
                deductionComponents
            }
        };
    }
}
