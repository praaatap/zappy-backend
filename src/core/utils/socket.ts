import { Server as SocketServer } from "socket.io";
import { Server as HttpServer } from "http";
import { logger } from "./logger";

let io: SocketServer | null = null;

export const initSocket = (httpServer: HttpServer) => {
  io = new SocketServer(httpServer, {
    cors: {
      origin: "*", // Adjust for production
      methods: ["GET", "POST"]
    }
  });

  io.on("connection", (socket) => {
    logger.info(`🔌 Client connected to Socket.io: ${socket.id}`);
    
    socket.on("join-zap", (zapId: string) => {
      socket.join(`zap_${zapId}`);
      logger.info(`🔌 Socket ${socket.id} joined room: zap_${zapId}`);
    });

    socket.on("disconnect", () => {
      logger.info(`🔌 Client disconnected: ${socket.id}`);
    });
  });

  return io;
};

export const getIO = () => {
  if (!io) {
    throw new Error("Socket.io not initialized!");
  }
  return io;
};

/**
 * Emit event to a specific Zap room
 */
export const emitZapUpdate = (zapId: string, event: string, data: any) => {
  if (io) {
    io.to(`zap_${zapId}`).emit(event, data);
  }
};
