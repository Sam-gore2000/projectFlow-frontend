import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useParams, Link } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import api from '../utils/api.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import toast from 'react-hot-toast';
import './ChatPage.css';

const API_BASE = 'http://localhost:5000';
const POLL    = 4000;
const FILE_ICONS = { 'application/pdf':'📕', 'application/vnd.ms-excel':'📗', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet':'📗', 'application/msword':'📘', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document':'📘' };
const fileIcon = (t) => FILE_ICONS[t] || (t?.startsWith('image/')? '🖼':'📄');
const fmtBytes = (b) => b < 1024 ? b+'B' : b < 1048576 ? (b/1024).toFixed(1)+'KB' : (b/1048576).toFixed(1)+'MB';

export default function ChatPage() {
  const { id: projectId } = useParams();
  const { user } = useAuth();
  const qc = useQueryClient();
  const endRef = useRef(null);
  const pollRef = useRef(null);
  const lastTimeRef = useRef(null);
  const fileRef = useRef(null);
  const docRef = useRef(null);

  const [messages, setMessages] = useState([]);
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [replyTo, setReplyTo] = useState(null);
  const [selFile, setSelFile] = useState(null);
  const [preview, setPreview] = useState(null);
  const [tab, setTab] = useState('chat');
  const [docUploading, setDocUploading] = useState(false);

  const { data: projData } = useQuery({ queryKey: ['project', projectId], queryFn: () => api.get(`/projects/${projectId}`).then(r => r.data) });
  const { data: docsData, refetch: refetchDocs } = useQuery({
    queryKey: ['docs', projectId],
    queryFn: () => api.get(`/documents?project_id=${projectId}`).then(r => r.data).catch(() => ({ documents:[] })),
    enabled: tab === 'docs',
  });

  const load = useCallback(async () => {
    try {
      const { data } = await api.get(`/projects/${projectId}/chat?limit=100`);
      setMessages(data.messages || []);
      if (data.messages?.length) lastTimeRef.current = data.messages[data.messages.length-1].created_at;
    } catch {}
  }, [projectId]);

  const poll = useCallback(async () => {
    if (!lastTimeRef.current) return;
    try {
      const { data } = await api.get(`/projects/${projectId}/chat/poll?since=${encodeURIComponent(lastTimeRef.current)}`);
      if (data.messages?.length) {
        setMessages(p => {
          const ids = new Set(p.map(m=>m.id));
          const n = data.messages.filter(m=>!ids.has(m.id));
          if (!n.length) return p;
          lastTimeRef.current = data.messages[data.messages.length-1].created_at;
          return [...p, ...n];
        });
      }
    } catch {}
  }, [projectId]);

  useEffect(() => { load(); return () => clearInterval(pollRef.current); }, [load]);
  useEffect(() => { clearInterval(pollRef.current); pollRef.current = setInterval(poll, POLL); return () => clearInterval(pollRef.current); }, [poll]);
  useEffect(() => { endRef.current?.scrollIntoView({ behavior:'smooth' }); }, [messages]);

  const sendMsg = async (e) => {
    e.preventDefault();
    if (!text.trim() && !selFile) return;
    setSending(true);
    try {
      const fd = new FormData();
      if (text.trim()) fd.append('message', text.trim());
      if (selFile) fd.append('file', selFile);
      if (replyTo) fd.append('parentMessageId', replyTo.id);
      const { data } = await api.post(`/projects/${projectId}/chat`, fd, { headers:{'Content-Type':'multipart/form-data'} });
      setMessages(p => p.find(m=>m.id===data.message.id) ? p : [...p, data.message]);
      lastTimeRef.current = data.message.created_at;
      setText(''); setSelFile(null); setReplyTo(null);
    } catch (err) { toast.error(err.response?.data?.message || 'Failed to send'); }
    finally { setSending(false); }
  };

  const deleteMsg = async (id) => {
    try { await api.delete(`/projects/${projectId}/chat/${id}`); setMessages(p=>p.filter(m=>m.id!==id)); }
    catch { toast.error('Failed to delete'); }
  };

  const uploadDoc = async (e) => {
    const file = e.target.files[0]; if (!file) return;
    setDocUploading(true);
    try {
      const fd = new FormData(); fd.append('file', file); fd.append('project_id', projectId);
      await api.post('/documents/upload', fd, { headers:{'Content-Type':'multipart/form-data'} });
      toast.success(`${file.name} uploaded`); refetchDocs();
    } catch { toast.error('Upload failed'); }
    finally { setDocUploading(false); e.target.value=''; }
  };

  const delDoc = async (id) => {
    try { await api.delete(`/documents/${id}`); toast.success('Deleted'); refetchDocs(); }
    catch { toast.error('Failed'); }
  };

  const project = projData?.project;
  const docs = docsData?.documents || [];
  const grouped = groupByDate(messages);

  return (
    <div className="chat-page">
      <div className="chat-header">
        <div className="chat-breadcrumb">
          <Link to="/projects" className="breadcrumb-link">Projects</Link>
          <span>/</span>
          <Link to={`/projects/${projectId}`} className="breadcrumb-link">{project?.name}</Link>
          <span>/</span>
          <span>Chat</span>
        </div>
        <div className="chat-title-row">
          <h2 className="chat-title">💬 {project?.name}</h2>
          <span className="chat-members">👥 {project?.members?.length||0} members</span>
        </div>
        <div className="chat-tabs">
          <button className={`chat-tab ${tab==='chat'?'active':''}`} onClick={()=>setTab('chat')}>
            💬 Messages ({messages.length})
          </button>
          <button className={`chat-tab ${tab==='docs'?'active':''}`} onClick={()=>setTab('docs')}>
            📂 Documents ({docs.length})
          </button>
        </div>
      </div>

      {/* CHAT TAB */}
      {tab === 'chat' && (
        <div className="chat-layout">
          <div className="chat-msgs">
            {messages.length === 0 && (
              <div className="chat-empty"><div style={{fontSize:'40px',opacity:0.2}}>💬</div><div>Start the conversation</div></div>
            )}
            {grouped.map(({date, msgs}) => (
              <div key={date}>
                <div className="chat-divider"><span>{date}</span></div>
                {msgs.map((msg, i) => {
                  const mine = msg.user_id === user.id;
                  const showAv = i === 0 || msgs[i-1]?.user_id !== msg.user_id;
                  return <MsgBubble key={msg.id} msg={msg} mine={mine} showAv={showAv}
                    onReply={()=>setReplyTo(msg)} onDelete={()=>deleteMsg(msg.id)}
                    onPreview={()=>setPreview(msg)} userId={user.id} />;
                })}
              </div>
            ))}
            <div ref={endRef} />
          </div>

          <div className="chat-input-area">
            {replyTo && (
              <div className="reply-bar">
                <div className="reply-line"></div>
                <div className="reply-info"><span className="reply-name">{replyTo.sender_name}</span><span className="reply-text">{replyTo.message||'📎 File'}</span></div>
                <button className="btn btn-ghost btn-icon" onClick={()=>setReplyTo(null)}>✕</button>
              </div>
            )}
            {selFile && (
              <div className="file-bar">
                <span>{fileIcon(selFile.type)}</span>
                <span className="file-bar-name">{selFile.name}</span>
                <span className="file-bar-size">({fmtBytes(selFile.size)})</span>
                <button className="btn btn-ghost btn-icon" onClick={()=>setSelFile(null)}>✕</button>
              </div>
            )}
            <form onSubmit={sendMsg} className="chat-form">
              <input ref={fileRef} type="file" hidden onChange={e=>{if(e.target.files[0])setSelFile(e.target.files[0]);e.target.value='';}} accept="image/*,.pdf,.xlsx,.xls,.doc,.docx,.txt,.zip" />
              <button type="button" className="chat-attach" title="Attach file" onClick={()=>fileRef.current?.click()}>
                📎
              </button>
              <input className="chat-input" value={text} onChange={e=>setText(e.target.value)}
                placeholder={`Message ${project?.name||''}…`}
                onKeyDown={e=>{if(e.key==='Enter'&&!e.shiftKey){e.preventDefault();sendMsg(e);}}} autoFocus />
              <button type="submit" className="chat-send" disabled={sending||(!text.trim()&&!selFile)}>
                {sending ? <span className="spinner"></span> : '➤'}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* DOCS TAB */}
      {tab === 'docs' && (
        <div className="docs-panel">
          <div className="docs-panel-top">
            <div>
              <h3 className="docs-panel-title">📂 Project Documents</h3>
              <p className="docs-panel-sub">Visible only to project members</p>
            </div>
            <div>
              <input ref={docRef} type="file" hidden onChange={uploadDoc} accept=".pdf,.xlsx,.xls,.doc,.docx,.csv,.txt,.png,.jpg,.jpeg" />
              <button className="btn btn-primary" onClick={()=>docRef.current?.click()} disabled={docUploading}>
                {docUploading ? <><span className="spinner"></span>Uploading…</> : '+ Upload'}
              </button>
            </div>
          </div>

          {docs.length === 0 ? (
            <div className="empty-state">
              <div className="empty-state-icon">📂</div>
              <div className="empty-state-title">No documents yet</div>
              <div className="empty-state-desc">Upload files to share with your team</div>
            </div>
          ) : (
            <div className="docs-grid">
              {docs.map(d => (
                <div key={d.id} className="doc-card card">
                  <div className="doc-icon">{fileIcon(d.file_type)}</div>
                  <div className="doc-name" title={d.original_name}>{d.original_name}</div>
                  <div className="doc-meta">{fmtBytes(d.file_size)} · {new Date(d.created_at).toLocaleDateString()}</div>
                  <div className="doc-by">by {d.uploader_name}</div>
                  <div className="doc-actions">
                    <a href={`${API_BASE}${d.file_url}`} target="_blank" rel="noreferrer" className="btn btn-secondary btn-sm">👁 View</a>
                    <a href={`${API_BASE}${d.file_url}`} download={d.original_name} className="btn btn-ghost btn-sm">↓</a>
                    {(d.uploaded_by===user.id||user.role==='Admin') && <button className="btn btn-danger btn-sm" onClick={()=>{if(window.confirm('Delete?'))delDoc(d.id)}}>✕</button>}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Preview modal */}
      {preview && (
        <div className="modal-overlay" onClick={e=>e.target===e.currentTarget&&setPreview(null)}>
          <div className="preview-modal">
            <div className="modal-header"><span>{preview.file_name}</span><button className="btn btn-ghost btn-icon" onClick={()=>setPreview(null)}>✕</button></div>
            {preview.file_type?.startsWith('image/') ?
              <img src={`${API_BASE}${preview.file_url}`} alt="" style={{maxWidth:'100%',borderRadius:'8px'}} /> :
              <div style={{textAlign:'center',padding:'24px'}}>
                <div style={{fontSize:'48px',marginBottom:'12px'}}>{fileIcon(preview.file_type)}</div>
                <p style={{marginBottom:'12px',color:'var(--text-secondary)'}}>{preview.file_name}</p>
                <a href={`${API_BASE}${preview.file_url}`} download className="btn btn-primary">↓ Download</a>
              </div>
            }
          </div>
        </div>
      )}
    </div>
  );
}

function MsgBubble({ msg, mine, showAv, onReply, onDelete, onPreview, userId }) {
  const [hov, setHov] = useState(false);
  const init = msg.sender_name?.split(' ').map(n=>n[0]).join('').slice(0,2).toUpperCase();
  const isImg = msg.file_type?.startsWith('image/');
  return (
    <div className={`msg-row ${mine?'msg-mine':'msg-theirs'}`} onMouseEnter={()=>setHov(true)} onMouseLeave={()=>setHov(false)}>
      {!mine && <div className={`avatar avatar-sm msg-av ${!showAv?'invisible':''}`}>{init}</div>}
      <div className="msg-wrap">
        {showAv && !mine && <span className="msg-sender">{msg.sender_name}</span>}
        {msg.parent_message_id && msg.parent_message && (
          <div className="msg-reply-quote"><span className="rq-name">{msg.parent_sender_name}</span><span className="rq-text">{msg.parent_message||'📎 File'}</span></div>
        )}
        <div className={`msg-bubble ${mine?'bubble-mine':'bubble-theirs'}`}>
          {msg.file_url && (
            <div className="msg-file" onClick={onPreview} style={{cursor:'pointer'}}>
              {isImg ? <img src={`${API_BASE}${msg.file_url}`} alt="" className="msg-img" /> :
                <div className="msg-attach"><span className="msg-ficon">{fileIcon(msg.file_type)}</span><div><div className="msg-fname">{msg.file_name}</div><a href={`${API_BASE}${msg.file_url}`} download className="msg-fdl" onClick={e=>e.stopPropagation()}>↓ Download</a></div></div>
              }
            </div>
          )}
          {msg.message && <p className="msg-text">{msg.message}</p>}
          <span className="msg-time">{new Date(msg.created_at).toLocaleTimeString('en',{hour:'2-digit',minute:'2-digit'})}</span>
        </div>
        {hov && (
          <div className={`msg-actions ${mine?'act-left':'act-right'}`}>
            <button className="msg-act" onClick={onReply} title="Reply">↩</button>
            {msg.user_id===userId && <button className="msg-act danger" onClick={onDelete} title="Delete">✕</button>}
          </div>
        )}
      </div>
    </div>
  );
}

function groupByDate(msgs) {
  const map = {};
  msgs.forEach(m => {
    const d = new Date(m.created_at);
    const t = new Date(); const y = new Date(t); y.setDate(t.getDate()-1);
    const lbl = d.toDateString()===t.toDateString()?'Today':d.toDateString()===y.toDateString()?'Yesterday':d.toLocaleDateString('en',{weekday:'long',month:'long',day:'numeric'});
    if (!map[lbl]) map[lbl]=[];
    map[lbl].push(m);
  });
  return Object.entries(map).map(([date,msgs])=>({date,msgs}));
}
