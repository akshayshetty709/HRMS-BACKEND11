import { Column, CreateDateColumn, Entity, Index, PrimaryGeneratedColumn, UpdateDateColumn } from "typeorm";

export enum FaceProfileStatus {
    ACTIVE = 'active',
    REVOKED = 'revoked',
    PENDING = 'pending'
}

@Entity('employee_face_profiles')
@Index(['tenant_id', 'employee_id'])
@Index(['tenant_id', 'status'])
export class EmployeeFaceProfile {
    @PrimaryGeneratedColumn('uuid')
    id!: string;

    @Column({ nullable: true })
    tenant_id?: string;

    @Column({ type: 'varchar', length: 255 })
    employee_id!: string;

    // Biometric embedding / landmark vector representation (securely stored)
    @Column({ type: 'text' })
    template_reference!: string;

    @Column({ default: 'mediapipe-tasks-vision' })
    model_name!: string;

    @Column({ default: '0.10.x' })
    model_version!: string;

    @Column({ type: 'enum', enum: FaceProfileStatus, default: FaceProfileStatus.ACTIVE })
    status!: FaceProfileStatus;

    @Column({ type: 'boolean', default: true })
    consent_given!: boolean;

    @Column({ type: 'timestamptz', default: () => 'CURRENT_TIMESTAMP' })
    enrolled_at!: Date;

    @Column({ type: 'timestamptz', nullable: true })
    last_verified_at?: Date;

    @Column({ type: 'timestamptz', nullable: true })
    revoked_at?: Date;

    @Column({ type: 'text', nullable: true })
    revocation_reason?: string;

    @CreateDateColumn({ type: 'timestamptz' })
    created_at!: Date;

    @UpdateDateColumn({ type: 'timestamptz' })
    updated_at!: Date;
}
