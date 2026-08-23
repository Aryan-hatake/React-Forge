import amqp from 'amqplib'
import dotenv from 'dotenv'
dotenv.config()


export var channel;

async function connectQueue() {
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

export async function sendToQueue(data) {
    if(!channel) throw new Error('Queue not initialized');;
    await channel.assertQueue('react-forge-mq',{durable:true})
    await channel.sendToQueue('react-forge-mq',Buffer.from(JSON.stringify(data)))
    console.log(`Sent email to ${data.to}`)
}