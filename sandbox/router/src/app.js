import express from 'express'
import morgan from 'morgan'
import { createProxyMiddleware } from 'http-proxy-middleware'
import http from 'http';
const app = express()

app.use(morgan("dev"))

app.get("/health",(req,res)=>{
    res.status(200).json({
        message:"ok"
    })
})

app.get("/ready",(req,res)=>{
    res.status(200).json({
        message:"ok"
    })
})

const cacheProxy = {}
const cacheAgentProxy = {}

const getProxy = async(sandboxId,target)=>{
   
    if(!cacheProxy[sandboxId]){
        cacheProxy[sandboxId] = createProxyMiddleware({
            target: target,
            changeOrigin: true,
            ws:true
        })
    }
    return cacheProxy[sandboxId];

}
const getAgentProxy =  async(sandboxId,target)=>{
     if(!cacheAgentProxy[sandboxId]){
        cacheAgentProxy[sandboxId] = createProxyMiddleware({
            target: target,
            changeOrigin: true,
            ws:true
        })
     }
     return cacheAgentProxy[sandboxId];
}


app.use(async (req,res,next)=>{
   
    const sandboxId = req.headers.host.split('.')[0];
    
    if(req.headers.host.split('.')[1] === "agent"){
        
        console.log("routing to  agent...")
        const target =  `http://sandbox-service-${sandboxId}:3000`

        const proxy = await getAgentProxy(sandboxId,target)
        proxy(req,res,next);

    }else{
        console.log("routing to preview :",sandboxId)
    const target =  `http://sandbox-service-${sandboxId}`

     const proxy = await getProxy(sandboxId,target)
     proxy(req,res,next);
    }

})
const server = http.createServer(app);

server.on("upgrade", async (req,socket,head)=>{
    
     console.log("⚡ WebSocket upgrade request received");
    const sandboxId = req.headers.host.split('.')[0];
    const host = req.headers.host;
    const type = host.split('.')[ 1 ];
    
       console.log(`WS upgrade request: ${host}, sandboxId: ${sandboxId}, type: ${type}`)

    if(type === "agent"){
        console.log("routing to agent")
        const target = `http://sandbox-service-${sandboxId}:3000`
        const proxy =  await getAgentProxy(sandboxId,target)
        console.log("proxy",proxy)
        proxy.upgrade(req,socket,head);
    }
    else if (type === 'preview') {
        const proxy = await getProxy(sandboxId);
        proxy.upgrade(req, socket, head);
    } else {
        socket.destroy();
    }
})



export default server