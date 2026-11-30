import { OnModuleInit } from "@nestjs/common";
import * as microservices from "@nestjs/microservices"
import { AttendanceSummaryGrpcService } from "./interfaces/attendance.interfaces.grpc";

export class AttendanceGrpcClient implements OnModuleInit {
    @microservices.Client({
        transport: microservices.Transport.GRPC,
        options : {
            url: process.env.ATTENDANCE_GRPC_URL || 'attendance-service:50051',
            package: 'attendance',
            protoPath: '/app/dist/src/proto/employee.proto'
        }
    })

    private client!: microservices.ClientGrpc

    attendanceSummaryService!: AttendanceSummaryGrpcService
    

    onModuleInit() {
        this.attendanceSummaryService = this.client.getService<AttendanceSummaryGrpcService>('AttendanceService')
    }
}