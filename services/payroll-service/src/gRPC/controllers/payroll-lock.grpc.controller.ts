import { Metadata } from "@grpc/grpc-js";
import { GrpcMethod } from "@nestjs/microservices";
import { PayrollComponentService } from "src/services/payroll_component.service";

export class payrollLockGrpc {
    constructor (
        private readonly payrollService: PayrollComponentService
    ){}

    @GrpcMethod('PayrollService', 'isPayrollLocked')
    async getIsPayrollLock (data: {tenantId: string, month: number, year: number}, metadata: Metadata){
        console.log('MetaData from Leave', metadata)
        const dbName = metadata.get('tenant')?.[0].toString();
        const result: any = await this.payrollService.isPayrollLock(data, dbName);

        if(!result || !result.data){
            return {};
        }

        const payroll = result?.data

        return {
            isPayrollLock: payroll.locked
        }
    }
}