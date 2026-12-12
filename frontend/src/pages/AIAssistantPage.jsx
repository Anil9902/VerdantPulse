import React, { useEffect, useState, useRef, useCallback } from 'react';
import { Link } from 'react-router-dom';
import {
  Bot,
  Send,
  Trash2,
  Sparkles,
  AlertTriangle,
  Sprout,
  ShieldAlert,
} from 'lucide-react';
import api from '../api/client';
import { useToast } from '../context/ToastContext';
import ConfirmModal from '../components/ConfirmModal';

const STARTER_PROMPTS = [
  'How do I care for a Money Plant with yellowing lower leaves?',
  'Give me a step-by-step watering and soil drainage guide for Monstera.',
  'How can I prevent fungal root rot in indoor potted plants?',
  'What organic fertilizers improve flowering and leafy growth?',
];

export default function AIAssistantPage() {
  const { showToast } = useToast();
  const bottomRef = useRef(null);

  const [status, setStatus] = useState({ configured: true, provider: '', model: '', message: '' });
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [clearConfirm, setClearConfirm] = useState(false);
  const [aiErrorBanner, setAiErrorBanner] = useState('');

  const loadChat = useCallback(async () => {
    try {
      const [statusRes, histRes] = await Promise.all([
        api.get('/ai-chat/status'),
        api.get('/ai-chat/history'),
      ]);
      setStatus(statusRes.data);
      setMessages(histRes.data.messages || []);
    } catch {
      showToast('Failed to load PlantCare AI Assistant.', 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadChat();
  }, [loadChat]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, sending]);

  const sendQuestion = async (text) => {
    const clean = (text ?? input).trim();
    if (!clean || sending) return;

    setInput('');
    const optimisticUser = {
      id: `temp-${Date.now()}`,
      role: 'user',
      message: clean,
      createdAt: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, optimisticUser]);
    setSending(true);

    try {
      setAiErrorBanner('');
      const { data } = await api.post('/ai-chat/message', { message: clean });
      setMessages((prev) => [
        ...prev.filter((m) => m.id !== optimisticUser.id),
        data.userMessage,
        data.assistantMessage,
      ]);
    } catch (err) {
      setMessages((prev) => prev.filter((m) => m.id !== optimisticUser.id));
      setInput(clean);
      const errMsg = err.response?.data?.error || 'Could not reach AI assistant.';
      setAiErrorBanner(errMsg);
      showToast(errMsg, 'error');
    } finally {
      setSending(false);
    }
  };

  const handleClearChat = async () => {
    try {
      await api.delete('/ai-chat/history');
      setMessages([]);
      setClearConfirm(false);
      showToast('Chat history cleared.', 'success');
    } catch {
      showToast('Failed to clear chat history.', 'error');
    }
  };

  return (
    <div className="animate-in" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {/* Header & Strict Domain Notice */}
      <div
        className="card"
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: 12,
          padding: '16px 20px',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <div
            style={{
              width: 42,
              height: 42,
              borderRadius: 12,
              background: 'linear-gradient(135deg, #1b4332 0%, #2d6a4f 100%)',
              color: '#fff',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Bot size={22} />
          </div>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <h2 style={{ fontSize: '1.15rem' }}>PlantCare AI Assistant</h2>
              <span className="badge badge-success">Plants & Agriculture Only</span>
            </div>
            <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
              Practical guidance on plant care, watering, soil, fertilizers, pests, organic farming & crops
            </p>
          </div>
        </div>

        <button
          className="btn btn-outline btn-sm"
          onClick={() => setClearConfirm(true)}
          disabled={messages.length === 0}
        >
          <Trash2 size={14} /> Clear Chat
        </button>
      </div>

      {/* Missing/Invalid API Key Configuration Banner */}
      {(!status.configured || aiErrorBanner) && (
        <div
          className="card"
          style={{
            background: aiErrorBanner ? 'var(--danger-bg)' : 'var(--warning-bg)',
            border: `1px solid ${aiErrorBanner ? 'var(--danger-border)' : 'var(--warning-border)'}`,
            display: 'flex',
            gap: 12,
            alignItems: 'flex-start',
          }}
        >
          <AlertTriangle size={20} color={aiErrorBanner ? '#c53030' : '#b45309'} style={{ flexShrink: 0, marginTop: 2 }} />
          <div style={{ flex: 1 }}>
            <h3 style={{ fontSize: '0.98rem', color: aiErrorBanner ? '#9b2c2c' : '#92400e', marginBottom: 4 }}>
              {aiErrorBanner ? 'Gemini AI Request Failed' : 'Google Gemini API Key Required for Live Assistant Responses'}
            </h3>
            <p style={{ fontSize: '0.84rem', color: aiErrorBanner ? '#742a2a' : '#78350f', lineHeight: 1.5, marginBottom: 10 }}>
              {aiErrorBanner || `${status.message} Off-topic non-plant questions are still intercepted by the domain guard, while plant & agriculture questions require GEMINI_API_KEY in backend/.env (no fake AI responses are generated).`}
            </p>
            <Link to="/settings" className="btn btn-primary btn-sm">
              Connect Valid Gemini Key in Settings
            </Link>
          </div>
        </div>
      )}

      {/* Chat Window */}
      <div
        className="card"
        style={{
          padding: 0,
          display: 'flex',
          flexDirection: 'column',
          height: 'calc(100vh - 295px)',
          minHeight: 460,
          overflow: 'hidden',
        }}
      >
        <div
          style={{
            flex: 1,
            overflowY: 'auto',
            padding: 22,
            display: 'flex',
            flexDirection: 'column',
            gap: 14,
            background: 'linear-gradient(180deg, #fbf9f4 0%, #ffffff 100%)',
          }}
        >
          {loading ? (
            <div style={{ textAlign: 'center', color: 'var(--text-muted)', padding: 40 }}>
              Loading conversation history...
            </div>
          ) : messages.length === 0 ? (
            <div style={{ maxWidth: 640, margin: '24px auto', textAlign: 'center' }}>
              <div
                style={{
                  width: 54,
                  height: 54,
                  borderRadius: 16,
                  background: 'var(--bg-sage)',
                  color: 'var(--forest-800)',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  marginBottom: 12,
                }}
              >
                <Sprout size={26} />
              </div>
              <h3 style={{ fontSize: '1.15rem', marginBottom: 6 }}>
                Ask anything about plant care or agriculture
              </h3>
              <p style={{ fontSize: '0.86rem', color: 'var(--text-secondary)', marginBottom: 18 }}>
                Your conversation is saved automatically in SQLite so you can ask follow-up questions anytime.
              </p>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 10 }}>
                {STARTER_PROMPTS.map((q) => (
                  <button
                    key={q}
                    type="button"
                    onClick={() => sendQuestion(q)}
                    style={{
                      textAlign: 'left',
                      padding: '12px 14px',
                      borderRadius: 12,
                      border: '1px solid var(--border-subtle)',
                      background: '#fff',
                      cursor: 'pointer',
                      fontSize: '0.83rem',
                      color: 'var(--forest-800)',
                      fontWeight: 500,
                      display: 'flex',
                      gap: 8,
                      alignItems: 'flex-start',
                    }}
                  >
                    <Sparkles size={15} style={{ flexShrink: 0, marginTop: 2 }} />
                    <span>{q}</span>
                  </button>
                ))}
              </div>
            </div>
          ) : (
            messages.map((m) => {
              const isUser = m.role === 'user';
              return (
                <div
                  key={m.id}
                  style={{
                    display: 'flex',
                    justifyContent: isUser ? 'flex-end' : 'flex-start',
                  }}
                >
                  <div
                    style={{
                      maxWidth: '78%',
                      padding: '12px 16px',
                      borderRadius: isUser ? '16px 16px 4px 16px' : '16px 16px 16px 4px',
                      background: isUser
                        ? 'var(--forest-800)'
                        : m.isDomainRejected
                        ? 'var(--warning-bg)'
                        : '#ffffff',
                      color: isUser ? '#ffffff' : 'var(--text-primary)',
                      border: isUser ? 'none' : '1px solid var(--border-subtle)',
                      boxShadow: 'var(--shadow-sm)',
                      fontSize: '0.9rem',
                      lineHeight: 1.6,
                      whiteSpace: 'pre-wrap',
                    }}
                  >
                    {!isUser && m.isDomainRejected && (
                      <div
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: 6,
                          fontSize: '0.74rem',
                          fontWeight: 700,
                          color: 'var(--warning-text)',
                          marginBottom: 4,
                        }}
                      >
                        <ShieldAlert size={13} /> Topic Restricted to Plant & Agriculture Care
                      </div>
                    )}
                    {m.message}
                  </div>
                </div>
              );
            })
          )}

          {sending && (
            <div style={{ display: 'flex', justifyContent: 'flex-start' }}>
              <div
                style={{
                  padding: '12px 16px',
                  borderRadius: '16px 16px 16px 4px',
                  background: 'var(--bg-sage)',
                  color: 'var(--forest-800)',
                  fontSize: '0.86rem',
                  fontWeight: 600,
                  display: 'flex',
                  alignItems: 'center',
                  gap: 8,
                }}
              >
                <Sparkles size={15} /> PlantCare AI is analyzing your question...
              </div>
            </div>
          )}
          <div ref={bottomRef} />
        </div>

        {/* Input Form */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            sendQuestion();
          }}
          style={{
            padding: 14,
            borderTop: '1px solid var(--border-subtle)',
            background: '#ffffff',
            display: 'flex',
            gap: 10,
          }}
        >
          <input
            className="form-input"
            placeholder="Ask about watering schedules, soil pH, fertilizers, pests, or crop care..."
            value={input}
            onChange={(e) => setInput(e.target.value)}
            disabled={sending}
          />
          <button type="submit" className="btn btn-primary" disabled={sending || !input.trim()}>
            <Send size={16} />
            <span>Send</span>
          </button>
        </form>
      </div>

      <ConfirmModal
        open={clearConfirm}
        title="Clear Chat History"
        message="Are you sure you want to delete your saved PlantCare AI conversation history?"
        confirmLabel="Clear History"
        danger
        onConfirm={handleClearChat}
        onCancel={() => setClearConfirm(false)}
      />
    </div>
  );
}
