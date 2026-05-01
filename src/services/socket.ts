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
import { io } from "../index.js";
import type { Socket } from "socket.io";
import MediasoupService from "./mediasoup.js";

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

  peers.set(socket.id, {
    roomId: "",
    transports: new Map(),
    producers: new Map(),
    consumers: new Map(),
  });

  // Signalling: Join room
  socket.on("join-room", async ({ roomId }: { roomId: string }, callback) => {
    try {
      console.log(`Peer ${socket.id} joining room ${roomId}`);
      const router = await mediasoupService.getOrCreateRouter(rooms, roomId);
      const peerInfo = peers.get(socket.id);
      if (!peerInfo) {
        throw new Error("Peer info not found");
      }
      peerInfo.roomId = roomId;
      socket.join(roomId);
      console.log(peers);
      return callback({
        success: true,
        message: `Joined room ${roomId} successfully`,
        data: {
          rtpCapabilities: router.rtpCapabilities,
        },
        error: null,
      });
    } catch (error) {
      return callback({
        success: false,
        message: "Failed to join room",
        data: null,
        error: error instanceof Error ? error.message : String(error),
      });
    }
  });

  // Signalling: Create WebRTC transport
  socket.on("create-transport", async (_, callback) => {
    try {
      const peerInfo = peers.get(socket.id);
      if (!peerInfo) {
        throw new Error("Peer info not found");
      }
      const router = rooms.get(peerInfo.roomId);
      if (!router) {
        throw new Error("Router not found for room");
      }
      const transport = await mediasoupService.createWebRtcTransport(router);
      console.log(`Created transport ${transport.id} for peer ${socket.id}`);
      peerInfo.transports.set(transport.id, transport);
      console.log(peerInfo.transports);
      const transportOptions = {
        id: transport.id,
        iceParameters: transport.iceParameters,
        iceCandidates: transport.iceCandidates,
        dtlsParameters: transport.dtlsParameters,
      };
      return callback({
        success: true,
        message: "Transport created successfully",
        data: transportOptions,
        error: null,
      });
    } catch (error) {
      return callback({
        success: false,
        message: "Failed to create transport",
        data: null,
        error: error instanceof Error ? error.message : String(error),
      });
    }
  });

  // Signalling: Connect WebRTC transport
  socket.on(
    "connect-transport",
    async (
      {
        transportId,
        dtlsParameters,
      }: { transportId: string; dtlsParameters: DtlsParameters },
      callback,
    ) => {
      try {
        const peerInfo = peers.get(socket.id);
        if (!peerInfo) {
          throw new Error("Peer info not found");
        }
        console.log(
          `Connecting transport ${transportId} for peer ${socket.id}`,
        );
        console.log(peerInfo.transports);
        const transport = peerInfo.transports.get(transportId);
        if (!transport) {
          throw new Error("Transport not found");
        }
        await transport.connect({ dtlsParameters });
        return callback({
          success: true,
          message: "Transport connected successfully",
          data: null,
          error: null,
        });
      } catch (error) {
        return callback({
          success: false,
          message: "Failed to connect transport",
          data: null,
          error: error instanceof Error ? error.message : String(error),
        });
      }
    },
  );

  // Signalling: Produce media
  socket.on(
    "produce",
    async (
      {
        transportId,
        kind,
        rtpParameters,
      }: { transportId: string; kind: MediaKind; rtpParameters: RtpParameters },
      callback,
    ) => {
      try {
        const peerInfo = peers.get(socket.id);
        if (!peerInfo) {
          throw new Error("Peer info not found");
        }
        const transport = peerInfo.transports.get(transportId);
        if (!transport) {
          throw new Error("Transport not found");
        }
        const producer = await transport.produce({ kind, rtpParameters });
        peerInfo.producers.set(producer.id, producer);
        socket.to(peerInfo.roomId).emit("new-producer", {
          producerId: producer.id,
          socketId: socket.id,
          kind,
        });
        return callback({
          success: true,
          message: "Media produced successfully",
          data: { producerId: producer.id },
          error: null,
        });
      } catch (error) {
        return callback({
          success: false,
          message: "Failed to produce media",
          data: null,
          error: error instanceof Error ? error.message : String(error),
        });
      }
    },
  );

  // Signalling: Get list of existing producers in the room
  socket.on("get-producers", async (callback) => {
    try {
      const peerInfo = peers.get(socket.id);
      if (!peerInfo) {
        throw new Error("Peer info not found");
      }
      const roomId = peerInfo.roomId;
      type ProducerInfo = {
        producerId: string;
        socketId: string;
        kind: MediaKind;
      };
      const producers: ProducerInfo[] = [];
      peers.forEach((otherPeer, otherSocketId) => {
        if (otherPeer.roomId === roomId && otherSocketId !== socket.id) {
          otherPeer.producers.forEach((producer) => {
            producers.push({
              producerId: producer.id,
              socketId: otherSocketId,
              kind: producer.kind,
            });
          });
        }
      });
      return callback({
        success: true,
        message: "Producers retrieved successfully",
        data: producers,
        error: null,
      });
    } catch (error) {
      return callback({
        success: false,
        message: "Failed to get producers",
        data: null,
        error: error instanceof Error ? error.message : String(error),
      });
    }
  });

  // Signalling: Consume media
  socket.on(
    "consume",
    async (
      {
        transportId,
        producerId,
        rtpCapabilities,
      }: {
        transportId: string;
        producerId: string;
        rtpCapabilities: RtpCapabilities;
      },
      callback,
    ) => {
      try {
        const peerInfo = peers.get(socket.id);
        if (!peerInfo) {
          throw new Error("Peer info not found");
        }
        const router = rooms.get(peerInfo.roomId);
        if (!router) {
          throw new Error("Router not found for room");
        }
        if (!router.canConsume({ producerId, rtpCapabilities })) {
          throw new Error("Cannot consume this producer");
        }
        const transport = peerInfo.transports.get(transportId);
        if (!transport) {
          throw new Error("Transport not found");
        }
        const consumer = await transport.consume({
          producerId,
          rtpCapabilities,
          paused: true, // Start paused, client will resume when ready
        });
        peerInfo.consumers.set(consumer.id, consumer);
        return callback({
          success: true,
          message: "Media consumed successfully",
          data: {
            consumerId: consumer.id,
            producerId,
            kind: consumer.kind,
            rtpParameters: consumer.rtpParameters,
          },
          error: null,
        });
      } catch (error) {
        return callback({
          success: false,
          message: "Failed to consume media",
          data: null,
          error: error instanceof Error ? error.message : String(error),
        });
      }
    },
  );

  // Signalling: Resume consumer on server
  socket.on(
    "resume-consumer",
    async ({ consumerId }: { consumerId: string }, callback) => {
      try {
        const peerInfo = peers.get(socket.id);
        if (!peerInfo) {
          throw new Error("Peer info not found");
        }
        const consumer = peerInfo.consumers.get(consumerId);
        if (consumer) {
          await consumer.resume();
          return callback({
            success: true,
            message: "Consumer resumed successfully",
            data: null,
            error: null,
          });
        }
        return callback({
          success: false,
          message: "Consumer not found",
          data: null,
          error: null,
        });
      } catch (error) {
        return callback({
          success: false,
          message: "Failed to resume consumer",
          data: null,
          error: error instanceof Error ? error.message : String(error),
        });
      }
    },
  );

  // Handle disconnection
  socket.on("disconnect", () => {
    console.log("Client disconnected: ", socket.id);
    const peerInfo = peers.get(socket.id);
    if (peerInfo) {
      // Clean up transports, producers, consumers
      peerInfo.transports.forEach((transport) => transport.close());
      peerInfo.producers.forEach((producer) => producer.close());
      peerInfo.consumers.forEach((consumer) => consumer.close());
      peers.delete(socket.id);
    }
  });
});
