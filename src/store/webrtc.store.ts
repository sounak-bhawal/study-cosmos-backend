import type { Router } from "mediasoup/types";
import type { PeerInfo } from "../types/webrtc.types.js";

export const rooms = new Map<string, Router>();
export const peers = new Map<string, PeerInfo>();