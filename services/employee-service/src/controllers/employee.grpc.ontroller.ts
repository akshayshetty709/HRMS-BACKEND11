import { Metadata } from "@grpc/grpc-js";
import { Controller } from "@nestjs/common";
import { GrpcMethod, RpcException } from "@nestjs/microservices";
import { EmployeeService } from "src/services/employee.service";

@Controller()

export class EmployeeGrpcController {
    constructor(
        private readonly employeeService: EmployeeService
    ) { }

    @GrpcMethod('EmployeeService', 'GetEmployeeById')
    async getEmployeeById(data: { id: string }, metadata: Metadata) {
        console.log("Meta", metadata)
        const dbName = metadata.get('tenant')?.[0]?.toString();

        console.log('Tenant from metadata:', dbName);

        if (!dbName) {
            throw new RpcException({
                code: 3,
                message: 'Tenant metadata missing',
            });
        }


        const result: any = await this.employeeService.getByIdEmployeeforGRPC(dbName, data.id);

        if (!result || !result.data) {
            throw new RpcException({
                code: 5,
                message: 'Employee not found',
            });
        }

        const employee = result.data

        console.log('gRPC payload', {
            id: employee.id,
            first_name: employee.first_name,
            last_name: employee.last_name,
            is_deleted: employee.is_deleted,
        });


        return {
            id: employee.id,
            firstName: employee.first_name,
            lastName: employee.last_name,
            email: employee.email,
            isDeleted: employee.is_deleted,
        };
    }

}