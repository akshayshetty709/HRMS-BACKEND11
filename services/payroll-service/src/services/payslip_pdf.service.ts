import { Injectable, NotFoundException } from "@nestjs/common";
import { ConnectionManagerService } from "../config/db_connection_manager.service";
import { PayrollEntries } from "../Entities/payroll_entries.entity";
import { PayrollConfiguration } from "../Entities/payroll_configuration.entity";
import { PayrollRuns } from "../Entities/payroll.runs.entity";
import PDFDocument from "pdfkit";

@Injectable()
export class PayslipPdfService {
    constructor(private readonly connectionManager: ConnectionManagerService) {}

    private async getConnection(tenantId?: string) {
        return this.connectionManager.getConnection(tenantId);
    }

    private formatCurrency(amount: number | string, symbol: string = '₹'): string {
        const num = Number(amount) || 0;
        return `${symbol}${num.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
    }

    /**
     * Compute real dynamic YTD (Year-To-Date) values by aggregating confirmed/paid/calculated
     * payslip entries for the target employee in the current calendar year.
     */
    private async calculateEmployeeYTD(connection: any, employeeId: string, year: number, currentPayslipId: string) {
        try {
            const rows = await connection.query(
                `SELECT 
                    SUM(COALESCE(gross_salary, 0)) as ytd_gross,
                    SUM(COALESCE(net_salary, 0)) as ytd_net,
                    SUM(COALESCE(basic_salary, 0)) as ytd_basic,
                    SUM(COALESCE(overtime, 0)) as ytd_overtime,
                    SUM(COALESCE(allowances, 0)) as ytd_allowances,
                    SUM(COALESCE(income_tax, 0)) as ytd_tax,
                    SUM(COALESCE(professional_tax, 0)) as ytd_pt,
                    SUM(COALESCE(provident_fund, 0)) as ytd_pf,
                    SUM(COALESCE(insurance, 0)) as ytd_esi,
                    SUM(COALESCE(lop_deduction, 0)) as ytd_lop,
                    SUM(COALESCE(loan_deduction, 0)) as ytd_loan,
                    SUM(COALESCE(other_deductions, 0)) as ytd_other_ded
                 FROM payroll_entries
                 WHERE employee_id::text = $1::text 
                   AND EXTRACT(YEAR FROM start_date) = $2
                   AND is_active = true`,
                [employeeId, year]
            );

            if (rows && rows.length > 0 && rows[0].ytd_gross !== null) {
                const r = rows[0];
                return {
                    ytd_gross: Number(r.ytd_gross) || 0,
                    ytd_net: Number(r.ytd_net) || 0,
                    ytd_basic: Number(r.ytd_basic) || 0,
                    ytd_overtime: Number(r.ytd_overtime) || 0,
                    ytd_allowances: Number(r.ytd_allowances) || 0,
                    ytd_tax: Number(r.ytd_tax) || 0,
                    ytd_pt: Number(r.ytd_pt) || 0,
                    ytd_pf: Number(r.ytd_pf) || 0,
                    ytd_esi: Number(r.ytd_esi) || 0,
                    ytd_lop: Number(r.ytd_lop) || 0,
                    ytd_loan: Number(r.ytd_loan) || 0,
                    ytd_other_ded: Number(r.ytd_other_ded) || 0,
                };
            }
        } catch (err: any) {
            console.warn('[PayslipPdfService] YTD query warning:', err.message);
        }

        return null;
    }

    /**
     * Generate Payslip PDF matching the exact uploaded template layout using PDFKit.
     */
    async generatePayslipPdfBuffer(tenantId: string, payslipId: string): Promise<Buffer> {
        const connection = await this.getConnection(tenantId);
        const entryRepo = connection.getRepository(PayrollEntries);
        const configRepo = connection.getRepository(PayrollConfiguration);

        const payslip = await entryRepo.findOne({
            where: { id: payslipId, is_active: true }
        });

        if (!payslip) {
            throw new NotFoundException(`Payslip with ID ${payslipId} not found`);
        }

        const config = (await configRepo.find({ order: { created_at: 'DESC' }, take: 1 }))?.[0];

        // Format and Metadata extraction
        const startDate = payslip.start_date ? new Date(payslip.start_date) : new Date();
        const year = startDate.getUTCFullYear();
        const curYtd = await this.calculateEmployeeYTD(connection, payslip.employee_id, year, payslip.id);

        const currSymbol = config?.currency_symbol || (payslip.breakdown_json?.currency === 'USD' ? '$' : '₹');
        const companyName = config?.company_name || 'Traqq, LLC';
        const companyAddr1 = config?.company_address || '1234 Oak Street';
        const companyAddr2 = 'Springfield, IL 62701';
        const companyEmail = config?.company_email || 'info@traqq.com';

        // Calculations & Values
        const grossSalary = Number(payslip.gross_salary) || 0;
        const basicSalary = Number(payslip.basic_salary) || 0;
        const overtimePay = Number(payslip.overtime) || 0;
        const allowances = Math.max(0, grossSalary - basicSalary);
        const overtimeHours = Number(payslip.overtime_hours) || 0;
        const hourlyRate = payslip.breakdown_json?.rates?.hourly_rate || (basicSalary / (22 * 8));
        const otRate = payslip.breakdown_json?.rates?.overtime_rate || (hourlyRate * 1.5);
        const regularHours = (Number(payslip.working_days) || 22) * 8;

        const incomeTax = Number(payslip.income_tax) || 0;
        const professionalTax = Number(payslip.professional_tax) || 0;
        const providentFund = Number(payslip.provident_fund) || 0;
        const insurance = Number(payslip.insurance) || 0;
        const statutoryTotal = incomeTax + professionalTax + providentFund + insurance;

        const lopDeduction = Number(payslip.lop_deduction) || 0;
        const preTaxTotal = lopDeduction;

        const loanDeduction = Number(payslip.loan_deduction) || 0;
        const otherDeductions = Number(payslip.other_deductions) || 0;
        const postTaxTotal = loanDeduction + otherDeductions;

        const netSalary = Number(payslip.net_salary) || 0;

        // YTD Fallbacks if single record
        const ytdGross = curYtd?.ytd_gross || grossSalary;
        const ytdNet = curYtd?.ytd_net || netSalary;
        const ytdBasic = curYtd?.ytd_basic || basicSalary;
        const ytdOt = curYtd?.ytd_overtime || overtimePay;
        const ytdAllowances = curYtd?.ytd_allowances || allowances;
        const ytdTax = curYtd?.ytd_tax || incomeTax;
        const ytdPt = curYtd?.ytd_pt || professionalTax;
        const ytdPf = curYtd?.ytd_pf || providentFund;
        const ytdEsi = curYtd?.ytd_esi || insurance;
        const ytdLop = curYtd?.ytd_lop || lopDeduction;
        const ytdLoan = curYtd?.ytd_loan || loanDeduction;

        // Payment Period Label
        const periodLabel = payslip.breakdown_json?.period?.period_label || 
            `${payslip.start_date || '2026-09-01'} - ${payslip.end_date || '2026-09-30'}`;

        return new Promise((resolve, reject) => {
            const doc = new PDFDocument({
                size: 'A4',
                margins: { top: 36, bottom: 36, left: 36, right: 36 }
            });

            const buffers: Buffer[] = [];
            doc.on('data', buffers.push.bind(buffers));
            doc.on('end', () => resolve(Buffer.concat(buffers)));
            doc.on('error', reject);

            const LEFT_X = 36;
            const PAGE_WIDTH = 523; // 595 - 72
            let currentY = 36;

            // ==========================================
            // 1. HEADER SECTION
            // ==========================================

            // Top Left: Company Details
            doc.font('Helvetica-Bold').fontSize(11).fillColor('#1F2937');
            doc.text(companyName, LEFT_X, currentY);
            doc.font('Helvetica').fontSize(9).fillColor('#4B5563');
            doc.text(companyAddr1, LEFT_X, currentY + 14);
            doc.text(companyAddr2, LEFT_X, currentY + 26);
            doc.text(companyEmail, LEFT_X, currentY + 38);

            // Top Right: Lilac "Pay Slip" Card
            const BADGE_WIDTH = 210;
            const BADGE_HEIGHT = 50;
            const BADGE_X = LEFT_X + PAGE_WIDTH - BADGE_WIDTH;
            const BADGE_Y = currentY;

            doc.roundedRect(BADGE_X, BADGE_Y, BADGE_WIDTH, BADGE_HEIGHT, 3)
               .fill('#DCC6D6'); // Exact Lilac / Pastel Pink Badge

            doc.font('Helvetica-Bold')
               .fontSize(22)
               .fillColor('#2D3748')
               .text('Pay Slip', BADGE_X, BADGE_Y + 14, {
                   width: BADGE_WIDTH,
                   align: 'center'
               });

            currentY += 75;

            // ==========================================
            // 2. EMPLOYEE DETAILS & PAY SUMMARY (2-Column)
            // ==========================================
            const COL2_X = LEFT_X + PAGE_WIDTH - 210;

            // Left: Employee Details
            doc.font('Helvetica-Bold').fontSize(8.5).fillColor('#4B5563').text('EMPLOYEE DETAILS', LEFT_X, currentY);
            doc.font('Helvetica').fontSize(8.5).fillColor('#1F2937');
            doc.text(`Name: ${payslip.employee_name}`, LEFT_X, currentY + 13);
            doc.text(`Address: ${payslip.department || 'General'} • ${payslip.designation || 'Staff'}`, LEFT_X, currentY + 24);
            doc.text(`Employee ID: ${payslip.employee_code || payslip.payslip_number}`, LEFT_X, currentY + 35);
            doc.text(`Payment Period: ${periodLabel}`, LEFT_X, currentY + 46);

            // Right: Pay Summary
            doc.font('Helvetica-Bold').fontSize(8.5).fillColor('#4B5563').text('PAY SUMMARY', COL2_X, currentY, { width: 210, align: 'right' });
            doc.font('Helvetica').fontSize(8.5).fillColor('#1F2937');
            doc.text(`YTD Gross: ${this.formatCurrency(ytdGross, currSymbol)}`, COL2_X, currentY + 13, { width: 210, align: 'right' });
            doc.text(`YTD Net: ${this.formatCurrency(ytdNet, currSymbol)}`, COL2_X, currentY + 24, { width: 210, align: 'right' });
            doc.text(`Current Gross: ${this.formatCurrency(grossSalary, currSymbol)}`, COL2_X, currentY + 35, { width: 210, align: 'right' });
            doc.text(`Current Net: ${this.formatCurrency(netSalary, currSymbol)}`, COL2_X, currentY + 46, { width: 210, align: 'right' });

            currentY += 70;

            // Helper to draw horizontal border and vertical column lines
            const drawTableHeaders = (y: number, cols: Array<{ title: string; x: number; width: number; align?: string }>) => {
                doc.rect(LEFT_X, y, PAGE_WIDTH, 18).fill('#363B42'); // Dark charcoal
                doc.font('Helvetica-Bold').fontSize(8).fillColor('#FFFFFF');
                for (const col of cols) {
                    doc.text(col.title, col.x + 4, y + 5, { width: col.width - 8, align: (col.align as any) || 'left' });
                }
            };

            const drawTableRow = (y: number, cells: Array<{ text: string; x: number; width: number; align?: string; bold?: boolean }>) => {
                doc.rect(LEFT_X, y, PAGE_WIDTH, 16).strokeColor('#E5E7EB').lineWidth(0.5).stroke();
                doc.font(cells[0]?.bold ? 'Helvetica-Bold' : 'Helvetica').fontSize(8).fillColor('#1F2937');
                for (const cell of cells) {
                    if (cell.bold) doc.font('Helvetica-Bold');
                    else doc.font('Helvetica');
                    doc.text(cell.text, cell.x + 4, y + 4, { width: cell.width - 8, align: (cell.align as any) || 'left' });
                }
            };

            // ==========================================
            // 3. EARNINGS TABLE
            // ==========================================
            const earningsCols = [
                { title: 'Earnings Type', x: LEFT_X, width: 140 },
                { title: 'Rate', x: LEFT_X + 140, width: 70 },
                { title: 'Hours', x: LEFT_X + 210, width: 70 },
                { title: 'Current', x: LEFT_X + 280, width: 120 },
                { title: 'YTD', x: LEFT_X + 400, width: 123 },
            ];

            drawTableHeaders(currentY, earningsCols);
            currentY += 18;

            // Row 1: Regular Pay
            drawTableRow(currentY, [
                { text: 'Regular Pay', x: LEFT_X, width: 140 },
                { text: this.formatCurrency(hourlyRate, currSymbol), x: LEFT_X + 140, width: 70 },
                { text: regularHours.toFixed(2), x: LEFT_X + 210, width: 70 },
                { text: this.formatCurrency(basicSalary, currSymbol), x: LEFT_X + 280, width: 120 },
                { text: this.formatCurrency(ytdBasic, currSymbol), x: LEFT_X + 400, width: 123 },
            ]);
            currentY += 16;

            // Row 2: Overtime Pay
            drawTableRow(currentY, [
                { text: 'Overtime Pay', x: LEFT_X, width: 140 },
                { text: this.formatCurrency(otRate, currSymbol), x: LEFT_X + 140, width: 70 },
                { text: overtimeHours.toFixed(2), x: LEFT_X + 210, width: 70 },
                { text: this.formatCurrency(overtimePay, currSymbol), x: LEFT_X + 280, width: 120 },
                { text: this.formatCurrency(ytdOt, currSymbol), x: LEFT_X + 400, width: 123 },
            ]);
            currentY += 16;

            // Row 3: Other Allowances / Bonus
            drawTableRow(currentY, [
                { text: 'Other (Allowances & Bonus)', x: LEFT_X, width: 140 },
                { text: '-', x: LEFT_X + 140, width: 70 },
                { text: '-', x: LEFT_X + 210, width: 70 },
                { text: this.formatCurrency(allowances, currSymbol), x: LEFT_X + 280, width: 120 },
                { text: this.formatCurrency(ytdAllowances, currSymbol), x: LEFT_X + 400, width: 123 },
            ]);
            currentY += 16;

            // Row 4: Total Gross Earnings Footer
            drawTableRow(currentY, [
                { text: 'Total Gross Earnings', x: LEFT_X, width: 140, bold: true },
                { text: '', x: LEFT_X + 140, width: 70 },
                { text: '', x: LEFT_X + 210, width: 70 },
                { text: this.formatCurrency(grossSalary, currSymbol), x: LEFT_X + 280, width: 120, bold: true },
                { text: this.formatCurrency(ytdGross, currSymbol), x: LEFT_X + 400, width: 123, bold: true },
            ]);
            currentY += 26;

            // ==========================================
            // 4. STATUTORY DEDUCTIONS TABLE
            // ==========================================
            const statutoryCols = [
                { title: 'Statutory Deductions', x: LEFT_X, width: 230 },
                { title: 'Current Amount', x: LEFT_X + 230, width: 145 },
                { title: 'YTD Amount', x: LEFT_X + 375, width: 148 },
            ];

            drawTableHeaders(currentY, statutoryCols);
            currentY += 18;

            drawTableRow(currentY, [
                { text: 'Federal Income Tax (TDS)', x: LEFT_X, width: 230 },
                { text: this.formatCurrency(incomeTax, currSymbol), x: LEFT_X + 230, width: 145 },
                { text: this.formatCurrency(ytdTax, currSymbol), x: LEFT_X + 375, width: 148 },
            ]);
            currentY += 16;

            drawTableRow(currentY, [
                { text: 'State Income Tax / Professional Tax (PT)', x: LEFT_X, width: 230 },
                { text: this.formatCurrency(professionalTax, currSymbol), x: LEFT_X + 230, width: 145 },
                { text: this.formatCurrency(ytdPt, currSymbol), x: LEFT_X + 375, width: 148 },
            ]);
            currentY += 16;

            drawTableRow(currentY, [
                { text: 'Social Security / Provident Fund (PF)', x: LEFT_X, width: 230 },
                { text: this.formatCurrency(providentFund, currSymbol), x: LEFT_X + 230, width: 145 },
                { text: this.formatCurrency(ytdPf, currSymbol), x: LEFT_X + 375, width: 148 },
            ]);
            currentY += 16;

            drawTableRow(currentY, [
                { text: 'Medicare / ESI / Insurance', x: LEFT_X, width: 230 },
                { text: this.formatCurrency(insurance, currSymbol), x: LEFT_X + 230, width: 145 },
                { text: this.formatCurrency(ytdEsi, currSymbol), x: LEFT_X + 375, width: 148 },
            ]);
            currentY += 26;

            // ==========================================
            // 5. PRE-TAX DEDUCTIONS TABLE
            // ==========================================
            const preTaxCols = [
                { title: 'Pre-Tax Deductions', x: LEFT_X, width: 230 },
                { title: 'Current', x: LEFT_X + 230, width: 145 },
                { title: 'YTD', x: LEFT_X + 375, width: 148 },
            ];

            drawTableHeaders(currentY, preTaxCols);
            currentY += 18;

            drawTableRow(currentY, [
                { text: 'Health Benefits / Medical Plan', x: LEFT_X, width: 230 },
                { text: this.formatCurrency(0, currSymbol), x: LEFT_X + 230, width: 145 },
                { text: this.formatCurrency(0, currSymbol), x: LEFT_X + 375, width: 148 },
            ]);
            currentY += 16;

            drawTableRow(currentY, [
                { text: 'Loss of Pay (LOP) Deduction', x: LEFT_X, width: 230 },
                { text: this.formatCurrency(lopDeduction, currSymbol), x: LEFT_X + 230, width: 145 },
                { text: this.formatCurrency(ytdLop, currSymbol), x: LEFT_X + 375, width: 148 },
            ]);
            currentY += 26;

            // ==========================================
            // 6. POST-TAX DEDUCTIONS TABLE
            // ==========================================
            const postTaxCols = [
                { title: 'Post-Tax Deductions', x: LEFT_X, width: 230 },
                { title: 'Current', x: LEFT_X + 230, width: 145 },
                { title: 'YTD', x: LEFT_X + 375, width: 148 },
            ];

            drawTableHeaders(currentY, postTaxCols);
            currentY += 18;

            drawTableRow(currentY, [
                { text: 'Loan Repayments / Salary Advance', x: LEFT_X, width: 230 },
                { text: this.formatCurrency(loanDeduction, currSymbol), x: LEFT_X + 230, width: 145 },
                { text: this.formatCurrency(ytdLoan, currSymbol), x: LEFT_X + 375, width: 148 },
            ]);
            currentY += 16;

            drawTableRow(currentY, [
                { text: 'Other Voluntary Deductions', x: LEFT_X, width: 230 },
                { text: this.formatCurrency(otherDeductions, currSymbol), x: LEFT_X + 230, width: 145 },
                { text: this.formatCurrency(otherDeductions, currSymbol), x: LEFT_X + 375, width: 148 },
            ]);
            currentY += 26;

            // ==========================================
            // 7. NET PAY HIGHLIGHT SUMMARY BOX
            // ==========================================
            const NET_BOX_HEIGHT = 58;
            doc.roundedRect(LEFT_X, currentY, PAGE_WIDTH, NET_BOX_HEIGHT, 3)
               .fillAndStroke('#F9FAFB', '#E5E7EB');

            // Formula Breakdown Text
            const formulaText = `Gross (${this.formatCurrency(grossSalary, currSymbol)}) - Statutory (${this.formatCurrency(statutoryTotal, currSymbol)}) - Pre-Tax (${this.formatCurrency(preTaxTotal, currSymbol)}) - Post-Tax (${this.formatCurrency(postTaxTotal, currSymbol)})`;
            
            doc.font('Helvetica')
               .fontSize(8.5)
               .fillColor('#4B5563')
               .text(formulaText, LEFT_X, currentY + 12, {
                   width: PAGE_WIDTH,
                   align: 'center'
               });

            // Large Bold NET PAY Text
            doc.font('Helvetica-Bold')
               .fontSize(16)
               .fillColor('#1F2937')
               .text(`NET PAY: ${this.formatCurrency(netSalary, currSymbol)}`, LEFT_X, currentY + 30, {
                   width: PAGE_WIDTH,
                   align: 'center'
               });

            doc.end();
        });
    }
}
