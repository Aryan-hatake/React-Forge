import app from './src/app.js'
import dotenv from 'dotenv'
dotenv.config()

app.listen(process.env.PORT || 3000,()=>{
    console.log(`notification service is running on port ${process.env.PORT || 3000}`)
})