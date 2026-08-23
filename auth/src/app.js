import express from 'express'
import dotenv from 'dotenv'
import jwt from 'jsonwebtoken'
import passport from "passport"
import {Strategy as GoogleStrategy } from 'passport-google-oauth20'
import mongoose from 'mongoose'
import userModel from '../model/user.model.js'
import cookieParser from 'cookie-parser'
import {sendToQueue} from './queue.js'
import cors from 'cors'

const app = express()


app.use(cors({
    origin: "https://react-forge.me",
    credentials: true
}))
app.use(express.json())
app.use(cookieParser())
app.use(passport.initialize())

passport.use(new GoogleStrategy({
    clientID:process.env.GOOGLE_CLIENT,
    clientSecret:process.env.GOOGLE_SECRET,
    callbackURL:"https://api.react-forge.me/api/auth/google/callback"
},async(accessToken,refreshToken,profile,done)=>{
    let user = await userModel.findOne({
        $or:[
            {email:profile.emails[0].value},
            {googleId:profile.id}
        ]
    })
    if(!user){
         user = await userModel.create({
            name:profile.displayName,
            email:profile.emails[0].value,
            avatar:profile.photos[0].value,
            googleId:profile.id 
        })
    }
    return done(null,user);
}))

app.get("/api/auth/",(req,res)=>{
    res.status(200).json({
        message:"auth server"
    })
})
app.get("/api/auth/google",passport.authenticate("google",{scope:['profile','email']}))

app.get("/api/auth/google/callback",passport.authenticate('google',{session:false}),async(req,res)=>{
    
    const user = req.user
    
    await sendToQueue({
        to:user.email,
        userId:user._id,
        avatar:user.avatar
    })

    const token = jwt.sign(
        {
            id:req.user.id,
            googleId:req.user.googleId
        }, process.env.JWT_SECRET,
        {expiresIn:"3h"}
    )
     res.cookie("token",token,{
        httpOnly:true,
        sameSite:"lax",
        maxAge: 3 * 60  * 60 * 1000 
     })

     return res.redirect("https://react-forge.me/")
})

app.get("/api/auth/health",(req,res)=>{
    res.status(200).json({
        message:"auth server is in good health"
    })
})
app.get("/api/auth/ready",(req,res)=>{
    res.status(200).json({
        message:"auth server is ready"
    })
})
app.get("/api/auth/me",async(req,res)=>{
     let token = req.cookies.token
    if(!token){
        return res.status(401).json({
            message:"Unauthorized"
        })
    }
    const decodedToken = jwt.verify(token,process.env.JWT_SECRET)
    const user = await userModel.findById(decodedToken.id)
    if(!user){
        return res.status(404).json({
            message:"User not found"
        })
    }
    return res.status(200).json({
        message:"User found",
        user
    })
})

export default app