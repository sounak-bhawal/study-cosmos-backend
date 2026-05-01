import type { Router, WebRtcTransport, Worker } from "mediasoup/types";
import { config } from "../config/mediasoup.config.js";
import * as mediasoup from "mediasoup";

class MediasoupService {
  public mediasoupWorkers: Worker[];
  public nextWorkerIndex: number;

  constructor() {
    this.mediasoupWorkers = [];
    this.nextWorkerIndex = 0;
  }

  public async createWorkers() {
    for (let i = 0; i < config.mediasoup.numWorkers; i++) {
      const worker = await mediasoup.createWorker(config.mediasoup.worker);

      worker.on("died", () => {
        console.error(
          "mediasoup worker died, exiting in 2 seconds... [pid:%d]",
          worker.pid,
        );
        setTimeout(() => process.exit(1), 2000);
      });
      this.mediasoupWorkers.push(worker);
    }
  }

  public getWorker(): Worker {
    const worker = this.mediasoupWorkers[this.nextWorkerIndex];
    this.nextWorkerIndex =
      (this.nextWorkerIndex + 1) % this.mediasoupWorkers.length;
    if (!worker) {
      throw new Error("No mediasoup workers available");
    }
    return worker;
  }

  public async getOrCreateRouter(
    rooms: Map<string, Router>,
    roomId: string,
  ): Promise<Router> {
    if (rooms.has(roomId)) {
      return rooms.get(roomId)!;
    }
    const worker = this.getWorker();
    const router = await worker.createRouter(config.mediasoup.router);
    rooms.set(roomId, router);
    return router;
  }

  public async createWebRtcTransport(router: Router): Promise<WebRtcTransport> {
    return await router.createWebRtcTransport(config.mediasoup.webRtcTransport);
  }
}

export default MediasoupService;
