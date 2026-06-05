/**
 * LexAI Frontend - Script
 * Legal Chatbot Interface
 */

// ─── State ───────────────────────────────────────
const API_URL = "http://localhost:5000";

let sessions = JSON.parse(localStorage.getItem("lexai_sessions")) || {};
let currentSession = localStorage.getItem("lexai_currentSession");
let isLoading = false;

// ─── Init ─────────────────────────────────────────
document.addEventListener("DOMContentLoaded", () => {
  // Dark mode
  if (localStorage.getItem("darkMode") === "enabled") {
    document.body.classList.add("dark-mode");
    updateThemeButton(true);
  }

  // Session init
  if (!currentSession || !sessions[currentSession]) {
    currentSession = createNewSession();
  }

  renderChatList();
  loadChat(currentSession);
  checkBackendStatus();

  // Input events
  const input = document.getElementById("userInput");
  input.addEventListener("keydown", handleKeydown);
  input.addEventListener("input", autoResize);
});

// ─── Backend Status Check ─────────────────────────
async function checkBackendStatus() {
  const dot = document.getElementById("statusDot");
  const text = document.getElementById("statusText");

  try {
    const res = await fetch(`${API_URL}/health`, { 
      method: "GET",
      signal: AbortSignal.timeout(5000)
    });

    if (res.ok) {
      const data = await res.json();
      dot.className = "status-dot online";
      text.textContent = `Online · ${data.document_chunks?.toLocaleString() || "?"} chunks`;
    } else {
      throw new Error("Backend error");
    }
  } catch (e) {
    dot.className = "status-dot offline";
    text.textContent = "Backend Offline";
  }
}

// ─── Session Management ───────────────────────────
function createNewSession() {
  const id = "chat-" + Date.now();
  sessions[id] = {
    id,
    name: `Chat ${Object.keys(sessions).length + 1}`,
    messages: [],
    createdAt: new Date().toISOString()
  };
  saveSessions();
  return id;
}

function saveSessions() {
  localStorage.setItem("lexai_sessions", JSON.stringify(sessions));
  localStorage.setItem("lexai_currentSession", currentSession);
}

function startNewChat() {
  currentSession = createNewSession();
  saveSessions();
  renderChatList();
  loadChat(currentSession);
  updateTopbarTitle();
}

function switchSession(id) {
  currentSession = id;
  saveSessions();
  renderChatList();
  loadChat(id);
  updateTopbarTitle();

  // On mobile, close sidebar
  if (window.innerWidth <= 768) {
    document.getElementById("sidebar").classList.add("collapsed");
  }
}

function renameChat(id) {
  const newName = prompt("Enter a new name for this chat:", sessions[id]?.name || "");
  if (newName && newName.trim()) {
    sessions[id].name = newName.trim();
    saveSessions();
    renderChatList();
    updateTopbarTitle();
  }
}

function deleteChat(id) {
  if (!confirm(`Delete "${sessions[id]?.name}"?`)) return;

  delete sessions[id];
  saveSessions();

  const remaining = Object.keys(sessions);
  if (remaining.length === 0) {
    currentSession = createNewSession();
  } else if (currentSession === id) {
    currentSession = remaining[remaining.length - 1];
  }

  saveSessions();
  renderChatList();
  loadChat(currentSession);
  updateTopbarTitle();
}

// ─── Render Chat List ─────────────────────────────
function renderChatList() {
  const chatList = document.getElementById("chatList");
  chatList.innerHTML = "";

  const sessionIds = Object.keys(sessions).reverse();

  if (sessionIds.length === 0) {
    chatList.innerHTML = `<div style="color:var(--text-muted);font-size:12px;padding:8px;text-align:center;">
      No chats yet
    </div>`;
    return;
  }

  sessionIds.forEach((id) => {
    const session = sessions[id];
    const isActive = id === currentSession;

    const item = document.createElement("div");
    item.className = `chat-item${isActive ? " active" : ""}`;

    item.innerHTML = `
      <span class="chat-item-icon">💬</span>
      <span class="chat-item-name" title="${session.name}">${session.name}</span>
      <div class="chat-item-actions">
        <button onclick="event.stopPropagation(); renameChat('${id}')" title="Rename">✏️</button>
        <button onclick="event.stopPropagation(); deleteChat('${id}')" title="Delete">🗑️</button>
      </div>
    `;

    item.addEventListener("click", () => switchSession(id));
    chatList.appendChild(item);
  });
}

// ─── Load Chat ─────────────────────────────────────
function loadChat(sessionId) {
  const chatbox = document.getElementById("chatbox");
  chatbox.innerHTML = "";

  const session = sessions[sessionId];
  if (!session || session.messages.length === 0) {
    showWelcomeScreen();
    return;
  }

  session.messages.forEach((msg) => {
    renderMessage(msg.role, msg.text, msg.sources, false);
  });

  chatbox.scrollTop = chatbox.scrollHeight;
}

function showWelcomeScreen() {
  const chatbox = document.getElementById("chatbox");
  chatbox.innerHTML = `
    <div class="welcome-screen" id="welcomeScreen">
      <div class="welcome-icon">⚖️</div>
      <h2>Welcome to LexAI</h2>
      <p>Your Pakistani Legal Assistant</p>
      <p class="welcome-sub">
        Ask me about Pakistani laws, rights, and legal procedures.
      </p>
      <div class="suggestion-chips">
        <div class="chip-label">Try asking:</div>
        <button class="chip" onclick="useChip(this)">
          What are my rights as an employee?
        </button>
        <button class="chip" onclick="useChip(this)">
          What is the punishment for cybercrime in Pakistan?
        </button>
        <button class="chip" onclick="useChip(this)">
          How to file a family court case?
        </button>
        <button class="chip" onclick="useChip(this)">
          What does the Constitution say about fundamental rights?
        </button>
      </div>
    </div>
  `;
}

function updateTopbarTitle() {
  const el = document.getElementById("currentChatName");
  if (el && sessions[currentSession]) {
    el.textContent = sessions[currentSession].name;
  }
}

// ─── Send Message ──────────────────────────────────
async function sendMessage() {
  if (isLoading) return;

  const input = document.getElementById("userInput");
  const message = input.value.trim();
  if (!message) return;

  // Clear welcome screen
  const welcome = document.getElementById("welcomeScreen");
  if (welcome) welcome.remove();

  // Hide sources panel
  closeSources();

  // Render user message
  renderMessage("user", message, null, true);
  saveMessage("user", message, null);

  input.value = "";
  input.style.height = "auto";

  // Show typing indicator
  const typingEl = showTyping();
  isLoading = true;
  toggleSendButton(false);

  try {
    const res = await fetch(`${API_URL}/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ question: message })
    });

    if (!res.ok) {
      const errData = await res.json();
      throw new Error(errData.error || `HTTP ${res.status}`);
    }

    const data = await res.json();

    typingEl.remove();
    renderMessage("bot", data.answer, data.sources, true);
    saveMessage("bot", data.answer, data.sources);

    // Auto-rename chat after first message
    if (sessions[currentSession].messages.length === 2) {
      const autoName = message.length > 30 
        ? message.substring(0, 30) + "..." 
        : message;
      sessions[currentSession].name = autoName;
      saveSessions();
      renderChatList();
      updateTopbarTitle();
    }

  } catch (error) {
    typingEl.remove();

    const errMsg = error.message.includes("Failed to fetch")
      ? "⚠️ Cannot connect to LexAI backend. Make sure the server is running."
      : `⚠️ Error: ${error.message}`;

    renderMessage("bot", errMsg, null, true);
    saveMessage("bot", errMsg, null);
  } finally {
    isLoading = false;
    toggleSendButton(true);
    checkBackendStatus();
  }
}

// ─── Render Message ────────────────────────────────
function renderMessage(role, text, sources, animate) {
  const chatbox = document.getElementById("chatbox");

  const wrapper = document.createElement("div");
  wrapper.className = `message-wrapper ${role}`;

  const time = new Date().toLocaleTimeString([], { 
    hour: "2-digit", minute: "2-digit" 
  });

  const avatar = role === "user" ? "👤" : "⚖️";

  let sourcesBtn = "";
  if (sources && sources.length > 0) {
    const sourcesData = encodeURIComponent(JSON.stringify(sources));
    sourcesBtn = `
      <button class="btn-sources" 
              onclick='showSources(${JSON.stringify(sources)})'>
        📚 ${sources.length} source${sources.length > 1 ? "s" : ""}
      </button>
    `;
  }

  // Format the text (convert newlines, handle markdown-like formatting)
  const formattedText = formatText(text);

  wrapper.innerHTML = `
    <div class="message-avatar">${avatar}</div>
    <div class="message-content">
      <div class="message-bubble">${formattedText}</div>
      <div class="message-meta">
        <span>${time}</span>
        ${sourcesBtn}
      </div>
    </div>
  `;

  chatbox.appendChild(wrapper);
  chatbox.scrollTop = chatbox.scrollHeight;
}

function formatText(text) {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/\n/g, "<br>")
    .replace(/\*\*(.*?)\*\*/g, "<strong>$1</strong>")
    .replace(/\*(.*?)\*/g, "<em>$1</em>");
}

// ─── Typing Indicator ──────────────────────────────
function showTyping() {
  const chatbox = document.getElementById("chatbox");

  const wrapper = document.createElement("div");
  wrapper.className = "message-wrapper bot";
  wrapper.id = "typingIndicator";

  wrapper.innerHTML = `
    <div class="message-avatar">⚖️</div>
    <div class="message-content">
      <div class="message-bubble typing-indicator">
        <span class="typing-dot"></span>
        <span class="typing-dot"></span>
        <span class="typing-dot"></span>
      </div>
    </div>
  `;

  chatbox.appendChild(wrapper);
  chatbox.scrollTop = chatbox.scrollHeight;
  return wrapper;
}

// ─── Sources Panel ─────────────────────────────────
function showSources(sources) {
  const panel = document.getElementById("sourcesPanel");
  const list = document.getElementById("sourcesList");

  list.innerHTML = "";

  sources.forEach((src, i) => {
    const item = document.createElement("div");
    item.className = "source-item";
    item.innerHTML = `
      <div class="source-item-title">📄 ${src.file_name}</div>
      <div class="source-item-meta">Page: ${src.page_number}</div>
      <div class="source-item-text">"${src.text_snippet}"</div>
    `;
    list.appendChild(item);
  });

  panel.style.display = "block";
}

function closeSources() {
  const panel = document.getElementById("sourcesPanel");
  if (panel) panel.style.display = "none";
}

// ─── Save Message ──────────────────────────────────
function saveMessage(role, text, sources) {
  if (!sessions[currentSession]) return;
  if (!sessions[currentSession].messages) {
    sessions[currentSession].messages = [];
  }
  sessions[currentSession].messages.push({ role, text, sources });
  saveSessions();
}

// ─── UI Helpers ────────────────────────────────────
function toggleSendButton(enabled) {
  const btn = document.getElementById("sendBtn");
  if (btn) btn.disabled = !enabled;
}

function toggleSidebar() {
  document.getElementById("sidebar").classList.toggle("collapsed");
}

function toggleDarkMode() {
  const isDark = document.body.classList.toggle("dark-mode");
  localStorage.setItem("darkMode", isDark ? "enabled" : "disabled");
  updateThemeButton(isDark);
}

function updateThemeButton(isDark) {
  const icon = document.getElementById("themeIcon");
  const text = document.getElementById("themeText");
  if (icon) icon.className = isDark ? "fas fa-sun" : "fas fa-moon";
  if (text) text.textContent = isDark ? "Light Mode" : "Dark Mode";
}

function useChip(btn) {
  const input = document.getElementById("userInput");
  input.value = btn.textContent.trim();
  input.focus();
  autoResize.call(input);
}

function handleKeydown(event) {
  if (event.key === "Enter" && !event.shiftKey) {
    event.preventDefault();
    sendMessage();
  }
}

function autoResize() {
  this.style.height = "auto";
  this.style.height = Math.min(this.scrollHeight, 150) + "px";
}