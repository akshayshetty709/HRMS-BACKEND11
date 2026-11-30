import { Module, Global } from '@nestjs/common';
import { TenantConnectionManager } from './tenant-connection.manager';
import { TenantContextProvider } from './tenant-context.provider';

@Global()
@Module({
  providers: [TenantConnectionManager, TenantContextProvider],
  exports: [TenantConnectionManager, TenantContextProvider],
})
export class TenantDbModule {}
