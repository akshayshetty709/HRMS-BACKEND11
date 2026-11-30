import { Observable } from "rxjs";

export interface payrollGrpc {
    getIsPayrollLock (data: {tenantId: string, month: number, year: number}, metaData: any): Observable <{
        isLocked: boolean
    }>
}