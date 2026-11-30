import { Column, Entity, PrimaryGeneratedColumn } from "typeorm";


@Entity('ticket_priority')
export class TicketPriority {

    @PrimaryGeneratedColumn('uuid')
    id:string;

    @Column({ type: 'varchar'})
    name: string;

    @Column({ type: 'int' })
    sla_hours: number;
}