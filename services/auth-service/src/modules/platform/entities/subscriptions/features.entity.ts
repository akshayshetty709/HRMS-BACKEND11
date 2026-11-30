import {
  Column,
  CreateDateColumn,
  Entity,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from "typeorm";

@Entity("features")
export class Features {
  @PrimaryGeneratedColumn("uuid")
  id!: string;

  @Column({ unique: true })
  code!: string;

  @Column({ nullable: true })
  name?: string;

  @Column({ nullable: true })
  category?: string;

  @Column({
    type: "enum",
    enum: ["BOOLEAN", "LIMIT"],
    default: "BOOLEAN",
  })
  type!: "BOOLEAN" | "LIMIT";

  @Column({ nullable: true })
  description!: string;

  @CreateDateColumn({ type: "timestamptz", default: () => "CURRENT_TIMESTAMP" })
  created_at!: Date;

  @UpdateDateColumn({ type: "timestamptz", default: () => "CURRENT_TIMESTAMP" })
  updated_at!: Date;
}