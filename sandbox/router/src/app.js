import express from 'express'
import morgan from 'morgan'
import { createProxyMiddleware } from 'http-proxy-middleware'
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

    const target =  `http://sandbox-service-${sandboxId}`

     const proxy = await getProxy(sandboxId,target)
     proxy(req,res,next);
    }

})


export default app