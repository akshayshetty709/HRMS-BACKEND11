import { Observable } from "rxjs";

export interface employeeGrpcService {
    getEmployeeById (data: {id: string}): Observable <{
        id: string;
        first_name: string;
        last_name: string;
        email: string;
        is_deleted: boolean;
    }>
}