import { Injectable, OnModuleInit } from "@nestjs/common";
import * as microservices from "@nestjs/microservices";
import { EmployeeGRPCService } from "./interfaces/employee.grpc.interface";
import { join } from "path";
import { Metadata } from "@grpc/grpc-js";

@Injectable()
export class EmployeeGrpClient implements OnModuleInit {
    @microservices.Client({
        transport: microservices.Transport.GRPC,
        options: {
            url: process.env.EMPLOYEE_GRPC_URL || 'employee-service:50051',
            package: 'employee',
            protoPath: '/app/dist/src/proto/employee.proto'
        }
    })

    private client!: microservices.ClientGrpc;

    employeeService!: EmployeeGRPCService;

    onModuleInit() {
        console.log('grpc is workingg???')
        this.employeeService = this.client.getService<EmployeeGRPCService>('EmployeeService');
    }
}