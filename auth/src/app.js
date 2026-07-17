import express from 'express'
import dotenv from 'dotenv'
import jwt from 'jsonwebtoken'
import passport from "passport"
import {Strategy as GoogleStrategy } from 'passport-google-oauth20'
import mongoose from 'mongoose'
import userModel from '../model/user.model.js'
import cookieParser from 'cookie-parser'
dotenv.config()
const app = express()


app.use(cookieParser({
    
}))
app.use(passport.initialize())

passport.use(new GoogleStrategy({
    clientID:process.env.GOOGLE_CLIENT,
    clientSecret:process.env.GOOGLE_SECRET,
    callbackURL:"/api/auth/google/callback"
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

app.get("/api/auth/google/callback",passport.authenticate('google',{session:false}),(req,res)=>{
    
    const user = req.user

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
    res.status(200).json({
        message:"google auth completed"
    })
     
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

export default app