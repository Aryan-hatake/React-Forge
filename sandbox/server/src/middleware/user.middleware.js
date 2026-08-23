import jwt from "jsonwebtoken"


const getUser = async (req,res,next)=>{

    const token = req.cookies.token
    if(!token){
        console.log(token)
        return res.status(401).json({message:"Unauthorized"})
    }
    let decoded; 
    try{
        decoded = jwt.verify(token,process.env.JWT_SECRET)
    }
    catch(err){
         console.log(err)
         return res.status(401).json({message:"Unauthorized"})
    }
   
   req.user = decoded.id 
   next()
}

export default getUser