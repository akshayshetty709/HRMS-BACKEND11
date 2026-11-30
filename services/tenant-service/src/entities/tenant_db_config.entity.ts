import { Column, Entity, PrimaryGeneratedColumn } from "typeorm";

@Entity('tenant_database_config')
export class TenantDatabaseConfig {

  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column()
  tenant_id: string;

  @Column()
  db_name: string;

  @Column()
  db_host: string;

  @Column()
  db_port: number;

  @Column()
  db_username: string;

  @Column()
  db_password: string;
}
