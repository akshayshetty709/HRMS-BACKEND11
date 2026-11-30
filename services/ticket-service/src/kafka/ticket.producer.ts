import { Injectable, OnModuleInit } from "@nestjs/common";
import { ClientKafka } from "@nestjs/microservices";
import { kafka } from "./kafka.config";
import { TOPICS } from "src/topics/topics";
import { Partitioners, Producer } from "kafkajs";
import { MESSAGES } from "@nestjs/core/constants";

@Injectable()
export class TicketProducer implements OnModuleInit{
    private producer:Producer;
    constructor(){
       this.producer = kafka.producer({
            createPartitioner: Partitioners.LegacyPartitioner
        });
    }
    async onModuleInit() {
        try {
            await this.producer.connect();
        } catch (e: any) {
            console.warn('[TicketProducer] Kafka connect warning:', e.message);
        }
    }

    async sendTicketCreated(topic:any, data:any){
        try {
            await this.producer.send({
                topic: topic,
                messages: [{
                    value: JSON.stringify(data)
                }]
            });
            console.log("Ticket event send producer is done ", JSON.stringify(data));
        } catch (e: any) {
            console.warn('[TicketProducer] Send warning:', e.message);
        }
    }

    async publish(topic: string, envelope: any, partitionKey?: string) {
        try {
            await this.producer.send({
                topic: topic,
                messages: [{
                    key: String(partitionKey || envelope.aggregate?.id || 'global'),
                    value: JSON.stringify(envelope),
                    headers: {
                        eventId: envelope.eventId,
                        eventType: envelope.eventType,
                        tenantId: envelope.tenantId || 'default',
                    }
                }]
            });
            console.log(`[TicketProducer] Published ${envelope.eventType} to ${topic}`);
        } catch (e: any) {
            console.warn('[TicketProducer] Publish error:', e.message);
        }
    }
}











// const producer = kafka.producer(); // create producer

// export async function sendTicket(topic: string, data: any) { // send a data with anme of sendTicket

//     await producer.connect(); // connect procedure to kafka

//     await producer.send({ // send a message using of topic
//         topic: topic,
//         messages: [{
//             value: JSON.stringify(data) // conver object to string
//         }]
//     })
//     console.log(`Ticket Send : ${topic} and  ${data}`);
// }







// @Injectable()
// export class kafkaProducer implements OnModuleInit {

//     constructor(private readonly kafkaClient: ClientKafka) {}
//     async onModuleInit() {
//         await this.kafkaClient.connect();
//     }

//     async sendTicketCreate(data: any) {
//         this.kafkaClient.emit('ticket_created', data)
//     }

// }