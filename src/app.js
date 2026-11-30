import express from "express";
import cors from "cors";
import 'dotenv/config';
import {logger} from "./middleware/logger.js";
import cookieParser from 'cookie-parser';
import {notFoundHandler} from "./middleware/notFoundHandler.js";
import {errorHandler} from "./middleware/errorHandler.js";
import {config} from "./config.js";
import apiRouter from "./routes/index.js";


const app = express();

// Middleware
app.use(express.json());
app.use(cors({ origin: config.corsOrigin }));
app.use(cookieParser());
app.use(logger);

// Routes
app.use("/api/v1", apiRouter);

// Error handlers
app.use(notFoundHandler);
app.use(errorHandler);

export default app;
