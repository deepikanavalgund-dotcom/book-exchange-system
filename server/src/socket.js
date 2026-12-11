import { Server } from 'socket.io';
import jwt from 'jsonwebtoken';
import cookie from 'cookie';
import { config } from './config.js';
import { prisma } from './db.js';

let io;
export const getIO = () => io;

// Focus-room presence (in memory; fine for one instance, use the Redis adapter to scale out).
const room = new Map(); // socket.id -> { userId, name, avatarUrl, status, subject, endsAt }

export function initSocket(server) {
  io = new Server(server, { cors: { origin: config.clientOrigins, credentials: true } });

  io.use(async (socket, next) => {
    try {
      const raw = socket.handshake.headers.cookie || '';
      const token = cookie.parse(raw).token;
      if (!token) return next(new Error('unauthorized'));
      const payload = jwt.verify(token, config.jwtSecret);
      const user = await prisma.user.findUnique({ where: { id: payload.sub } });
      if (!user || !user.isActive) return next(new Error('unauthorized'));
      socket.data.user = user;
      next();
    } catch { next(new Error('unauthorized')); }
  });

  io.on('connection', (socket) => {
    const u = socket.data.user;
    socket.join(`user:${u.id}`);
    if (u.role === 'ADMIN') socket.join('admins');

    const broadcast = () => io.to('focus-room').emit('room:state', [...room.values()]);

    socket.on('room:join', () => {
      socket.join('focus-room');
      room.set(socket.id, { userId: u.id, name: u.name, avatarUrl: u.avatarUrl, status: 'idle', subject: null, endsAt: null });
      broadcast();
    });
    socket.on('room:status', (p = {}) => {
      const me = room.get(socket.id);
      if (!me) return;
      const status = ['idle', 'focusing', 'break'].includes(p.status) ? p.status : 'idle';
      me.status = status;
      me.subject = typeof p.subject === 'string' ? p.subject.slice(0, 40) : null;
      me.endsAt = Number.isFinite(p.endsAt) ? p.endsAt : null;
      broadcast();
    });
    socket.on('room:leave', () => { socket.leave('focus-room'); room.delete(socket.id); broadcast(); });
    socket.on('disconnect', () => { if (room.delete(socket.id)) broadcast(); });
  });
  return io;
}
