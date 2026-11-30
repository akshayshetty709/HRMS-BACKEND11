import { Module } from '@nestjs/common';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { ProxyModule } from 'proxy/proxy.module';
import { EmployeeProfileModule } from './modules/employee-profile/employee-profile.module';

@Module({
  imports: [EmployeeProfileModule, ProxyModule],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
