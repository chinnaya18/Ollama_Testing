import { useState, useEffect, useRef, useCallback } from "react";
import ReactMarkdown from "react-markdown";
import { Send, Square, Plus, Menu, X, AlertCircle } from "lucide-react";
import ollamaLogo from "/ollama.svg";

const API_BASE = "http://localhost:3001/api";

const SUGGESTIONS = [
  "Explain quantum computing in simple terms",
  "Write a Python function to sort a list",
  "What are the benefits of using TypeScript?",
  "Give me a creative short story idea",
];

export default function ChatApp({ visible }) {
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [isStreaming, setIsStreaming] = useState(false);
  const [models, setModels] = useState([]);
  const [selectedModel, setSelectedModel] = useState("");
  const [ollamaStatus, setOllamaStatus] = useState("checking");
  const [error, setError] = useState("");
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const messagesEndRef = useRef(null);
  const textareaRef = useRef(null);
  const abortControllerRef = useRef(null);

  // Scroll to bottom
  const scrollToBottom = useCallback(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, []);

  useEffect(() => {
    scrollToBottom();
  }, [messages, scrollToBottom]);

  // Check Ollama status & load models
  useEffect(() => {
    const checkStatus = async () => {
      try {
        const healthRes = await fetch(`${API_BASE}/health`);
        const health = await healthRes.json();

        if (health.status === "ok") {
          setOllamaStatus("connected");
          const modelsRes = await fetch(`${API_BASE}/models`);
          const modelsData = await modelsRes.json();
          const modelList = modelsData.models || [];
          setModels(modelList);
          if (modelList.length > 0 && !selectedModel) {
            setSelectedModel(modelList[0].name);
          }
        } else {
          setOllamaStatus("disconnected");
        }
      } catch {
        setOllamaStatus("disconnected");
      }
    };

    checkStatus();
    const interval = setInterval(checkStatus, 10000);
    return () => clearInterval(interval);
  }, []);

  // Auto-resize textarea
  const handleInputChange = (e) => {
    setInput(e.target.value);
    const textarea = e.target;
    textarea.style.height = "auto";
    textarea.style.height = Math.min(textarea.scrollHeight, 150) + "px";
  };

  // Send message
  const sendMessage = async (text) => {
    const messageText = text || input.trim();
    if (!messageText || isStreaming || !selectedModel) return;

    setError("");
    const userMessage = { role: "user", content: messageText };
    const newMessages = [...messages, userMessage];
    setMessages(newMessages);
    setInput("");

    if (textareaRef.current) {
      textareaRef.current.style.height = "auto";
    }

    // Add empty assistant message for streaming
    setMessages([...newMessages, { role: "assistant", content: "" }]);
    setIsStreaming(true);

    try {
      abortControllerRef.current = new AbortController();

      const response = await fetch(`${API_BASE}/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          model: selectedModel,
          messages: newMessages.map((m) => ({
            role: m.role,
            content: m.content,
          })),
        }),
        signal: abortControllerRef.current.signal,
      });

      if (!response.ok) {
        const errData = await response.json().catch(() => ({}));
        throw new Error(errData.error || `Server error ${response.status}`);
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let fullContent = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        const chunk = decoder.decode(value, { stream: true });
        // Each chunk may contain multiple JSON objects separated by newlines
        const lines = chunk.split("\n").filter(Boolean);

        for (const line of lines) {
          try {
            const parsed = JSON.parse(line);
            if (parsed.message?.content) {
              fullContent += parsed.message.content;
              setMessages((prev) => {
                const updated = [...prev];
                updated[updated.length - 1] = {
                  role: "assistant",
                  content: fullContent,
                };
                return updated;
              });
            }
          } catch {
            // Skip malformed chunks
          }
        }
      }
    } catch (err) {
      if (err.name === "AbortError") {
        // User stopped generation
        setMessages((prev) => {
          const updated = [...prev];
          const last = updated[updated.length - 1];
          if (last && last.role === "assistant" && !last.content) {
            updated.pop();
          }
          return updated;
        });
      } else {
        setError(err.message || "Failed to get response from Ollama");
        setMessages((prev) => {
          const updated = [...prev];
          const last = updated[updated.length - 1];
          if (last && last.role === "assistant" && !last.content) {
            updated.pop();
          }
          return updated;
        });
      }
    } finally {
      setIsStreaming(false);
      abortControllerRef.current = null;
    }
  };

  const stopGeneration = () => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }
  };

  const handleKeyDown = (e) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  };

  const newChat = () => {
    setMessages([]);
    setError("");
    setSidebarOpen(false);
  };

  const handleSuggestion = (text) => {
    sendMessage(text);
  };

  const isLastMessageStreaming =
    isStreaming &&
    messages.length > 0 &&
    messages[messages.length - 1].role === "assistant";

  return (
    <div className={`app-container ${visible ? "visible" : ""}`}>
      {/* Mobile sidebar toggle */}
      <button
        className="sidebar-toggle"
        onClick={() => setSidebarOpen(!sidebarOpen)}
      >
        {sidebarOpen ? <X size={20} /> : <Menu size={20} />}
      </button>

      {/* Sidebar overlay for mobile */}
      <div
        className={`sidebar-overlay ${sidebarOpen ? "visible" : ""}`}
        onClick={() => setSidebarOpen(false)}
      />

      {/* Sidebar */}
      <aside className={`sidebar ${sidebarOpen ? "open" : ""}`}>
        <div className="sidebar-header">
          <img src={ollamaLogo} alt="Ollama" />
          <h2>Ollama Chat</h2>
        </div>

        <button className="new-chat-btn" onClick={newChat}>
          <Plus size={18} />
          New Chat
        </button>

        <div className="model-selector">
          <label>Model</label>
          <select
            value={selectedModel}
            onChange={(e) => setSelectedModel(e.target.value)}
            disabled={models.length === 0}
          >
            {models.length === 0 && (
              <option value="">No models available</option>
            )}
            {models.map((m) => (
              <option key={m.name} value={m.name}>
                {m.name}
              </option>
            ))}
          </select>
        </div>

        <div className="status-indicator">
          <div
            className={`status-dot ${
              ollamaStatus === "connected" ? "connected" : "disconnected"
            }`}
          />
          <span>
            {ollamaStatus === "connected"
              ? "Ollama Connected"
              : ollamaStatus === "checking"
                ? "Checking..."
                : "Ollama Disconnected"}
          </span>
        </div>
      </aside>

      {/* Chat Area */}
      <main className="chat-area">
        <div className="chat-header">
          <h3>Chat</h3>
          {selectedModel && (
            <span className="model-badge">{selectedModel}</span>
          )}
        </div>

        {/* Messages */}
        <div className="messages-container">
          {messages.length === 0 ? (
            <div className="welcome-screen">
              <img src={ollamaLogo} alt="Ollama" className="welcome-icon" />
              <h2>How can I help you today?</h2>
              <p>
                I'm powered by Ollama running locally on your machine. Choose a
                model from the sidebar and start chatting!
              </p>
              <div className="suggestions">
                {SUGGESTIONS.map((s, i) => (
                  <button
                    key={i}
                    className="suggestion-card"
                    onClick={() => handleSuggestion(s)}
                    disabled={!selectedModel || ollamaStatus !== "connected"}
                  >
                    {s}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            messages.map((msg, index) => (
              <div key={index} className={`message ${msg.role}`}>
                <div className="message-avatar">
                  {msg.role === "user" ? (
                    "U"
                  ) : (
                    <img src={ollamaLogo} alt="Ollama" />
                  )}
                </div>
                <div className="message-content">
                  {msg.role === "assistant" &&
                  msg.content === "" &&
                  isStreaming ? (
                    <div className="typing-indicator">
                      <span />
                      <span />
                      <span />
                    </div>
                  ) : msg.role === "assistant" ? (
                    <ReactMarkdown>{msg.content}</ReactMarkdown>
                  ) : (
                    msg.content
                  )}
                </div>
              </div>
            ))
          )}
          <div ref={messagesEndRef} />
        </div>

        {/* Error banner */}
        {error && (
          <div className="error-banner">
            <AlertCircle size={16} />
            {error}
          </div>
        )}

        {/* Input Area */}
        <div className="input-area">
          <div className="input-wrapper">
            <div className="input-field-container">
              <textarea
                ref={textareaRef}
                value={input}
                onChange={handleInputChange}
                onKeyDown={handleKeyDown}
                placeholder={
                  ollamaStatus !== "connected"
                    ? "Waiting for Ollama connection..."
                    : !selectedModel
                      ? "No model selected..."
                      : "Type your message... (Shift+Enter for new line)"
                }
                disabled={ollamaStatus !== "connected" || !selectedModel}
                rows={1}
              />
            </div>
            {isStreaming ? (
              <button
                className="send-btn stop-btn"
                onClick={stopGeneration}
                title="Stop generation"
              >
                <Square size={18} />
              </button>
            ) : (
              <button
                className="send-btn"
                onClick={() => sendMessage()}
                disabled={
                  !input.trim() ||
                  ollamaStatus !== "connected" ||
                  !selectedModel
                }
                title="Send message"
              >
                <Send size={18} />
              </button>
            )}
          </div>
          <p className="input-hint">
            Ollama runs locally — your data never leaves your machine
          </p>
        </div>
      </main>
    </div>
  );
}
