import { HttpService } from "@nestjs/axios";
import { Injectable } from "@nestjs/common";
import { firstValueFrom } from "rxjs";

@Injectable()
export class ProxyService {
    constructor(private readonly http: HttpService) { }

    async forwardRequest(url: string, method: string, body?: any, headers?: any, params?: any, responseType?: any) {
        const {
            host,
            connection,
            'content-length': contentLength,
            'transfer-encoding': transferEncoding,
            'accept-encoding': acceptEncoding,
            ...safeHeaders
        } = headers || {};

        return firstValueFrom(
            this.http.request({
                url,
                method,
                data: body,
                params,
                responseType: responseType || 'json',
                headers: {
                    ...safeHeaders
                },
                timeout: 20000
            })
        );
    }
}