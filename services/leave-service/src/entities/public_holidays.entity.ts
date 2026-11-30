import { Column, Entity, PrimaryGeneratedColumn, Index } from "typeorm";

@Entity("public_holidays")
@Index(["tenant_id", "start_date"])
export class PublicHolidays {
  @PrimaryGeneratedColumn("uuid")
  id!: string;

  @Column({ type: "uuid", nullable: false })
  tenant_id!: string;

  @Column({ type: "varchar", length: 255, nullable: false })
  name!: string;

  @Column({ type: "date", nullable: false })
  start_date!: Date;

  @Column({ type: "date", nullable: false })
  end_date!: Date;

  @Column({ type: "boolean", default: false })
  is_recurring!: boolean;

  @Column({ type: "text", nullable: true })
  description?: string;

  @Column({ type: "uuid", nullable: true })
  applicable_location_id?: string;

  @Column({ type: "varchar", nullable: true })
  applicable_location_name?: string;

  @Column({ type: "uuid", nullable: true })
  applicable_department_id?: string;

  @Column({ type: "varchar", nullable: true })
  applicable_department_name?: string;

  @Column({ type: "boolean", default: true })
  is_active!: boolean;

  @Column({ type: "timestamptz", default: () => "CURRENT_TIMESTAMP" })
  created_at!: Date;

  @Column({ type: "timestamptz", default: () => "CURRENT_TIMESTAMP" })
  updated_at!: Date;
}
