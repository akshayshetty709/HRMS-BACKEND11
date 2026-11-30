import { TOPICS } from "src/topics/topics";

export class TicketCreatedEvent{
    event: string = TOPICS.TICKET_CREATED;

    version: string= "v1"
    data:{
        // id:number,
        title:string,
        user:string
    };
}













// export class TicketCreatedEvent {

//   event: string = "ticket_created";

//   version: string = "v1";

//   data: {
//     id: number;
//     title: string;
//     user: string;
//   };

// }