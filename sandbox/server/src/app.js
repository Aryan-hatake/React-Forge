import express from 'express'
import morgan from 'morgan'
import { v4 as uuid } from 'uuid'
import { createService } from './kubernetes/service.js'
import { createPod } from './kubernetes/pod.js'
import { createTTL } from './config/redis.js'
import getUser from './middleware/user.middleware.js'
import projectModel from './model/project.model.js'
import cookieParser from 'cookie-parser'
import connectDB from './config/db.js'
import mongoose from 'mongoose'
import cors from 'cors'

const app = express()

app.use(express.json())
app.use(morgan("dev"))
app.use(cors({
    origin: "https://react-forge.me",
    credentials: true
}))
app.use(cookieParser())
connectDB()



app.get("/api/sandbox/health", (req, res) => {
    res.status(200).json({
        message: "health ok"
    })
})

app.get("/api/sandbox/ready", (req, res) => {
    res.status(200).json({
        message: "ok"
    })
})

app.post("/api/sandbox/start", getUser, async (req, res) => {

    const { projectTitle, projectId } = req.query
    const user = req.user

    const sandboxId = uuid();




    const projectExists = await projectModel.findOne({
        userId: user,
        projectTitle
    })
     
    
     let newProject;
    if (!projectExists) {
        const newProjectId = uuid()
       newProject =  await projectModel.create({
            userId: user,
            projectTitle,
            projectId:newProjectId,
            sandboxId: sandboxId
        })
    }

    if (projectExists) {

        projectExists.sandboxId= sandboxId
        await projectExists.save()
    }
    const response = await Promise.all([
        createPod(sandboxId,projectExists ? projectExists.projectId : newProject.projectId),
        createService(sandboxId),
        createTTL(sandboxId)
    ])

    if (!response) {
        return res.status(500).json({
            message: "Failed to create sandbox"
        })
    }
    return res.status(200).json({
        message: "Sandbox created successfully",
        sandboxId,
        response,
        projectDetails:{
            projectTitle : projectExists ? projectExists.projectTitle : newProject.projectTitle,
            projectId : projectExists ?  projectExists.projectId : newProject.projectId,
            sandboxId : projectExists ? projectExists.sandboxId : newProject.sandboxId
        },
        agentUrl: `${sandboxId}.agent.react-forge.me`,
        previewUrl: `${sandboxId}.preview.react-forge.me`
    })
})

app.get("/api/sandbox/getProjects",getUser,async(req,res)=>{
    const user = req.user
    const projects = await projectModel.find({
        userId: user
    })

    if (!projects) {
        return res.status(404).json({
            message: "No projects found"
        })
    }

    return res.status(200).json({
        message: "Projects fetched successfully",
        projects
    })
})

app.get("/api/sandbox/:userId/:projectTitle/:sandboxId",getUser,async(req,res)=>{
    const {projectTitle,sandboxId,userId} = req.params
    const user = req.user
    console.log("user from sandbox",userId)
    console.log("user from server",user)
    if(userId!==user){
        return res.status(401).json({
            message: "Unauthorized"
        })
    }
    const project = await projectModel.findOne({
        userId: user,
        projectTitle,
    })
    if (!project) {
        return res.status(404).json({
            message: "Project not found"
        })
    }
    if(!project.sandboxId){
        return res.status(200).json({
            createNewSandBox:true,
            message: "Sandbox id does not match , create a new sandbox"
        })
    }
    return res.status(200).json({
        message: "Project fetched successfully",
        project,
        createNewSandBox:false,
        agentUrl: `${sandboxId}.agent.react-forge.me`,
        previewUrl: `${sandboxId}.preview.react-forge.me`
    })
})

export default app
