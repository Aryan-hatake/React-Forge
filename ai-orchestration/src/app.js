import express from "express";
import morgan from "morgan";
import aiRouter from "./routes/agent.route.js";

const app = express();
app.use(express.json());
app.use(morgan("dev"));

app.use("/api/ai", aiRouter);

export default app