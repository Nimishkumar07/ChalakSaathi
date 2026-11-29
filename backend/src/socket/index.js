import { Server } from 'socket.io';
import { z } from 'zod';
import { authenticate } from '../services/demoAuth.js';
import { financialEvents } from './financialEvents.js';
import { allowedOrigin } from '../middleware/demoSecurity.js';

const handshake = z.strictObject({ token: z.string().regex(/^[A-Za-z0-9_-]{43}$/) });
const room = (workspace, role, identity) => `${workspace}:${role}:${identity}`;

export function attachRealtime(httpServer) {
  const io = new Server(httpServer, { serveClient: false, maxHttpBufferSize: 4096,
    allowRequest: (req, next) => next(null, allowedOrigin(req)),
  });
  io.use(async (socket, next) => {
    try {
      const { token } = handshake.parse(socket.handshake.auth);
      socket.data.auth = await authenticate(`Bearer ${token}`);
      next();
    } catch { next(Object.assign(new Error('Demo authentication required.'), { data: { code: 'UNAUTHORIZED' } })); }
  });
  io.on('connection', socket => {
    const auth = socket.data.auth;
    socket.join(room(auth.workspaceId, auth.role, auth.userId));
    const expiry = setTimeout(() => {
      socket.emit('auth:expired');
      socket.disconnect(true);
    }, Math.max(0, new Date(auth.expiresAt).getTime() - Date.now()));
    expiry.unref?.();
    socket.on('disconnect', () => clearTimeout(expiry));
    socket.on('room:join', (_payload, ack) => {
      if (typeof ack === 'function') ack({ success: false, error: 'ROOM_ACCESS_DENIED' });
    });
  });
  const publish = batch => {
    const rooms = new Set([
      room(batch.workspaceId, 'owner', batch.ownerId),
      room(batch.workspaceId, 'driver', batch.driverId),
    ]);
    const payload = { batchId: String(batch._id), tripId: String(batch.tripId), at: new Date(batch.confirmedAt).toISOString() };
    // Check expiry at delivery too: a timer delayed by a busy event loop cannot leak updates.
    for (const socket of io.sockets.sockets.values()) {
      if (![...rooms].some(name => socket.rooms.has(name))) continue;
      if (new Date(socket.data.auth.expiresAt).getTime() <= Date.now()) socket.disconnect(true);
      else socket.emit('expense:created', payload);
    }
  };
  financialEvents.on('persisted', publish);
  return {
    io,
    close(callback) { financialEvents.off('persisted', publish); io.close(callback); },
  };
}
