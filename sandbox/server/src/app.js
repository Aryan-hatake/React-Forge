import express from 'express'
import morgan from 'morgan'
import {v4 as uuid} from 'uuid'
import { createService } from './kubernetes/service.js'
import { createPod } from './kubernetes/pod.js'



const app = express()

app.use(express.json())
app.use(morgan("dev"))



app.get("/api/sandbox/health",(req,res)=>{
    res.status(200).json({
        message:"health ok"
    })
})

app.get("/api/sandbox/ready",(req,res)=>{
    res.status(200).json({
        message:"ok"
    })
})

app.post("/api/sandbox/start",async (req,res)=>{
   const sandboxId = uuid();

   const response = await Promise.all([
        createPod(sandboxId),
        createService(sandboxId)
   ])
   
   if(!response){
    return res.status(500).json({
        message:"Failed to create sandbox"
    })
   }
   return res.status(200).json({
    message:"Sandbox created successfully",
    sandboxId,
    response,
    agentUrl:`${sandboxId}.agent.localhost`,
    previewUrl:`${sandboxId}.preview.localhost`
   })
})

export default app
