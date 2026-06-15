const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const path = require('path');

const app = express();
const server = http.createServer(app);
const io = new Server(server);

const MAX_USERS = 2;
const messages = [];
const users = new Map();

app.use(express.static(path.join(__dirname, 'public')));

io.on('connection', (socket) => {
  socket.on('join', (username) => {
    const name = (username || 'Аноним').trim().slice(0, 20) || 'Аноним';

    if (users.size >= MAX_USERS) {
      socket.emit('error', 'Комната полна. Максимум 2 пользователя.');
      return;
    }

    if ([...users.values()].some((u) => u.name.toLowerCase() === name.toLowerCase())) {
      socket.emit('error', 'Это имя уже занято.');
      return;
    }

    users.set(socket.id, { name, joinedAt: Date.now() });
    socket.data.username = name;

    socket.emit('history', messages);
    socket.emit('joined', {
      username: name,
      users: getUserList(),
    });

    const systemMsg = {
      id: Date.now(),
      type: 'system',
      text: `${name} вошёл в комнату`,
      time: new Date().toISOString(),
    };
    messages.push(systemMsg);
    socket.broadcast.emit('message', systemMsg);
    io.emit('users', getUserList());
  });

  socket.on('message', (text) => {
    const user = users.get(socket.id);
    if (!user) return;

    const trimmed = (text || '').trim();
    if (!trimmed) return;

    const msg = {
      id: Date.now() + Math.random(),
      type: 'chat',
      username: user.name,
      text: trimmed.slice(0, 500),
      time: new Date().toISOString(),
    };

    messages.push(msg);
    if (messages.length > 200) messages.shift();

    io.emit('message', msg);
  });

  socket.on('typing', (isTyping) => {
    const user = users.get(socket.id);
    if (!user) return;
    socket.broadcast.emit('typing', { username: user.name, isTyping: !!isTyping });
  });

  socket.on('disconnect', () => {
    const user = users.get(socket.id);
    if (!user) return;

    users.delete(socket.id);

    const systemMsg = {
      id: Date.now(),
      type: 'system',
      text: `${user.name} покинул комнату`,
      time: new Date().toISOString(),
    };
    messages.push(systemMsg);
    io.emit('message', systemMsg);
    io.emit('users', getUserList());
  });
});

function getUserList() {
  return [...users.values()].map((u) => u.name);
}

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
  console.log(`Shadow Chat: http://localhost:${PORT}`);
});
