import { Observable } from "rxjs";

export interface EmployeeGRPCService {
    GetEmployeeById ( data: {id: string}, metadata: any): Observable <{
        id: string;
        firstName: string;
        lastName: string;
        email: string;
        isDeleted: boolean;
    }>;
}