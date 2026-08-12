/* ── Module Configuration ──────────────────────────────── */
const MODULES = {
  support: {
    label: 'Customer Support',
    title: 'AI Support Agent',
    badgeClass: 'badge-support',
    welcome: `Hello! I'm the <strong>Customer Support AI Agent</strong>. I'm built on a modular fan-out pipeline architecture — every incoming ticket goes through NLP classification, knowledge base search, and sentiment analysis running in parallel before a merge step decides resolution or escalation.<br><br>Ask me anything about how the support pipeline works, retry logic, escalation triggers, or how this module stays isolated from the rest of the platform.`,
    chips: [
      'How does ticket routing work?',
      'Explain the fan-out pipeline',
      'What triggers escalation?',
      'How does retry logic work here?'
    ]
  },
  sales: {
    label: 'Sales Pipeline',
    title: 'CRM & ERP Automation',
    badgeClass: 'badge-sales',
    welcome: `Hello! I'm the <strong>Sales Pipeline Automation Agent</strong>. I manage the full journey from lead capture to closed deal — integrating with CRM and ERP systems using fault-tolerant API design with retry logic, dead-letter queues, and automatic recovery.<br><br>Ask me about lead scoring models, CRM record creation, ERP inventory sync, what happens when APIs fail, or how the sales team is notified.`,
    chips: [
      'How does AI lead scoring work?',
      'Walk me through the CRM/ERP flow',
      'What happens if the ERP API fails?',
      'How is the sales team notified?'
    ]
  },
  infra: {
    label: 'Self-Healing Infra',
    title: 'Autonomous Recovery System',
    badgeClass: 'badge-infra',
    welcome: `Hello! I'm the <strong>Self-Healing Infrastructure Agent</strong>. My job is to detect failures before users notice them, automatically retry with exponential backoff and jitter, switch to fallback APIs, trigger Docker restart policies, and feed every failure event into a database that trains the anomaly detection model.<br><br>Ask me about Docker restart policies, circuit breakers, the feedback loop, or how thundering herd problems are prevented.`,
    chips: [
      'How do Docker restart policies work?',
      'Explain exponential backoff with jitter',
      'What is a circuit breaker?',
      'How does the failure feedback loop work?'
    ]
  },
  reco: {
    label: 'Recommendations',
    title: 'Personalization Engine',
    badgeClass: 'badge-reco',
    welcome: `Hello! I'm the <strong>Personalization & Recommendation Engine Agent</strong>. I track every browse, search, and purchase event to build dynamic user profiles stored in PostgreSQL, then blend collaborative filtering, content-based signals, trending data, and inventory weight to generate ranked recommendations — with A/B testing gating every model update.<br><br>Ask me how profiles are built, what signals drive recommendations, how feedback improves the model, or how A/B testing works here.`,
    chips: [
      'How is the user profile built?',
      'What signals drive recommendations?',
      'How does the feedback loop improve results?',
      'Explain A/B testing for recommendation models'
    ]
  },
  arch: {
    label: 'Architecture',
    title: 'Platform Architecture Overview',
    badgeClass: 'badge-arch',
    welcome: `Hello! I'm the <strong>Platform Architect Agent</strong>. This entire system is built around four core patterns: <strong>pipeline</strong> (sequential ordered processing), <strong>fan-out</strong> (parallel independent branches that merge), <strong>retry with exponential backoff + jitter</strong> (fault tolerance without thundering herd), and <strong>feedback loops</strong> (every outcome improves future decisions).<br><br>Each business module runs in its own Docker container with independent storage, health checks, and SLAs — failure in one cannot cascade to another.`,
    chips: [
      'Pipeline vs fan-out — when to use each?',
      'How are modules kept isolated?',
      'Explain retry with jitter in detail',
      'How do feedback loops work across modules?'
    ]
  }
};

/* ── State ─────────────────────────────────────────────── */
let currentModule = 'support';
let selectedModel = 'llama3.2';
let isTyping = false;
let ollamaRunning = false;
let conversationHistory = []; // per-module history
let moduleHistories = { support: [], sales: [], infra: [], reco: [], arch: [] };

/* ── DOM Helpers ───────────────────────────────────────── */
const $ = id => document.getElementById(id);
const msgs = () => $('messages');

function scrollBottom() {
  const m = msgs();
  m.scrollTop = m.scrollHeight;
}

function addBotMessage(html) {
  const el = document.createElement('div');
  el.className = 'msg bot';
  el.setAttribute('role', 'article');
  el.innerHTML = `
    <div class="avatar av-bot" aria-hidden="true"><i class="ti ti-cpu"></i></div>
    <div class="bubble">${html}</div>
  `;
  msgs().appendChild(el);
  scrollBottom();
  return el;
}

function addUserMessage(text) {
  const el = document.createElement('div');
  el.className = 'msg user';
  el.setAttribute('role', 'article');
  el.innerHTML = `
    <div class="avatar av-user" aria-hidden="true"><i class="ti ti-user"></i></div>
    <div class="bubble">${escapeHtml(text).replace(/\n/g, '<br>')}</div>
  `;
  msgs().appendChild(el);
  scrollBottom();
}

function showTyping() {
  removeTyping();
  const el = document.createElement('div');
  el.className = 'msg bot';
  el.id = 'typing-indicator';
  el.innerHTML = `
    <div class="avatar av-bot" aria-hidden="true"><i class="ti ti-cpu"></i></div>
    <div class="bubble">
      <div class="typing-indicator">
        <div class="typing-dot"></div>
        <div class="typing-dot"></div>
        <div class="typing-dot"></div>
      </div>
    </div>
  `;
  msgs().appendChild(el);
  scrollBottom();
}

function removeTyping() {
  const el = $('typing-indicator');
  if (el) el.remove();
}

function setChips(chips) {
  const area = $('chips-area');
  area.innerHTML = '';
  chips.forEach(text => {
    const btn = document.createElement('button');
    btn.className = 'chip';
    btn.textContent = text;
    btn.onclick = () => { area.innerHTML = ''; handleUserInput(text); };
    area.appendChild(btn);
  });
}

function escapeHtml(str) {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/* Convert markdown-ish text from Ollama to safe HTML */
function formatResponse(text) {
  // Escape HTML first
  let out = text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');

  // Code blocks
  out = out.replace(/```[\w]*\n?([\s\S]*?)```/g, (_, code) =>
    `<pre><code>${code.trim()}</code></pre>`
  );

  // Inline code
  out = out.replace(/`([^`\n]+)`/g, '<code>$1</code>');

  // Bold
  out = out.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');

  // Italic
  out = out.replace(/\*(.+?)\*/g, '<em>$1</em>');

  // Headings
  out = out.replace(/^### (.+)$/gm, '<strong>$1</strong>');
  out = out.replace(/^## (.+)$/gm, '<strong>$1</strong>');
  out = out.replace(/^# (.+)$/gm, '<strong>$1</strong>');

  // Bullet lists
  out = out.replace(/^[\-\*] (.+)$/gm, '<li>$1</li>');
  out = out.replace(/(<li>.*<\/li>)/gs, '<ul>$1</ul>');

  // Numbered lists
  out = out.replace(/^\d+\. (.+)$/gm, '<li>$1</li>');

  // Line breaks
  out = out.replace(/\n\n/g, '</p><p>');
  out = out.replace(/\n/g, '<br>');

  // Wrap in paragraph if not already structured
  if (!out.startsWith('<')) out = `<p>${out}</p>`;

  return out;
}

/* ── Ollama Status ─────────────────────────────────────── */
async function checkOllama() {
  const statusEl = $('ollama-status');
  statusEl.className = 'ollama-status';
  statusEl.innerHTML = '<i class="ti ti-circle-dot"></i> Checking...';

  try {
    const res = await fetch('/api/ollama/status');
    const data = await res.json();

    if (data.running) {
      ollamaRunning = true;
      $('warning-banner').style.display = 'none';
      $('health-fill').style.width = '94%';
      $('health-pct').textContent = '94% — all systems operational';

      statusEl.className = 'ollama-status ok';
      const modelList = data.models.length
        ? data.models.join(', ')
        : 'No models pulled yet';
      statusEl.innerHTML = `<i class="ti ti-check"></i> Running · ${data.models.length} model(s)`;

      // Update model dropdown with available models
      if (data.models.length > 0) {
        const select = $('model-select');
        select.innerHTML = '';
        data.models.forEach(m => {
          const opt = document.createElement('option');
          opt.value = m;
          opt.textContent = m;
          if (m.startsWith('llama3')) opt.selected = true;
          select.appendChild(opt);
        });
        selectedModel = select.value;
      }
    } else {
      throw new Error('not running');
    }
  } catch (err) {
    ollamaRunning = false;
    $('health-fill').style.width = '20%';
    $('health-fill').style.background = 'var(--red)';
    $('health-pct').textContent = 'Ollama offline';

    statusEl.className = 'ollama-status error';
    statusEl.innerHTML = '<i class="ti ti-x"></i> Ollama not found';

    $('warning-banner').style.display = 'flex';
  }
}

function onModelChange() {
  selectedModel = $('model-select').value;
}

/* ── API Call ──────────────────────────────────────────── */
async function callOllama(userText) {
  const history = moduleHistories[currentModule];

  const res = await fetch('/api/chat', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      module: currentModule,
      message: userText,
      model: selectedModel,
      history: history.slice(-10) // last 10 turns for context
    })
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: 'Unknown error' }));
    throw new Error(err.error || `HTTP ${res.status}`);
  }

  const data = await res.json();
  return data.reply || 'No response received.';
}

/* ── Main Input Handler ────────────────────────────────── */
async function handleUserInput(text) {
  if (!text.trim() || isTyping) return;

  $('chips-area').innerHTML = '';
  addUserMessage(text);
  isTyping = true;
  $('send-btn').disabled = true;
  showTyping();

  // Save to history
  moduleHistories[currentModule].push({ role: 'user', content: text });

  try {
    if (!ollamaRunning) {
      throw new Error('Ollama is not running. Please start it with: ollama serve');
    }

    const reply = await callOllama(text);
    removeTyping();

    const formatted = formatResponse(reply);
    addBotMessage(formatted);

    // Save assistant reply to history
    moduleHistories[currentModule].push({ role: 'assistant', content: reply });

  } catch (err) {
    removeTyping();
    addBotMessage(`
      <strong>Error:</strong> ${escapeHtml(err.message)}<br><br>
      <strong>To fix this:</strong><br>
      1. Download Ollama from <code>https://ollama.com</code><br>
      2. Run <code>ollama serve</code> in a terminal<br>
      3. Run <code>ollama pull llama3.2</code> to download a model<br>
      4. Click <strong>Retry</strong> in the banner above
    `);
  }

  // Show suggested follow-ups
  const mod = MODULES[currentModule];
  const followups = mod.chips.filter(c =>
    c.toLowerCase() !== text.toLowerCase()
  ).slice(0, 3);
  setChips(followups);

  isTyping = false;
  $('send-btn').disabled = false;
}

async function sendMessage() {
  const input = $('user-input');
  const text = input.value.trim();
  if (!text || isTyping) return;
  input.value = '';
  input.style.height = 'auto';
  await handleUserInput(text);
}

/* ── Module Switch ─────────────────────────────────────── */
function switchModule(mod) {
  if (mod === currentModule) return;
  currentModule = mod;

  // Update nav
  document.querySelectorAll('.nav-item').forEach(el => {
    el.classList.toggle('active', el.dataset.module === mod);
  });

  // Update header
  const m = MODULES[mod];
  const badge = $('module-badge');
  badge.className = `module-badge ${m.badgeClass}`;
  badge.textContent = m.label;
  $('module-title').textContent = m.title;

  // Clear messages
  msgs().innerHTML = '';
  $('chips-area').innerHTML = '';

  // Show welcome
  addBotMessage(m.welcome);
  setChips(m.chips);
}

/* ── Clear Chat ────────────────────────────────────────── */
function clearChat() {
  moduleHistories[currentModule] = [];
  msgs().innerHTML = '';
  $('chips-area').innerHTML = '';
  const m = MODULES[currentModule];
  addBotMessage(m.welcome);
  setChips(m.chips);
}

/* ── Input auto-resize + keyboard ─────────────────────── */
$('user-input').addEventListener('input', function () {
  this.style.height = 'auto';
  this.style.height = Math.min(this.scrollHeight, 120) + 'px';
});

$('user-input').addEventListener('keydown', function (e) {
  if (e.key === 'Enter' && !e.shiftKey) {
    e.preventDefault();
    sendMessage();
  }
});

/* ── Init ──────────────────────────────────────────────── */
(function init() {
  switchModule('support');
  checkOllama();
  // Re-check Ollama every 30 seconds
  setInterval(checkOllama, 30000);
})();
