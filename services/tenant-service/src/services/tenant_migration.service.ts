import { Injectable } from "@nestjs/common";
import { DataSource } from "typeorm";

@Injectable()

export class TenantMigrationService {
    async run(dbName: string){
        const dataSource = new DataSource({
            type: 'postgres',
            database: dbName,
            host: process.env.PG_HOST,
            port: Number(process.env.PG_PORT),
            username: process.env.PG_USER,
            password: process.env.PG_PASS,
            entities: [__dirname + '/../**/*.entity.ts'],
            migrations: [__dirname + '/../migrations/*.ts'],
            extra: {
                max: 5
            }
        });

        await dataSource.initialize();
        await dataSource.runMigrations();
        await dataSource.destroy();
    }
}