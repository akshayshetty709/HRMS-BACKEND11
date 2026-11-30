import { Observable } from "rxjs";

export interface AttendanceSummaryGrpcService {
    GetMonthlySummmary(data: {employee_id: string; month:number; year: number;}): Observable<{
        employee_id: string;
        total_working_days: number;
        present_days: number;
        absent_days: number;
        leave_days: number;
        lop_days: number;
    }>

    // GetDailyAttendance(data: {employee_id: string; date: string;}): Observable<{
    //     date: string;
    //     status: string;
    //     minutes: number;
    // }>

    // IsAttendanceLocked(data: {date: string}): Observable<{
    //     locked: boolean;
    // }>
}