const express = require('express');
const http = require('http');
const { Server } = require('socket.io');

const app = express();
const server = http.createServer(app);
const io = new Server(server, { cors: { origin: '*' } });

// 👇 Insert the improved Redis setup function here
const { createAdapter } = require('@socket.io/redis-adapter');
const { createClient } = require('redis');

async function setupRedisAdapter(io) {
  const url = process.env.REDIS_URL;
  if (!url) {
    console.warn('⚠️ No REDIS_URL set — running WITHOUT Redis adapter');
    return;
  }

  const pub = createClient({ url });
  const sub = pub.duplicate();

  pub.on('error', (err) => console.error('Redis pub error:', err));
  sub.on('error', (err) => console.error('Redis sub error:', err));

  pub.options.socket = pub.options.socket || {};
  pub.options.socket.reconnectStrategy = (retries) =>
    Math.min(1000 * retries, 10_000);
  sub.options.socket = sub.options.socket || {};
  sub.options.socket.reconnectStrategy = (retries) =>
    Math.min(1000 * retries, 10_000);

  try {
    await pub.connect();
    await sub.connect();
    io.adapter(createAdapter(pub, sub));
    console.log('✅ Redis adapter ready');

    const close = async () => {
      try { await pub.quit(); } catch {}
      try { await sub.quit(); } catch {}
      process.exit(0);
    };
    process.on('SIGTERM', close);
    process.on('SIGINT', close);
  } catch (e) {
    console.error('❌ Failed to init Redis adapter, continuing without it:', e);
  }
}

// 🔧 Call it here
setupRedisAdapter(io);

// --- Your normal app setup continues
app.use(express.static('public'));

io.on('connection', (socket) => {
  console.log('Client connected', socket.id);
  socket.on('disconnect', (reason) => {
    console.log('Client disconnected:', reason);
  });
});

const port = process.env.PORT || 3000;
server.listen(port, () => console.log(`Server running on ${port}`));

