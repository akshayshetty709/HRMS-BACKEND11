import { Injectable, OnModuleInit } from "@nestjs/common";
import { kafkaClient } from "./kafka.config";
import {  Partitioners, Producer } from "kafkajs";

@Injectable()
export class DlqProducer implements OnModuleInit{
    private producer:Producer;

    constructor() {
        // this.producer = kafkaClient.producer();
        this.producer = kafkaClient.producer({
            createPartitioner: Partitioners.LegacyPartitioner
        });
    }

    async onModuleInit() {
        await this.producer.connect()
    }


    async sendToDLQ(topic: string, message: any, error: any) {

        let original_DLQ : any;
        const DLQ_SUFFIX = '_dlq'

        console.log("dlq topic ",topic)
        
        if (topic.endsWith('_dlq')) {
            original_DLQ = topic.replace(DLQ_SUFFIX, '')
        }
        console.log(original_DLQ)
        const dlqMessage = {
            originalTopic: original_DLQ,
            error: error.message,
            failedAt: new Date(),
            Payload: message
        }

        await this.producer.send({
            topic: `${dlqMessage.originalTopic}_dlq`,
            messages: [{
                value: JSON.stringify(dlqMessage)
            }]
        })

        console.log(`Request sended to DLQ : ${message} and ${topic}`)
    }

}


