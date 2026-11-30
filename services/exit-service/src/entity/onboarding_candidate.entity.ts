import { Column, CreateDateColumn, Entity, PrimaryGeneratedColumn, UpdateDateColumn } from 'typeorm';

export enum OfferLetterStatus {
  NOT_SENT = 'Not Sent',
  SENT = 'Sent',
  ACCEPTED = 'Accepted',
  REJECTED = 'Rejected',
}

export enum PortalStatus {
  NOT_SENT = 'Portal Not-Sent',
  SENT = 'Portal Send',
}

export enum OnboardingStageStatus {
  PENDING = 'PENDING',
  DOCUMENTS_PENDING = 'DOCUMENTS_PENDING',
  OFFER_SENT = 'OFFER_SENT',
  OFFER_ACCEPTED = 'OFFER_ACCEPTED',
  EMPLOYEE_CREATED = 'EMPLOYEE_CREATED',
  COMPLETED = 'COMPLETED',
  CANCELLED = 'CANCELLED',
}

@Entity('onboarding_candidates')
export class OnboardingCandidate {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'varchar', nullable: true })
  tenant_id: string;

  // Basic Identity
  @Column()
  name: string;

  @Column({ nullable: true })
  avatar_url: string;

  @Column({ default: 'Recruitment Drive', nullable: true })
  recruitment: string;

  @Column({ nullable: true })
  job_position: string;

  @Column({ nullable: true })
  source: string;

  @Column({ nullable: true })
  portfolio: string;

  @Column({ nullable: true })
  resume_url: string;

  // Contact & Address
  @Column()
  email: string;

  @Column({ nullable: true })
  mobile: string;

  @Column({ type: 'text', nullable: true })
  address: string;

  @Column({ nullable: true })
  country: string;

  @Column({ nullable: true })
  state: string;

  @Column({ nullable: true })
  city: string;

  @Column({ nullable: true })
  zip_code: string;

  // Personal Details
  @Column({ type: 'date', nullable: true })
  date_of_birth: string;

  @Column({ default: 'Male' })
  gender: string;

  // Referral & Employee References
  @Column({ nullable: true })
  referral: string; // Formatted display e.g. "Siva Kumar — EMP-00125"

  @Column({ type: 'varchar', nullable: true })
  referral_employee_id: string; // Real Employee ID/UUID

  @Column({ default: false })
  is_converted: boolean;

  @Column({ type: 'varchar', nullable: true })
  created_employee_id: string; // Linked employee ID upon conversion

  @Column({ default: false })
  canceled: boolean;

  @Column({ default: true })
  is_active: boolean;

  @Column({ default: 'Hired - (Recruitment Drive)' })
  current_stage: string;

  @Column({ default: true })
  is_hired: boolean;

  // Onboarding Dates & Progress
  @Column({ type: 'date', nullable: true })
  date_of_joining: string;

  @Column({ type: 'date', nullable: true })
  probation_ends: string;

  @Column({
    type: 'enum',
    enum: OfferLetterStatus,
    default: OfferLetterStatus.NOT_SENT,
  })
  offer_letter_status: OfferLetterStatus;

  @Column({ type: 'timestamptz', nullable: true })
  offer_letter_sent_at: Date;

  @Column({
    type: 'enum',
    enum: PortalStatus,
    default: PortalStatus.NOT_SENT,
  })
  portal_status: PortalStatus;

  @Column({
    type: 'enum',
    enum: OnboardingStageStatus,
    default: OnboardingStageStatus.PENDING,
  })
  stage_status: OnboardingStageStatus;

  @Column({ type: 'int', default: 0 })
  onboarding_progress: number;

  // Payroll Details
  @Column({ type: 'numeric', precision: 12, scale: 2, default: 50000.0 })
  basic_salary: number;

  @Column({ type: 'numeric', precision: 12, scale: 2, default: 10000.0 })
  hra: number;

  @Column({ type: 'numeric', precision: 12, scale: 2, default: 5000.0 })
  allowances: number;

  @Column({ default: 'Monthly' })
  pay_cycle: string;

  @Column({ default: 'USD' })
  currency: string;

  @Column({ default: 'HDFC Bank', nullable: true })
  bank_name: string;

  @Column({ default: '**** **** 4092', nullable: true })
  account_number: string;

  @Column({ nullable: true })
  routing_code: string;

  @Column({ nullable: true })
  tax_id: string;

  @Column({ default: true })
  pf_deduction_enabled: boolean;

  @CreateDateColumn({ type: 'timestamptz' })
  created_at: Date;

  @UpdateDateColumn({ type: 'timestamptz' })
  updated_at: Date;
}
