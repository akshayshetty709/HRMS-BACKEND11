import { Column, Entity, JoinColumn, ManyToOne, PrimaryGeneratedColumn } from "typeorm";
import { AssetMaster } from "./asset_master.entity";

@Entity('asset_maintenance_record')
export class AssetMintenanceRecord {

    @PrimaryGeneratedColumn('uuid')
    id:string;

    @Column()
    tenant_id:string;

    @Column()
    asset_id:string;

    @Column({type:'varchar',length:255})
    maintenance_type:string;

    @Column({type:'varchar',length:255})
    vendor_name:string;

    @Column({type:'decimal'})
    cost:number;

    @Column({type:'date'})
    maintenance_date:Date;

    @Column({type:'date'})
    next_due_date:Date;

    @Column({type:'text'})
    remarks:string;

    @ManyToOne(()=> AssetMaster,(records)=> records.maintenanceRecords)
    @JoinColumn({name:'asset_id'})
    asset:AssetMaster;




}