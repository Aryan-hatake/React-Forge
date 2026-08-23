import { Router } from "express";
import { agent } from "../../src/agent.js";
const aiRouter = Router();


aiRouter.get("/", (req, res) => {
    res.status(200).json({
        message: "Agent Orchestration API"
    })
})

aiRouter.get("/health", (req, res) => {
    res.status(200).json({
        message: "ai agent health is in good health"
    })
})

aiRouter.get("/ready", (req, res) => {
    res.status(200).json({
        message: "ai agent is ready"
    })
})
aiRouter.post("/invoke",async (req, res) => {

    try {


        const { messages, projectId } = req.body;

        if (!messages) {
            return res.status(400).json({
                message: "messages is required"
            })
        }

        if (!projectId) {
            return res.status(400).json({
                message: "projectId is required"
            })
        }
            
        res.writeHead(200, {
            'Content-Type': 'text/event-stream',
            'Cache-Control': 'no-cache',
            'Connection': 'keep-alive'
        });

        res.flushHeaders();
        console.log("ai-agent api hit")
        const result = await agent.stream({ messages: [{ role: "user", content: messages }] }, {
            context: {
                projectId
            },
            streamMode: "custom"
        });
           

        for await (const chunk of result) {
      
            console.log(chunk)
            res.write(`data: ${(chunk)}\n\n`);
        }


    }
    catch (err) {
        console.log("error in agent route", err)
        res.write(`data: ${JSON.stringify({ final_response: "Error", error: err.message })}\n\n`);
    }
    finally {

     
            res.write(`event: done\ndata: {}\n\n`);
            res.end();
        
       
    }

})


export default aiRouter
