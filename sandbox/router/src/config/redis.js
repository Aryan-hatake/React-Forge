import { Redis } from "ioredis";

console.log(process.env.REDIS_URL)
const redis = new Redis(process.env.REDIS_URL)


export async function refreshTTL(sandboxId) {
    await redis.expire(`sandbox:${sandboxId}`, 20*60);
}

redis.on("connect",()=>{
    console.log("Redis connected successfully")
})

redis.on("error",(err)=>{
    console.log("Redis connection error",err)
})

