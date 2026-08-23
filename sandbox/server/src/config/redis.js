import {Redis} from 'ioredis'
import {deletePod} from '../kubernetes/pod.js'
import {deleteService} from '../kubernetes/service.js'
import projectModel from '../model/project.model.js'

const redis = new Redis(process.env.REDIS_URL)
const subscriber = new Redis(process.env.REDIS_URL)

subscriber.config('SET', 'notify-keyspace-events', 'Ex');


redis.on("connect",()=>{
    console.log("Redis connected successfully")
})

redis.on("error",(err)=>{
    console.log("Redis connection error",err)
})

subscriber.subscribe('__keyevent@0__:expired', (err) => {
  if (err) console.error('Subscribe failed:', err);
  else console.log('Listening for expired keys...');
});


subscriber.on('message', async(channel, expiredKey) => {
  console.log(`Key expired: ${expiredKey}`);
  const sandboxId = expiredKey.split(":")[1]
   try{

     await Promise.all([deleteService(sandboxId),deletePod(sandboxId),projectModel.updateOne({sandboxId:sandboxId},{$set:{sandboxId:null}})
])
     console.log("all services of sandbox "+sandboxId+" are down!")
    }
    catch(err){
       console.log("err in shutting services of sandbox "+sandboxId+" "+err)
    }

});


export async function createTTL(sandboxId){
    await redis.set(`sandbox:${sandboxId}`,'{status:active}','EX',20*60)
}



