import express from 'express'
import morgan from 'morgan'
import { createProxyMiddleware } from 'http-proxy-middleware'
import { refreshTTL } from './config/redis.js';
import http from 'http';
import cors from 'cors'
const app = express()

app.use(express.json())
app.use(morgan("dev"))
app.use(cors({
    origin: "https://react-forge.me",
    credentials: true
}))

app.get("/health", (req, res) => {
    res.status(200).json({
        message: "ok"
    })
})

app.get("/ready", (req, res) => {
    res.status(200).json({
        message: "ok"
    })
})

const cacheProxy = {}
const cacheAgentProxy = {}

const getProxy = async (sandboxId, target) => {

    if (!cacheProxy[sandboxId]) {
        cacheProxy[sandboxId] = createProxyMiddleware({
            target: target,
            changeOrigin: true,
            ws: true
        })
    }
    return cacheProxy[sandboxId];

}
const getAgentProxy = async (sandboxId, target) => {
    if (!cacheAgentProxy[sandboxId]) {
        cacheAgentProxy[sandboxId] = createProxyMiddleware({
            target: target,
            changeOrigin: true,
            ws: false,
            agent: false,
            on: {
                error: (err, req, res) => {
                    console.log("❌ Proxy error:", err.message);
                    if (res?.destroy) res.destroy();
                    else if (res?.end) res.end();
                }
            }
        })
    }
    return cacheAgentProxy[sandboxId];
}


app.use(async (req, res, next) => {

    const sandboxId = req.headers.host.split('.')[0];



    if (req.headers.host.split('.')[1] === "agent") {

        console.log("routing to  agent...")
        const target = `http://sandbox-service-${sandboxId}:3000`

        const proxy = await getAgentProxy(sandboxId, target)
        proxy(req, res, next);

    } else {
        console.log("routing to preview :", sandboxId)
        const target = `http://sandbox-service-${sandboxId}`

        const proxy = await getProxy(sandboxId, target)
        proxy(req, res, next);
    }

})
const server = http.createServer(app);

server.on("upgrade", async (req, socket, head) => {

    console.log("⚡ WebSocket upgrade request received");
    const sandboxId = req.headers.host.split('.')[0];
    const host = req.headers.host;
    const type = host.split('.')[1];
    console.log("hittinggg refreshhh................")
    await refreshTTL(sandboxId);
    const target = `http://sandbox-service-${sandboxId}:3000`


    console.log({
        host: req.headers.host,
        sandboxId,
        target,
    });

    if (type === "agent") {

        console.log("routing to agent for socket connection...")
        const proxy = await getAgentProxy(sandboxId, target)
        proxy.upgrade(req, socket, head);
        console.log("⭐ connected to agent")
    }
    else if (type === 'preview') {
        console.log("routing to preview for socket connection...")
        const proxy = await getProxy(sandboxId, target);
        proxy.upgrade(req, socket, head);
        console.log("⭐ connected to preview")
    } else {
        socket.destroy();
    }
})



export default server