import { Column, Entity, PrimaryGeneratedColumn } from "typeorm";

@Entity('tenant_branding')
export class TenantBranding {

  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column()
  tenant_id: string;

  @Column({ nullable: true })
  logo_url: string;

  @Column({ nullable: true })
  primary_color: string;

  @Column({ nullable: true })
  secondary_color: string;

  @Column({ nullable: true })
  favicon_url: string;
}
