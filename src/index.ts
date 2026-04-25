import "dotenv/config";
import express, { type Application } from "express";
import cookieParser from "cookie-parser";
import cors from "cors";
import { createServer } from "http";
import authRoutes from "./routes/auth.routes.js";
import spaceRoutes from "./routes/space.routes.js";
import ApiResponse from "./lib/apiResponseHandler.js";

const app: Application = express();
app.use(
  cors({
    origin: process.env.CLIENT_URL || "http://localhost:3000",
    credentials: true,
  }),
);

app.use(express.json());
app.use(cookieParser());

app.use("/api/auth", authRoutes);
app.use("/api/space", spaceRoutes);

app.get("/api/health", (req, res) => {
  res.status(200).json(new ApiResponse(200, null, "Sab thik hai bhai"));
});

const server = createServer(app);
const PORT = process.env.PORT || 8000;

server.listen(PORT, () => {
  console.log(`Server is running on port ${PORT}`);
});
