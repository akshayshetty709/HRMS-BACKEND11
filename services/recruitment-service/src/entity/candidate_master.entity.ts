import { Column, Entity, OneToMany, PrimaryGeneratedColumn } from "typeorm";
import { ApplicationPipeline } from "./application_pipeline.entity";
import { Assessment } from "./assessment.entity";
import { OnboardingHandover } from "./onboarding_handover.entity";

export enum CandidateStatus {
  APPLIED = 'applied',
  SCREENING = 'screening',
  INTERVIEW = 'interview',
  OFFERED = 'offered',
  HIRED = 'hired',
  REJECTED = 'rejected'
}

@Entity('candidate_master')
export class CandidateMaster {

    @PrimaryGeneratedColumn('uuid')
    id: string;

    @Column()
    tenant_id: string;

    @Column({ type: 'varchar' })
    first_name: string;

    @Column({ type: 'varchar' })
    last_name: string;

    @Column({ type: 'varchar' })
    email: string;

    @Column({ type: 'varchar' })
    phone: string;

    @Column({ type: 'varchar' })
    source_type: string;

    @Column({ type: 'varchar' })
    resume_url: string;

    @Column({
        type: 'enum',
        enum: CandidateStatus,
        default: CandidateStatus.APPLIED
    })
    current_status: CandidateStatus;

    @Column({ type: 'timestamp', default: () => 'CURRENT_TIMESTAMP' })
    created_at: Date;

    @OneToMany(() => ApplicationPipeline, (application) => application.candidate)
    applications: ApplicationPipeline[];

    @OneToMany(() => Assessment, (assessment) => assessment.candidate)
    assessments: Assessment[];

    @OneToMany(() => OnboardingHandover, (onboard) => onboard.candidateon)
    onboard: OnboardingHandover[];
}