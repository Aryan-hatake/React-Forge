import mongoose from "mongoose";

const projectSchema = new mongoose.Schema({
   userId:{
    type:mongoose.Schema.Types.ObjectId,
    ref:"User",
    required:true
   },
   projectTitle:{
    type:String,
    required:true
   },
   projectId:{
    type:String,
    unique:true,
    required:true
   },
   sandboxId:{
    type:String,
    required:true
   },
   
  
},{
    timestamps:true
})

export default mongoose.model("projects",projectSchema)