const { Server } = require('socket.io');
const { createRedisConnection } = require('../config/redis');
const { CHANNEL } = require('./eventBus');
const env = require('../config/env');

let io = null;
let subscriber = null;

function initSocketServer(httpServer) {
  io = new Server(httpServer, {
    cors: {
      origin: true,
      methods: ['GET', 'POST'],
      credentials: true,
    },
  });

  io.on('connection', (socket) => {
    socket.emit('connected', { message: 'RelayWatch realtime stream active' });
  });

  subscriber = createRedisConnection();
  subscriber.subscribe(CHANNEL, (err) => {
    if (err) console.error('[SocketServer] Redis subscribe error:', err.message);
  });

  subscriber.on('message', (_channel, rawMessage) => {
    try {
      const { type, payload } = JSON.parse(rawMessage);
      if (io) io.emit(type, payload);
    } catch (err) {
      console.error('[SocketServer] Invalid message:', err.message);
    }
  });

  return io;
}

async function closeSocketServer() {
  if (subscriber) {
    await subscriber.quit();
    subscriber = null;
  }
  if (io) {
    io.close();
    io = null;
  }
}

module.exports = { initSocketServer, closeSocketServer };
