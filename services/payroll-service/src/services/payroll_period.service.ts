import { Injectable } from "@nestjs/common";

export interface PayrollPeriodResult {
    month: number;
    year: number;
    start_date: string;
    end_date: string;
    period_label: string;
    generation_date: string;
    calendar_days: number;
    daily_calendar_dates: Array<{
        date: string;
        day_of_month: number;
        day_of_week: number;
        day_name: string;
        is_weekend: boolean;
    }>;
}

@Injectable()
export class PayrollPeriodService {
    private readonly monthNames = [
        "Jan", "Feb", "Mar", "Apr", "May", "Jun",
        "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"
    ];

    private readonly fullMonthNames = [
        "January", "February", "March", "April", "May", "June",
        "July", "August", "September", "October", "November", "December"
    ];

    private readonly dayNames = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

    /**
     * Compute exact start date, end date, period label, generation date, and calendar dates array
     * for any month, year, and cycle configuration (including custom 15th-14th, leap years, year boundaries).
     */
    calculatePeriod(
        month: number,
        year: number,
        config?: {
            payroll_period_type?: string;
            payroll_period_start_day?: number;
            payroll_period_end_day?: number;
            payroll_generation_day?: number;
        }
    ): PayrollPeriodResult {
        const periodType = config?.payroll_period_type || 'CALENDAR_MONTH';
        const startDay = Number(config?.payroll_period_start_day) || 1;
        const endDay = Number(config?.payroll_period_end_day) || 0;
        const genDay = Number(config?.payroll_generation_day) || 30;

        let startDateStr: string;
        let endDateStr: string;
        let periodLabel: string;

        if (periodType === 'CUSTOM_CYCLE' && startDay > 1) {
            // Previous month -> Current month cycle (e.g. 15th Aug to 14th Sep for Sep 2026)
            let prevMonth = month - 1;
            let prevYear = year;
            if (prevMonth === 0) {
                prevMonth = 12;
                prevYear = year - 1;
            }

            const maxDaysInPrev = new Date(prevYear, prevMonth, 0).getDate();
            const actualStartDay = Math.min(startDay, maxDaysInPrev);
            startDateStr = `${prevYear}-${String(prevMonth).padStart(2, '0')}-${String(actualStartDay).padStart(2, '0')}`;

            const targetEndDay = endDay > 0 ? endDay : Math.max(1, startDay - 1);
            const maxDaysInCur = new Date(year, month, 0).getDate();
            const actualEndDay = Math.min(targetEndDay, maxDaysInCur);
            endDateStr = `${year}-${String(month).padStart(2, '0')}-${String(actualEndDay).padStart(2, '0')}`;

            const startLabel = `${actualStartDay} ${this.monthNames[prevMonth - 1]} ${prevYear}`;
            const endLabel = `${actualEndDay} ${this.monthNames[month - 1]} ${year}`;
            periodLabel = `${startLabel} - ${endLabel}`;
        } else {
            // Calendar Month (1st to last day of target month)
            startDateStr = `${year}-${String(month).padStart(2, '0')}-01`;
            const maxDaysInCur = new Date(year, month, 0).getDate();
            endDateStr = `${year}-${String(month).padStart(2, '0')}-${String(maxDaysInCur).padStart(2, '0')}`;
            periodLabel = `${this.fullMonthNames[month - 1]} 1 - ${maxDaysInCur}, ${year}`;
        }

        // Generation Date
        const maxDaysGenMonth = new Date(year, month, 0).getDate();
        const actualGenDay = Math.min(genDay > 0 ? genDay : maxDaysGenMonth, maxDaysGenMonth);
        const generationDateStr = `${year}-${String(month).padStart(2, '0')}-${String(actualGenDay).padStart(2, '0')}`;

        // Build Daily Calendar Array
        const dailyDates: Array<{
            date: string;
            day_of_month: number;
            day_of_week: number;
            day_name: string;
            is_weekend: boolean;
        }> = [];

        const cur = new Date(`${startDateStr}T00:00:00Z`);
        const end = new Date(`${endDateStr}T00:00:00Z`);

        while (cur <= end) {
            const y = cur.getUTCFullYear();
            const m = cur.getUTCMonth() + 1;
            const d = cur.getUTCDate();
            const dayOfWeek = cur.getUTCDay(); // 0 = Sun, 6 = Sat
            const dateStr = `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;

            dailyDates.push({
                date: dateStr,
                day_of_month: d,
                day_of_week: dayOfWeek,
                day_name: this.dayNames[dayOfWeek],
                is_weekend: dayOfWeek === 0 || dayOfWeek === 6,
            });

            cur.setUTCDate(cur.getUTCDate() + 1);
        }

        return {
            month,
            year,
            start_date: startDateStr,
            end_date: endDateStr,
            period_label: periodLabel,
            generation_date: generationDateStr,
            calendar_days: dailyDates.length,
            daily_calendar_dates: dailyDates,
        };
    }
}
