import express from 'express'
import morgan from 'morgan'
import fs from 'fs'
const app = express()

app.use(morgan('dev'))

app.get('/health',(req,res)=>{
    res.status(200).json({
        message:"ok"
    })
})

app.get("/",async(req,res)=>{
    res.status(200).json({
        message:"Agent landing page"
    })
})

app.get('/ready',(req,res)=>{
    res.status(200).json({
        message:"ok"
    })
})

const WORK_DIR = '/workspace'

app.get("/list-files",async(req,res)=>{

    const files = fs.readdirSync(WORK_DIR);
    res.status(200).json({
        message:"files fetched successfully",
        files
    })
    
})

export default app