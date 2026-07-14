import type { Consumer, Producer, WebRtcTransport } from "mediasoup/types";

export interface PeerInfo {
  roomId: string;
  userId: string;
  transports: Map<string, WebRtcTransport>;
  producers: Map<string, Producer>;
  consumers: Map<string, Consumer>;
}
