import { io, Socket } from 'socket.io-client';
import { API_BASE } from './api';

let socket: Socket | null = null;
export function connectSocket(): Socket {
  if (!socket) socket = io(API_BASE || window.location.origin, { withCredentials: true, transports: ['websocket', 'polling'] });
  return socket;
}
export function disconnectSocket() { socket?.disconnect(); socket = null; }
