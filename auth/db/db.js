import mongoose from "mongoose";


const connectDB = async()=>{
    try{
        const connect = await mongoose.connect(process.env.AUTH_DB)
        console.log("auth db connected")
    }
    catch(err){
        console.log("auth db connection failed",err)
    }

}
export default connectDB