import "dotenv/config";
import express, { type Application } from "express";
import cookieParser from "cookie-parser";
import cors from "cors";
import { createServer } from "http";
import { Server } from "socket.io";
import authRoutes from "./routes/auth.routes.js";
import spaceRoutes from "./routes/space.routes.js";
import ApiResponse from "./lib/apiResponseHandler.js";
import type {
  Consumer,
  DtlsParameters,
  MediaKind,
  Producer,
  Router,
  RtpCapabilities,
  RtpParameters,
  WebRtcTransport,
} from "mediasoup/types";
import type { Socket } from "socket.io";
import MediasoupService from "./services/mediasoup.js";
import { registerWebRtcHandlers } from "./handlers/webrtc.handlers.js";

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
export const io = new Server(server, {
  cors: {
    origin: process.env.CLIENT_URL || "http://localhost:3000",
    credentials: true,
  },
});

const rooms = new Map<string, Router>();
const peers = new Map<
  string,
  {
    roomId: string;
    transports: Map<string, WebRtcTransport>;
    producers: Map<string, Producer>;
    consumers: Map<string, Consumer>;
  }
>();

const mediasoupService = new MediasoupService();
mediasoupService.createWorkers();

io.on("connection", (socket: Socket) => {
  console.log("Client connected: ", socket.id);

  registerWebRtcHandlers(io, socket, mediasoupService);
});

const PORT = process.env.PORT || 8000;

server.listen(PORT, () => {
  console.log(`Server is running on port ${PORT}`);
});
