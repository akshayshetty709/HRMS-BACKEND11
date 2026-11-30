import { OnModuleInit } from "@nestjs/common";
import * as microservices from "@nestjs/microservices";
import { employeeGrpcService } from "./interfaces/employee.grpc.interface";

export class EmployeeGrpcClient implements OnModuleInit {
    @microservices.Client({
        transport: microservices.Transport.GRPC,
        options: {
            url: process.env.EMPLOYEE_GRPC_URL || 'employee-service:50051',
            package: 'employee',
            protoPath: '/app/dist/src/proto/employee.proto'
        }
    })

    private client: microservices.ClientGrpc

    employeeService: employeeGrpcService

    onModuleInit() {
        this.employeeService = this.client.getService<employeeGrpcService>('EmployeeService')
    }
}