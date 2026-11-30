import { HttpService } from "@nestjs/axios";
import { Injectable } from "@nestjs/common";
import { firstValueFrom } from "rxjs";

@Injectable()
export class HttpClient {
    constructor (
        private http: HttpService
    ) {}

    async get (url: string, headers?: any) {
        const response = await firstValueFrom (
            this.http.get(url, {headers})
        )

        return response.data
    }

    async post (url: string, body: any, headers?: any) {
        const response = await firstValueFrom (
            this.http.post(url, body, {headers}) 
        )
        return response.data
    }
}