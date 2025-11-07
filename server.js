const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const { createAdapter } = require('@socket.io/redis-adapter');
const { createClient } = require('redis');

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: { origin: '*' },
});

// --- Redis adapter (same as customer setup)
(async () => {
  const pubClient = createClient({ url: process.env.REDIS_URL });
  const subClient = pubClient.duplicate();
  await pubClient.connect();
  await subClient.connect();
  io.adapter(createAdapter(pubClient, subClient));
})();

// --- Serve static front-end
app.use(express.static('public'));

// --- Socket.io basic logic
io.on('connection', (socket) => {
  console.log('Client connected', socket.id);

  socket.on('disconnect', (reason) => {
    console.log('Client disconnected:', reason);
  });
});

const port = process.env.PORT || 3000;
server.listen(port, () => console.log(`Server running on ${port}`));

