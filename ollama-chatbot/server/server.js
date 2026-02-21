import express from "express";
import cors from "cors";

const app = express();
const PORT = 3001;
const OLLAMA_BASE_URL = process.env.OLLAMA_HOST || "http://localhost:11434";

app.use(cors());
app.use(express.json());

// Health check
app.get("/api/health", async (_req, res) => {
  try {
    const response = await fetch(`${OLLAMA_BASE_URL}/api/tags`);
    if (response.ok) {
      res.json({ status: "ok", ollama: "connected" });
    } else {
      res.status(503).json({ status: "error", ollama: "unreachable" });
    }
  } catch {
    res.status(503).json({ status: "error", ollama: "unreachable" });
  }
});

// List available models
app.get("/api/models", async (_req, res) => {
  try {
    const response = await fetch(`${OLLAMA_BASE_URL}/api/tags`);
    const data = await response.json();
    res.json(data);
  } catch {
    res
      .status(503)
      .json({
        error: "Cannot connect to Ollama. Make sure Ollama is running.",
      });
  }
});

// Chat endpoint (streaming)
app.post("/api/chat", async (req, res) => {
  const { model, messages } = req.body;

  if (!model || !messages) {
    return res.status(400).json({ error: "model and messages are required" });
  }

  try {
    const response = await fetch(`${OLLAMA_BASE_URL}/api/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ model, messages, stream: true }),
    });

    if (!response.ok) {
      const errText = await response.text();
      return res.status(response.status).json({ error: errText });
    }

    // Stream the response
    res.setHeader("Content-Type", "text/event-stream");
    res.setHeader("Cache-Control", "no-cache");
    res.setHeader("Connection", "keep-alive");

    const reader = response.body.getReader();
    const decoder = new TextDecoder();

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      const chunk = decoder.decode(value, { stream: true });
      res.write(chunk);
    }

    res.end();
  } catch (err) {
    console.error("Chat error:", err);
    res
      .status(503)
      .json({
        error: "Cannot connect to Ollama. Make sure Ollama is running.",
      });
  }
});

app.listen(PORT, () => {
  console.log(
    `\n🦙 Ollama Chatbot Backend running on http://localhost:${PORT}`,
  );
  console.log(`📡 Connecting to Ollama at ${OLLAMA_BASE_URL}\n`);
});
