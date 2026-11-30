import { MiddlewareConsumer, Module, NestModule } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AssetController } from '../controller/asset.controller';
import { AssetCategoryController } from '../controller/asset_category.controller';
import { AssetAssignmentHistory } from '../entity/asset_assignment_history.entity';
import { AssetCategory } from '../entity/asset_category.entity';
import { AssetLocation } from '../entity/asset_location.entity';
import { AssetMintenanceRecord } from '../entity/asset_maintenance_record.enity';
import { AssetMaster } from '../entity/asset_master.entity';
import { AssetType } from '../entity/asset_type.entity';
import { AssetBatch } from '../entity/asset_batch.entity';
import { AssetRequest } from '../entity/asset_request.entity';
import { AssetService } from '../service/asset.service';
import { AssetCategoryService } from '../service/asset_category.service';
import { EventBusService } from '../kafka/event-bus.service';
import { SubscriptionClientService } from 'src/clients/subscriptionClient.service';
import { ClientTenantService } from 'src/clients/clientTenant.service';
import { RedisClientModule } from 'src/redis/redis.module';
import { ConnectionManagerService } from 'src/config/db_connection_manager.service';
import { JwtStrategy } from '../guards/jwt.strategy.service';
import { TenantMiddleware } from '../guards/tenant.middleware';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      AssetMaster,
      AssetCategory,
      AssetLocation,
      AssetType,
      AssetAssignmentHistory,
      AssetMintenanceRecord,
      AssetBatch,
      AssetRequest,
    ]),
    RedisClientModule
  ],
  controllers: [AssetController, AssetCategoryController],
  providers: [AssetService, AssetCategoryService, EventBusService, SubscriptionClientService, ClientTenantService, ConnectionManagerService, JwtStrategy],
  exports: [AssetService, AssetCategoryService, EventBusService],
})
export class AssetModule implements NestModule{
  configure(consumer: MiddlewareConsumer) {
    consumer.apply(TenantMiddleware).forRoutes('*');
  } 
}
