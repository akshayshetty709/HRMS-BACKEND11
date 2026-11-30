import {
  Column,
  CreateDateColumn,
  Entity,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from "typeorm";

@Entity("employee_referrals")
export class EmployeeReferral {
  @PrimaryGeneratedColumn("uuid")
  id!: string;

  @Column({ type: "varchar", length: 100, nullable: true })
  referrer_id?: string;

  @Column({ type: "varchar", length: 150, nullable: true })
  referrer_name?: string;

  @Column({ type: "varchar", length: 150 })
  candidate_name!: string;

  @Column({ type: "varchar", length: 150 })
  candidate_email!: string;

  @Column({ type: "varchar", length: 50, nullable: true })
  candidate_phone?: string;

  @Column({ type: "varchar", length: 150 })
  job_title!: string;

  @Column({ type: "varchar", length: 100, nullable: true })
  department?: string;

  @Column({ type: "varchar", length: 50, nullable: true })
  experience?: string;

  @Column({ type: "text", nullable: true })
  resume_url?: string;

  @Column({
    type: "varchar",
    length: 50,
    default: "Pending",
    comment: "Pending, Reviewing, Interviewing, Hired, Rejected",
  })
  status!: string;

  @Column({ type: "varchar", length: 50, default: "$0" })
  bonus_amount!: string;

  @Column({ type: "text", nullable: true })
  notes?: string;

  @CreateDateColumn({ type: "timestamp" })
  created_at!: Date;

  @UpdateDateColumn({ type: "timestamp" })
  updated_at!: Date;
}
