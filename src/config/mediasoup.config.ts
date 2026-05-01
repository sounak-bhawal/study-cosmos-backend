import type { RtpCodecCapability, TransportListenInfo, WorkerLogLevel, WorkerLogTag } from 'mediasoup/types';
import os from 'os';

export const config = {
  // mediasoup settings
  mediasoup: {
    // Number of workers to launch.
    numWorkers: os.cpus().length,
    // Worker settings
    worker: {
      logLevel: 'warn' as WorkerLogLevel,
      logTags: [
        'info',
        'ice',
        'dtls',
        'rtp',
        'srtp',
        'rtcp',
      ] as WorkerLogTag[],
      rtcMinPort: 10000,
      rtcMaxPort: 10100,
    },
    // Router settings
    router: {
      mediaCodecs: [
        {
          kind: 'audio',
          mimeType: 'audio/opus',
          clockRate: 48000,
          channels: 2,
          preferredPayloadType: 100,
        },
        {
          kind: 'video',
          mimeType: 'video/VP8',
          clockRate: 90000,
          preferredPayloadType: 101,
          parameters: {
            'x-google-start-bitrate': 1000,
          },
        },
      ] as RtpCodecCapability[],
    },
    webRtcTransport: {
      listenInfos: [
        {
          protocol: 'udp',
          ip: process.env.MEDIASOUP_LISTEN_IP || '0.0.0.0',
          announcedIp: process.env.NODE_ENV === 'production' ? process.env.MEDIASOUP_ANNOUNCED_IP : '127.0.0.1',
          announcedAddress: process.env.NODE_ENV === 'production' ? process.env.MEDIASOUP_ANNOUNCED_IP : '127.0.0.1',
        },
        {
          protocol: 'tcp',
          ip: process.env.MEDIASOUP_LISTEN_IP || '0.0.0.0',
          announcedIp: process.env.NODE_ENV === 'production' ? process.env.MEDIASOUP_ANNOUNCED_IP : '127.0.0.1',
          announcedAddress: process.env.NODE_ENV === 'production' ? process.env.MEDIASOUP_ANNOUNCED_IP : '127.0.0.1',
        }
      ] as TransportListenInfo[],
      initialAvailableOutgoingBitrate: 1000000,
    },
  },
};