import { Module } from '@nestjs/common';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { AssetModule } from './module/asset.module';
import { ConfigModule } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AssetMaster } from './entity/asset_master.entity';
import { AssetCategory } from './entity/asset_category.entity';
import { AssetLocation } from './entity/asset_location.entity';
import { AssetType } from './entity/asset_type.entity';
import { AssetAssignmentHistory } from './entity/asset_assignment_history.entity';
import { AssetMintenanceRecord } from './entity/asset_maintenance_record.enity';
import { AssetDepreciationRecord } from './entity/asset_depreciation_record.entity';
import { AssetAttachment } from './entity/asset_attachment.entity';
import { AssetBatch } from './entity/asset_batch.entity';
import { AssetRequest } from './entity/asset_request.entity';

@Module({
  imports: [
    AssetModule,
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: '.env',
    }),
    TypeOrmModule.forRootAsync({
      useFactory: () => {
        return {
          type: 'postgres',
          host: process.env.PG_HOST || 'aws-0-ap-south-1.pooler.supabase.com' || 'aws-0-ap-south-1.pooler.supabase.com',
          port: Number(process.env.PG_PORT) || 5432,
          username: process.env.PG_USER || 'postgres.rpobqsvvmvktjxiimzfo' || 'postgres',
          password: process.env.PG_PASS || 'hrms_pg',
          ssl: (process.env.PG_SSL === 'true' || Boolean(process.env.PG_HOST?.includes('supabase')) || !process.env.PG_HOST || process.env.PG_HOST === 'aws-0-ap-south-1.pooler.supabase.com') ? { rejectUnauthorized: false } : false,
          database: process.env.PG_DB || 'hrms_pg_db',
          entities: [
            AssetMaster,
            AssetCategory,
            AssetLocation,
            AssetType,
            AssetAssignmentHistory,
            AssetMintenanceRecord,
            AssetDepreciationRecord,
            AssetAttachment,
            AssetBatch,
            AssetRequest,
          ],
          synchronize: true,
        };
      },
    }),
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
