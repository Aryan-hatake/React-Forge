import express from "express";
import morgan from "morgan";
import aiRouter from "./routes/agent.route.js";
import cookieParser from "cookie-parser";
import cors from 'cors'

const app = express();
app.use(express.json());
app.use(morgan("dev"));
app.use(cors({
    origin: "https://react-forge.me",
    credentials: true
}))
app.use(cookieParser())

app.use("/api/ai", aiRouter);

export default app