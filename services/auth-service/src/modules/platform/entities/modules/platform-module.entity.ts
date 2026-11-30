import {
  Column,
  CreateDateColumn,
  Entity,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from "typeorm";

@Entity("platform_modules")
export class PlatformModule {
  @PrimaryGeneratedColumn("uuid")
  id!: string;

  @Column({ unique: true })
  name!: string;

  @Column({ unique: true })
  code!: string;

  @Column({ type: "text", nullable: true })
  description!: string;

  @Column({ nullable: true, default: "LayoutDashboard" })
  icon!: string;

  @Column({ type: "int", default: 0 })
  display_order!: number;

  @Column("simple-array", { nullable: true })
  dependencies!: string[];

  @Column({ default: true })
  is_active!: boolean;

  @Column({ default: false })
  is_deleted!: boolean;

  @CreateDateColumn({ type: "timestamptz", default: () => "CURRENT_TIMESTAMP" })
  created_at!: Date;

  @UpdateDateColumn({ type: "timestamptz", default: () => "CURRENT_TIMESTAMP" })
  updated_at!: Date;
}
