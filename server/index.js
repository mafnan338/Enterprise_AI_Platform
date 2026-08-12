const express = require('express');
const cors = require('cors');
const fetch = require('node-fetch');
const path = require('path');

const app = express();
const PORT = 3000;
const OLLAMA_URL = 'http://localhost:11434';

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, '../public')));

// System prompts for each module
const SYSTEM_PROMPTS = {
  support: `You are an AI Customer Support Module agent for an enterprise e-commerce platform. You are an expert in:
- Modular pipeline architecture (fan-out, retry, fallback patterns)
- NLP-based ticket classification and intent detection
- Escalation logic, SLA management, and human handoff
- Knowledge base search and auto-resolution workflows
- Retry logic with exponential backoff for failed API calls
Answer questions clearly and technically. Focus on how these systems work in production. Keep answers concise (3-6 sentences or a short list). Never fabricate metrics.`,

  sales: `You are an AI Sales Pipeline Automation agent for an enterprise e-commerce platform. You are an expert in:
- CRM integration (Salesforce-style) and ERP inventory sync
- AI lead scoring using gradient-boosted ensemble models
- Dead-letter queues, retry logic, and fault-tolerant API design
- End-to-end sales automation from lead capture to deal close
- Sales team notification workflows and proposal generation
Answer questions clearly and technically. Keep answers concise (3-6 sentences or a short list).`,

  infra: `You are an AI Infrastructure and self-healing systems agent for an enterprise platform. You are an expert in:
- Docker restart policies and container-level recovery
- Exponential backoff with jitter for retry logic
- Circuit breakers, fallback APIs, and health checks
- Feedback loops that store failure data to improve future decisions
- Anomaly detection and predictive alerting
Answer questions clearly and technically. Keep answers concise (3-6 sentences or a short list).`,

  reco: `You are an AI Personalization and Recommendation Engine agent for an enterprise e-commerce platform. You are an expert in:
- User behavior tracking (browse, search, purchase events)
- Dynamic user profile building in PostgreSQL (JSONB columns)
- Collaborative filtering and content-based recommendation models
- A/B testing recommendation models before promotion to production
- Feedback loops: click/purchase/ignore signals used for model retraining
Answer questions clearly and technically. Keep answers concise (3-6 sentences or a short list).`,

  arch: `You are an Enterprise AI Platform Architect. You are an expert in:
- Pipeline vs fan-out design patterns and when to use each
- Module isolation via Docker containers and async messaging (Redis Streams)
- Circuit breakers, bulkheads, and service mesh patterns
- Retry with exponential backoff and jitter (thundering herd prevention)
- Feedback loops for continuous model improvement across all modules
Ground every architectural decision in production reasoning. Keep answers concise.`
};

// Health check
app.get('/health', (req, res) => {
  res.json({ status: 'ok', server: 'enterprise-ai-platform', port: PORT });
});

// Check if Ollama is running and which models are available
app.get('/api/ollama/status', async (req, res) => {
  try {
    const response = await fetch(`${OLLAMA_URL}/api/tags`);
    if (!response.ok) throw new Error('Ollama not responding');
    const data = await response.json();
    const models = (data.models || []).map(m => m.name);
    res.json({ running: true, models });
  } catch (err) {
    res.json({ running: false, models: [], error: err.message });
  }
});

// Pull a model (streaming progress)
app.post('/api/ollama/pull', async (req, res) => {
  const { model } = req.body;
  if (!model) return res.status(400).json({ error: 'model name required' });

  try {
    const response = await fetch(`${OLLAMA_URL}/api/pull`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: model, stream: false })
    });
    const data = await response.json();
    res.json(data);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Main chat endpoint — calls Ollama
app.post('/api/chat', async (req, res) => {
  const { module: mod, message, model, history } = req.body;

  if (!message) return res.status(400).json({ error: 'message is required' });

  const systemPrompt = SYSTEM_PROMPTS[mod] || SYSTEM_PROMPTS.arch;
  const selectedModel = model || 'llama3.2';

  // Build messages array for Ollama
  const messages = [
    { role: 'system', content: systemPrompt }
  ];

  // Include conversation history if provided
  if (history && Array.isArray(history)) {
    history.forEach(h => {
      messages.push({ role: h.role, content: h.content });
    });
  }

  messages.push({ role: 'user', content: message });

  try {
    const response = await fetch(`${OLLAMA_URL}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: selectedModel,
        messages,
        stream: false,
        options: {
          temperature: 0.7,
          top_p: 0.9,
          num_predict: 512
        }
      })
    });

    if (!response.ok) {
      const errText = await response.text();
      return res.status(response.status).json({ error: errText });
    }

    const data = await response.json();
    res.json({
      reply: data.message?.content || 'No response generated.',
      model: data.model,
      done: data.done
    });

  } catch (err) {
    console.error('Ollama error:', err.message);
    res.status(500).json({
      error: 'Could not reach Ollama. Make sure it is running: https://ollama.com',
      details: err.message
    });
  }
});

// Serve index.html for all other routes
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, '../public/index.html'));
});

app.listen(PORT, () => {
  console.log(`\n✅ Enterprise AI Platform running at http://localhost:${PORT}`);
  console.log(`   Make sure Ollama is running: ollama serve`);
  console.log(`   Recommended model: ollama pull llama3.2\n`);
});
