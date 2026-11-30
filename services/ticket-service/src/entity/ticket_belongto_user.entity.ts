// import { Column, Entity, ManyToOne, PrimaryGeneratedColumn } from "typeorm";
// import { Ticket } from "./ticket.entity";


// @Entity('ticketByUser')

// export class TicketByUser{
//     @PrimaryGeneratedColumn('uuid')
//     id:string; // when we go one row of data full list

//     @Column({type:'varchar'})
//     ticket_name:string

//     // @Column()
//     // ticket_id:string; // laptopID_1110

//     @ManyToOne(()=>Ticket,ticket=>ticket.tickets)
//     ticket:Ticket;  // it automatically created ticketId this is foregin key main table key
// }