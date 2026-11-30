import { Column, Entity, PrimaryGeneratedColumn } from "typeorm";

export enum VendorStatus {
  ACTIVE = "active",
  INACTIVE = "inactive",
  TERMINATED = "terminated",
  PENDING = "pending"
}

@Entity('vendor_hiring')
export class VendorHiring {

  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid' })
  tenant_id: string;

  @Column({ type: 'varchar' })
  vendor_name: string;

  @Column({ type: 'varchar' })
  contact_person: string;

  @Column({ type: 'varchar' })
  contact_email: string;

  @Column({ type: 'timestamp' })
  contract_start_date: Date;

  @Column({ type: 'timestamp' })
  contract_end_date: Date;

  @Column({
    type: 'enum',
    enum: VendorStatus,
    default: VendorStatus.PENDING
  })
  status: VendorStatus;
}