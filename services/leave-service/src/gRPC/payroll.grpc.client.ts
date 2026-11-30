import { OnModuleInit } from "@nestjs/common";
import * as microservices from "@nestjs/microservices";
import { payrollGrpc } from "./interfaces/payroll.grpc.interface";

export class PayrollGrpcClient implements OnModuleInit{
    @microservices.Client({
        transport: microservices.Transport.GRPC,
        options: {
            url: process.env.Payroll_Grpc_Url || 'payroll-service:50051',
            package: 'payroll',
            protoPath: '/app/dist/src/proto/payroll.proto'
        }
    })

    private client!: microservices.ClientGrpc

    payrollService!: payrollGrpc

    onModuleInit() {
        this.payrollService = this.client.getService<payrollGrpc>('PayrollService')
    }
}