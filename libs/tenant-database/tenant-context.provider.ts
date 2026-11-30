import { Injectable, Scope, Inject } from '@nestjs/common';
import { REQUEST } from '@nestjs/core';
import { Request } from 'express';
import { DataSource } from 'typeorm';
import { TenantConnectionManager } from './tenant-connection.manager';

@Injectable({ scope: Scope.REQUEST })
export class TenantContextProvider {
  constructor(
    @Inject(REQUEST) private readonly request: Request,
    private readonly connectionManager: TenantConnectionManager,
  ) {}

  async getDataSource(): Promise<DataSource> {
    const tenantId = this.request['tenantId'] || 'platform';
    return this.connectionManager.getTenantDataSource(tenantId);
  }
}
