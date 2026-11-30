import { Column, Entity, PrimaryGeneratedColumn } from "typeorm";

@Entity('ticket_category')
export class TicketCategory{

    @PrimaryGeneratedColumn('uuid')
    id:string;

    @Column({type:'uuid'})
    tenant_id:string;

    // @Column({type:'varchar'})
    // name:string;

    // @Column({type:'varchar'})
    // module:string;
}