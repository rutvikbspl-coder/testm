import { io, Socket } from 'socket.io-client';
import { resolveLocalDevUrl } from './api';

const SOCKET_URL = resolveLocalDevUrl(
  process.env.EXPO_PUBLIC_SOCKET_URL || 'https://bistro-bed-api.onrender.com'
);

let socket: Socket | null = null;

export function connectRoamverlySocket(accessToken: string): Socket {
  if (socket && socket.connected) return socket;
  if (socket) socket.disconnect();

  socket = io(SOCKET_URL, {
    auth: { token: accessToken },
    transports: ['websocket', 'polling'],
  });
  return socket;
}

export function joinConversationRoom(conversationId: string) {
  if (socket && socket.connected) {
    socket.emit('chat:join', conversationId);
  }
}

export function disconnectRoamverlySocket() {
  if (socket) {
    socket.disconnect();
    socket = null;
  }
}

export function getRoamverlySocket(): Socket | null {
  return socket;
}

