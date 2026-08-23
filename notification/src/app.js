import express from 'express'
import morgan from 'morgan'
import { consumeQueue, connectQueue } from './queue.js'
const app = express()

app.use(morgan("combined"))
app.use(express.json())
app.use(express.urlencoded({ extended: true }));


    (async () => {
        await connectQueue()
        await consumeQueue();
    })();

app.get("/api/notification/health", (req, res) => {
    res.status(200).json({
        message: "notification service is healthy"
    })
})

app.get("/api/notification/ready", (req, res) => {
    res.status(200).json({
        message: "notification service is ready"
    })
})



export default app