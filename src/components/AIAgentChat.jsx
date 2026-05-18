import React, { useState, useRef, useEffect } from 'react';
import api from '../utils/api.jsx';
import './AIAgentChat.css';

const QUICK_QUESTIONS = [
  'How can I improve my completion rate?',
  'Give me a weekly productivity plan',
  'How to deal with overdue tasks?',
  'Tips to stop procrastinating',
  'How to manage workload better?',
  'What should I focus on this week?',
];

export default function AIAgentChat({ perfData, onClose }) {
  const p = perfData || {};

  const initGreeting = `👋 Hi **${p.user?.name || 'there'}**! I'm your AI Performance Coach.

📊 **Your current stats:**
- Score: **${p.performance_score ?? '—'}/10**
- Completed: **${p.tasks_completed ?? 0}** tasks
- Overdue: **${p.overdue_tasks ?? 0}** tasks
- Completion Rate: **${p.completion_rate ?? 0}%**

Ask me anything — productivity, task management, career advice, or anything else! 🚀`;

  const [messages, setMessages]   = useState([{ role: 'assistant', content: initGreeting }]);
  const [input, setInput]         = useState('');
  const [loading, setLoading]     = useState(false);
  const [errorMsg, setErrorMsg]   = useState('');
  const bottomRef                 = useRef(null);
  const inputRef                  = useRef(null);

  useEffect(() => { bottomRef.current?.scrollIntoView({ behavior: 'smooth' }); }, [messages]);
  useEffect(() => { inputRef.current?.focus(); }, []);

  // System prompt — lets Claude answer freely like ChatGPT, with perf context
  const buildSystemPrompt = () => `You are a helpful AI assistant and performance coach embedded in ProjectFlow, a project management tool. You can answer ANY question the user asks — not just about performance.

The user's name is: ${p.user?.name || 'User'} (${p.user?.role || 'Employee'})

Their current performance data (use this when relevant):
- Performance Score: ${p.performance_score ?? 'N/A'}/10
- Tasks Assigned: ${p.tasks_assigned ?? 0}
- Tasks Completed: ${p.tasks_completed ?? 0}
- Tasks In Progress: ${p.tasks_in_progress ?? 0}
- Overdue Tasks: ${p.overdue_tasks ?? 0}
- Completion Rate: ${p.completion_rate ?? 0}%

Rules:
- Be conversational, friendly and direct — like ChatGPT or Claude
- Answer ANY question the user asks, not just performance topics
- When relevant, reference their actual performance numbers
- Use markdown formatting (bold, bullets) for clarity
- Keep answers focused and practical
- Never refuse to answer or say "I can only help with performance"`;

  const sendMessage = async (text) => {
    const userText = (text || input).trim();
    if (!userText || loading) return;

    setErrorMsg('');
    const userMsg  = { role: 'user', content: userText };
    const newMsgs  = [...messages, userMsg];
    setMessages(newMsgs);
    setInput('');
    setLoading(true);

    try {
      // Build conversation history (skip the greeting, include everything else)
      const apiMessages = newMsgs
        .slice(1)                                        // skip greeting
        .map(m => ({ role: m.role, content: m.content }))
        .filter(m => m.content?.trim());

      const { data } = await api.post('/ai/chat', {
        messages:     apiMessages,
        systemPrompt: buildSystemPrompt(),
      });

      if (!data.success) {
        throw new Error(data.message || 'AI returned an error');
      }

      setMessages(prev => [...prev, {
        role:     'assistant',
        content:  data.reply,
        source:   data.source,
      }]);

    } catch (err) {
      const msg = err.response?.data?.message || err.message || 'Network error';
      setErrorMsg(msg);
      setMessages(prev => [...prev, {
        role:    'assistant',
        content: `⚠️ Error: ${msg}\n\nPlease check that your backend is running and the API key is set correctly in \`backend/.env\`.`,
        isError: true,
      }]);
    } finally {
      setLoading(false);
    }
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendMessage(); }
  };

  const renderMsg = (text) =>
    text
      .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
      .replace(/\*(.*?)\*/g,     '<em>$1</em>')
      .replace(/`(.*?)`/g,       '<code style="background:rgba(0,0,0,0.2);padding:1px 5px;border-radius:4px;font-family:monospace;font-size:12px">$1</code>')
      .replace(/\n/g,            '<br/>');

  const initials = p.user?.name?.split(' ').map(n => n[0]).join('').slice(0, 2) || 'U';

  return (
    <div className="ai-chat-overlay" onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="ai-chat-panel">

        {/* Header */}
        <div className="ai-chat-header">
          <div className="ai-chat-header-left">
            <div className="ai-avatar-ring">
              <div className="ai-avatar">🤖</div>
              <div className="ai-online-dot"></div>
            </div>
            <div>
              <div className="ai-chat-title">AI Performance Coach</div>
              <div className="ai-chat-subtitle">Powered by Claude · Ask me anything</div>
            </div>
          </div>
          <div className="ai-chat-header-actions">
            <button className="ai-clear-btn"
              onClick={() => { setMessages([{ role:'assistant', content: initGreeting }]); setErrorMsg(''); }}
              title="Clear chat">🗑</button>
            <button className="ai-close-btn" onClick={onClose}>✕</button>
          </div>
        </div>

        {/* Score pill */}
        <div className="ai-score-pill">
          <span>Score:</span>
          <span className={`ai-score-val ${(p.performance_score||0)>=8?'hi':(p.performance_score||0)>=6?'mid':'lo'}`}>
            {p.performance_score ?? '—'}/10
          </span>
          <span className="ai-score-sep">·</span>
          <span>{p.completion_rate ?? 0}% done</span>
          {(p.overdue_tasks || 0) > 0 && (
            <>
              <span className="ai-score-sep">·</span>
              <span style={{color:'var(--danger)',fontWeight:600}}>{p.overdue_tasks} overdue</span>
            </>
          )}
        </div>

        {/* Messages */}
        <div className="ai-chat-messages">
          {messages.map((msg, i) => (
            <div key={i} className={`ai-msg-row ${msg.role === 'user' ? 'user' : 'assistant'}`}>
              {msg.role === 'assistant' && (
                <div className="ai-msg-avatar">🤖</div>
              )}
              <div className={`ai-msg-bubble ${msg.role==='user'?'user-bubble':'ai-bubble'} ${msg.isError?'error-bubble':''}`}>
                <div className="ai-msg-text"
                  dangerouslySetInnerHTML={{ __html: renderMsg(msg.content) }} />
              </div>
              {msg.role === 'user' && (
                <div className="ai-msg-avatar user-av">{initials}</div>
              )}
            </div>
          ))}

          {/* Typing indicator */}
          {loading && (
            <div className="ai-msg-row assistant">
              <div className="ai-msg-avatar">🤖</div>
              <div className="ai-bubble ai-typing">
                <div className="typing-dot"></div>
                <div className="typing-dot"></div>
                <div className="typing-dot"></div>
              </div>
            </div>
          )}

          <div ref={bottomRef} />
        </div>

        {/* Quick questions — only when chat just started */}
        {messages.length <= 1 && !loading && (
          <div className="ai-quick-questions">
            <div className="ai-quick-label">Quick questions:</div>
            <div className="ai-quick-list">
              {QUICK_QUESTIONS.map((q, i) => (
                <button key={i} className="ai-quick-btn" onClick={() => sendMessage(q)}>{q}</button>
              ))}
            </div>
          </div>
        )}

        {/* Input */}
        <div className="ai-chat-input-area">
          <div className="ai-input-wrapper">
            <textarea
              ref={inputRef}
              className="ai-input"
              value={input}
              onChange={e => { setInput(e.target.value); setErrorMsg(''); }}
              onKeyDown={handleKeyDown}
              placeholder="Ask me anything..."
              rows={1}
              disabled={loading}
            />
            <button
              className="ai-send-btn"
              onClick={() => sendMessage()}
              disabled={loading || !input.trim()}
              title="Send (Enter)"
            >
              {loading
                ? <span className="spinner" style={{width:'16px',height:'16px'}}></span>
                : '➤'}
            </button>
          </div>
          <div className="ai-input-hint">Enter to send · Shift+Enter for new line</div>
        </div>
      </div>
    </div>
  );
}
