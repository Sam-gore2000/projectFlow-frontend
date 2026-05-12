import React, { useState, useRef, useEffect } from 'react';
import api from '../utils/api.jsx';
import './AIAgentChat.css';

const QUICK_QUESTIONS = [
  'How can I improve my completion rate?',
  'Why do I have overdue tasks?',
  'Give me a weekly productivity plan',
  'How to manage my workload better?',
  'What are the best productivity techniques?',
  'How to stop procrastinating on tasks?',
];

export default function AIAgentChat({ perfData, onClose }) {
  const p = perfData || {};

  const [messages, setMessages] = useState([{
    role: 'assistant',
    content: `👋 Hi ${p.user?.name || 'there'}! I'm your **AI Performance Coach**.

I can see your current stats:
- 📊 **Score:** ${p.performance_score ?? '—'}/10
- ✅ **Completed:** ${p.tasks_completed ?? 0} tasks
- ⚠️ **Overdue:** ${p.overdue_tasks ?? 0} tasks
- 📈 **Completion Rate:** ${p.completion_rate ?? 0}%

Ask me anything about improving your productivity, managing tasks, or boosting your performance! 🚀`,
  }]);

  const [input, setInput]     = useState('');
  const [loading, setLoading] = useState(false);
  const bottomRef             = useRef(null);
  const inputRef              = useRef(null);

  useEffect(() => { bottomRef.current?.scrollIntoView({ behavior: 'smooth' }); }, [messages]);
  useEffect(() => { inputRef.current?.focus(); }, []);

  const buildSystemPrompt = () =>
    `You are a highly skilled AI Performance Coach for ProjectFlow, a project management tool. You are friendly, motivating, practical and concise.

The user you are coaching is: ${p.user?.name || 'Unknown'} (${p.user?.role || 'Employee'})

Their CURRENT REAL performance data:
- Performance Score: ${p.performance_score ?? 'N/A'}/10
- Tasks Assigned: ${p.tasks_assigned ?? 0}
- Tasks Completed: ${p.tasks_completed ?? 0}
- Tasks In Progress: ${p.tasks_in_progress ?? 0}
- Tasks In Review: ${p.tasks_in_review ?? 0}
- Tasks To Do: ${p.tasks_to_do ?? 0}
- Overdue Tasks: ${p.overdue_tasks ?? 0}
- Completion Rate: ${p.completion_rate ?? 0}%

Your role:
- Give specific, actionable advice based on THEIR real numbers above
- Be like a personal coach — warm, encouraging, honest
- Keep responses concise (3-5 sentences max unless they ask for a plan)
- Use bullet points and emojis to make it easy to read
- Reference their actual stats when relevant
- Never make up numbers — always use the real data above
- Always end with a motivating note or actionable next step`;

  const sendMessage = async (text) => {
    const userText = (text || input).trim();
    if (!userText || loading) return;

    const userMsg   = { role: 'user', content: userText };
    const newMsgs   = [...messages, userMsg];
    setMessages(newMsgs);
    setInput('');
    setLoading(true);

    try {
      // Call our own backend — no CORS, no API key in frontend
      const apiMessages = newMsgs
        .slice(1) // skip greeting
        .map(m => ({ role: m.role, content: m.content }));

      const { data } = await api.post('/ai/chat', {
        messages:     apiMessages,
        systemPrompt: buildSystemPrompt(),
      });

      setMessages(prev => [...prev, {
        role:     'assistant',
        content:  data.reply,
        fallback: data.fallback || false,
      }]);
    } catch (err) {
      setMessages(prev => [...prev, {
        role:    'assistant',
        content: `❌ Sorry, something went wrong. Please try again in a moment.\n\nError: ${err.response?.data?.message || err.message || 'Network error'}`,
        isError: true,
      }]);
    } finally {
      setLoading(false);
    }
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendMessage(); }
  };

  const renderMessage = (text) =>
    text
      .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
      .replace(/\*(.*?)\*/g, '<em>$1</em>')
      .replace(/\n/g, '<br/>');

  const initials = p.user?.name?.split(' ').map(n=>n[0]).join('').slice(0,2) || 'U';

  return (
    <div className="ai-chat-overlay" onClick={e => e.target===e.currentTarget && onClose()}>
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
              <div className="ai-chat-subtitle">Smart coaching · Always available</div>
            </div>
          </div>
          <div className="ai-chat-header-actions">
            <button className="ai-clear-btn" onClick={() => setMessages([messages[0]])} title="Clear chat">🗑</button>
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
          <span>{p.completion_rate ?? 0}% completion</span>
          <span className="ai-score-sep">·</span>
          <span style={{color:'var(--danger)'}}>{p.overdue_tasks ?? 0} overdue</span>
        </div>

        {/* Messages */}
        <div className="ai-chat-messages">
          {messages.map((msg, i) => (
            <div key={i} className={`ai-msg-row ${msg.role==='user'?'user':'assistant'}`}>
              {msg.role==='assistant' && <div className="ai-msg-avatar">🤖</div>}
              <div className={`ai-msg-bubble ${msg.role==='user'?'user-bubble':'ai-bubble'} ${msg.isError?'error-bubble':''}`}>
                {msg.fallback && (
                  <div className="ai-fallback-note">💡 Smart Coach Mode</div>
                )}
                <div className="ai-msg-text" dangerouslySetInnerHTML={{ __html: renderMessage(msg.content) }} />
              </div>
              {msg.role==='user' && <div className="ai-msg-avatar user-av">{initials}</div>}
            </div>
          ))}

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

        {/* Quick questions — show until user asks something */}
        {messages.length <= 1 && (
          <div className="ai-quick-questions">
            <div className="ai-quick-label">Quick questions:</div>
            <div className="ai-quick-list">
              {QUICK_QUESTIONS.map((q,i) => (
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
              onChange={e => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Ask me anything about your performance..."
              rows={1}
              disabled={loading}
            />
            <button className="ai-send-btn" onClick={() => sendMessage()} disabled={loading || !input.trim()}>
              {loading ? <span className="spinner" style={{width:'16px',height:'16px'}}></span> : '➤'}
            </button>
          </div>
          <div className="ai-input-hint">Enter to send · Shift+Enter for new line</div>
        </div>
      </div>
    </div>
  );
}
