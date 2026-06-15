const socket = io();

const loginScreen = document.getElementById('login-screen');
const chatScreen = document.getElementById('chat-screen');
const usernameInput = document.getElementById('username-input');
const joinBtn = document.getElementById('join-btn');
const loginError = document.getElementById('login-error');
const messagesEl = document.getElementById('messages');
const messageForm = document.getElementById('message-form');
const messageInput = document.getElementById('message-input');
const onlineUsersEl = document.getElementById('online-users');
const typingIndicator = document.getElementById('typing-indicator');
const typingText = document.getElementById('typing-text');

let currentUser = null;
let typingTimeout = null;
const typingUsers = new Set();

joinBtn.addEventListener('click', joinRoom);
usernameInput.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') joinRoom();
});

function joinRoom() {
  const name = usernameInput.value.trim();
  if (!name) {
    showError('Введите имя');
    return;
  }
  hideError();
  joinBtn.disabled = true;
  joinBtn.textContent = 'Подключение...';
  socket.emit('join', name);
}

socket.on('error', (msg) => {
  showError(msg);
  joinBtn.disabled = false;
  joinBtn.textContent = 'Войти в комнату';
});

socket.on('joined', ({ username, users }) => {
  currentUser = username;
  loginScreen.classList.add('hidden');
  chatScreen.classList.remove('hidden');
  renderUsers(users);
  messageInput.focus();
});

socket.on('history', (msgs) => {
  messagesEl.innerHTML = '';
  msgs.forEach(renderMessage);
  scrollToBottom();
});

socket.on('message', (msg) => {
  renderMessage(msg);
  scrollToBottom();
});

socket.on('users', (users) => {
  renderUsers(users);
});

socket.on('typing', ({ username, isTyping }) => {
  if (username === currentUser) return;
  if (isTyping) {
    typingUsers.add(username);
  } else {
    typingUsers.delete(username);
  }
  updateTypingIndicator();
});

messageForm.addEventListener('submit', (e) => {
  e.preventDefault();
  const text = messageInput.value.trim();
  if (!text) return;
  socket.emit('message', text);
  messageInput.value = '';
  socket.emit('typing', false);
});

messageInput.addEventListener('input', () => {
  socket.emit('typing', true);
  clearTimeout(typingTimeout);
  typingTimeout = setTimeout(() => socket.emit('typing', false), 1500);
});

function renderMessage(msg) {
  const div = document.createElement('div');

  if (msg.type === 'system') {
    div.className = 'message system';
    div.innerHTML = `<p class="system-text">— ${escapeHtml(msg.text)} —</p>`;
  } else {
    const isOwn = msg.username === currentUser;
    div.className = `message ${isOwn ? 'own' : 'other'}`;
    div.innerHTML = `
      ${!isOwn ? `<div class="msg-author">${escapeHtml(msg.username)}</div>` : ''}
      <div class="msg-bubble">
        <div class="msg-text">${escapeHtml(msg.text)}</div>
        <div class="msg-time">${formatTime(msg.time)}</div>
      </div>
    `;
  }

  messagesEl.appendChild(div);
}

function renderUsers(users) {
  onlineUsersEl.innerHTML = users
    .map(
      (name) => `
      <div class="user-badge">
        <span class="dot"></span>
        ${escapeHtml(name)}${name === currentUser ? ' (вы)' : ''}
      </div>
    `
    )
    .join('');
}

function updateTypingIndicator() {
  if (typingUsers.size === 0) {
    typingIndicator.classList.add('hidden');
    return;
  }
  const names = [...typingUsers];
  let text;
  if (names.length === 1) {
    text = `${names[0]} печатает`;
  } else {
    text = `${names.join(' и ')} печатают`;
  }
  typingText.textContent = text;
  typingIndicator.classList.remove('hidden');
}

function scrollToBottom() {
  messagesEl.scrollTop = messagesEl.scrollHeight;
}

function formatTime(iso) {
  const d = new Date(iso);
  return d.toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' });
}

function escapeHtml(str) {
  const el = document.createElement('span');
  el.textContent = str;
  return el.innerHTML;
}

function showError(msg) {
  loginError.textContent = msg;
  loginError.classList.remove('hidden');
}

function hideError() {
  loginError.classList.add('hidden');
}
