import { Column, Entity, JoinColumn, ManyToOne, PrimaryGeneratedColumn } from "typeorm";
import { CandidateMaster } from "./candidate_master.entity";

export enum HandoverStatus {
  PENDING = 'pending',
  IN_PROGRESS = 'in_progress',
  COMPLETED = 'completed',
  CANCELLED = 'cancelled'
}

@Entity('onboarding_handover')
export class OnboardingHandover {

    @PrimaryGeneratedColumn('uuid')
    id: string;

    @Column()
    tenant_id: string;

    @Column()
    employee_id: string;

    @Column({
      type: 'enum',
      enum: HandoverStatus,
      default: HandoverStatus.PENDING
    })
    handover_status: HandoverStatus;

    @Column({ type: 'timestamp' })
    handover_date: Date;

    @ManyToOne(() => CandidateMaster, (candidate) => candidate.onboard)
    @JoinColumn({ name: 'application_id' })
    candidateon: CandidateMaster;
}