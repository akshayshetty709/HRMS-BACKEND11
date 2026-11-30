import { Kafka } from "kafkajs";


export const kafkaClient= new Kafka({
    clientId:'notification-service',
    brokers:['Kafka:9092']
})
