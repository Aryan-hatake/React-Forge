import amqp from 'amqplib'
import dotenv from 'dotenv'
import { sendEmail } from './email.js'
dotenv.config()

export var channel;

export async function connectQueue() {
    try {
        const connection = await amqp.connect(process.env.LAVINMQ_URL)
        channel = await connection.createChannel();
        console.log("connected to LavinMQ")
    }
    catch (err) {
        console.error("Error connecting to LavinMQ: ", err)
    }
}
connectQueue();

export async function consumeQueue() {
    try {


        if (!channel) throw new Error('Queue not initialized');;
        await channel.assertQueue('react-forge-mq', { durable: true })
        await channel.consume('react-forge-mq', async (data) => {
            if (data === null) return;

            try {
                console.log('Received:', data.content.toString());
                const { to, userId, avatar } = JSON.parse(data.content.toString());
                await sendEmail(to, userId, avatar);
                channel.ack(data);
            } catch (err) {
                console.error('Failed to process message:', err);
                channel.nack(data, false, false); // reject, don't requeue (or true to requeue)
            }
        })

    }
    catch (err) {
        console.error('Error processing message:', err);
    }
}
