import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '../context/AuthContext.jsx';
import api from '../utils/api.jsx';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, LineChart, Line, PieChart, Pie, Cell } from 'recharts';
import './PerformancePage.css';
import AIAgentChat from '../components/AIAgentChat.jsx';

const PIE_COLORS = ['#4a5568','#4f8ef7','#a78bfa','#10d9a8'];

export default function PerformancePage() {
  const { user, isAdmin, isManager } = useAuth();
  const [viewingId, setViewingId]   = useState(null);
  const [period, setPeriod]         = useState('weekly');
  const [showAIChat, setShowAIChat]     = useState(false);
  const [showCoaching, setShowCoaching] = useState(false);
  const [coaching, setCoaching]         = useState(null);
  const [coachLoading, setCoachLoading] = useState(false);

  // Always load own perf first
  const { data: myPerfData, isLoading: myLoading } = useQuery({
    queryKey: ['myPerf', period],
    queryFn: () => api.get(`/performance/me?period=${period}`).then(r => r.data),
  });

  // Load selected team member perf (admin/manager only)
  const { data: memberPerfData } = useQuery({
    queryKey: ['memberPerf', viewingId, period],
    queryFn: () => api.get(`/performance/user/${viewingId}?period=${period}`).then(r => r.data),
    enabled: !!(viewingId && (isAdmin || isManager)),
  });

  // Team data (admin/manager only)
  const { data: teamData } = useQuery({
    queryKey: ['teamPerf', period],
    queryFn: () => api.get(`/performance/team?period=${period}`).then(r => r.data),
    enabled: isAdmin || isManager,
  });



  const myPerf   = myPerfData?.performance;
  // Show selected member's perf in the detail card, else show own
  const viewPerf = viewingId ? memberPerfData?.performance : myPerf;

  const loadCoaching = async () => {
    setShowCoaching(true); setCoachLoading(true); setCoaching(null);
    try {
      const { data } = await api.get('/performance/coaching');
      setCoaching(data.coaching);
    } catch {
      setCoaching({
        performance_score: myPerf?.performance_score || 0,
        summary: 'Unable to load coaching data. Please try again.',
        issues: [{ type:'error', text:'Server error. Please try again.' }],
        suggestions: [], roadmap: [],
        tasks_assigned: myPerf?.tasks_assigned || 0,
        tasks_completed: myPerf?.tasks_completed || 0,
        completion_rate: myPerf?.completion_rate || 0,
        overdue_tasks: myPerf?.overdue_tasks || 0,
      });
    } finally { setCoachLoading(false); }
  };
  const team     = teamData?.team || [];

  const trendData = (viewPerf?.trend||[]).map(t => ({ day: String(t.day||'').slice(5), completed: parseInt(t.completed)||0 }));
  const monthData = (viewPerf?.weekly_breakdown||[]).map(w => ({ week: w.week, completed: parseInt(w.completed)||0 }));
  const chartData = period==='weekly' ? trendData : monthData;
  const chartKey  = period==='weekly' ? 'day' : 'week';

  return (
    <div className="perf-page page-enter">

      {/* ── Header ── */}
      <div className="perf-header">
        <div>
          <h1 className="page-title"> Performance Analytics</h1>
          <p className="page-subtitle">
            {viewingId ? `Viewing: ${team.find(m=>m.id===viewingId)?.name||'Team Member'}` : `My Performance — ${user.name}`}
          </p>
        </div>
        <div className="perf-header-actions">
          <div className="period-toggle">
            <button className={`period-btn ${period==='weekly'?'active':''}`}  onClick={()=>{setPeriod('weekly');setViewingId(null);}}>Weekly</button>
            <button className={`period-btn ${period==='monthly'?'active':''}`} onClick={()=>{setPeriod('monthly');setViewingId(null);}}>Monthly</button>
          </div>
          {viewingId && (isAdmin||isManager) && (
            <button className="btn btn-secondary btn-sm" onClick={()=>setViewingId(null)}>← My report</button>
          )}
          <button className="btn perf-improve-btn" onClick={loadCoaching}>
             Improve My Performance
          </button>
          <button className="btn ai-agent-open-btn" onClick={() => setShowAIChat(true)}>
             AI Advice
          </button>
        </div>
      </div>

      {/* ── My Own Performance Mini Banner (always visible) ── */}
      {!viewingId && myPerf && (
        <div className="perf-my-banner">
          <div className="perf-my-score">
            <div className="perf-my-score-num gradient-text">{myPerf.performance_score}</div>
            <div className="perf-my-score-lbl">/10 Score</div>
          </div>
          <div className="perf-my-stats">
            {[
              ['Tasks Assigned',  myPerf.tasks_assigned,   'var(--text-secondary)'],
              ['Completed',       myPerf.tasks_completed,  'var(--success)'],
              ['Overdue',         myPerf.overdue_tasks,    myPerf.overdue_tasks>0?'var(--danger)':'var(--text-muted)'],
              ['Completion Rate', `${myPerf.completion_rate}%`, myPerf.completion_rate>=70?'var(--success)':myPerf.completion_rate>=50?'var(--warning)':'var(--danger)'],
            ].map(([l,v,c]) => (
              <div key={l} className="perf-my-stat">
                <div className="perf-my-stat-val" style={{color:c}}>{v}</div>
                <div className="perf-my-stat-lbl">{l}</div>
              </div>
            ))}
          </div>
          {/* <button className="btn ai-agent-open-btn" onClick={() => setShowAIChat(true)}>
             AI Advice
          </button> */}
        </div>
      )}

      {/* ── Detailed Score Card ── */}
      {myLoading ? (
        <div className="page-loading"><div className="spinner"></div></div>
      ) : viewPerf ? (
        <>
          <div className="perf-score-card card">
            <div className="perf-score-left">
              <div className="perf-score-ring" style={{'--pct':`${(viewPerf.performance_score||0)*10}%`}}>
                <div className="perf-score-inner">
                  <div className="perf-score-val gradient-text">{viewPerf.performance_score}</div>
                  <div className="perf-score-max">/10</div>
                </div>
              </div>
              <div className="perf-score-info">
                <div className="perf-score-name">{viewPerf.user?.name}</div>
                <div className="perf-score-role">{viewPerf.user?.role}</div>
                <span className={`badge ${viewPerf.performance_score>=8?'badge-done':viewPerf.performance_score>=6?'badge-medium':'badge-high'}`}>
                  {viewPerf.performance_score>=8?'⭐ Excellent':viewPerf.performance_score>=6?'👍 Good':'📈 Needs Work'}
                </span>
              </div>
            </div>
            <div className="perf-score-stats">
              {[
                ['Assigned',    viewPerf.tasks_assigned,    'var(--text-secondary)'],
                ['Completed',   viewPerf.tasks_completed,   'var(--success)'],
                ['In Progress', viewPerf.tasks_in_progress, 'var(--info)'],
                ['In Review',   viewPerf.tasks_in_review,   'var(--purple)'],
                ['To Do',       viewPerf.tasks_to_do,       'var(--text-muted)'],
                ['Overdue',     viewPerf.overdue_tasks,     'var(--danger)'],
                ['Rate',        `${viewPerf.completion_rate}%`,
                  viewPerf.completion_rate>=70?'var(--success)':viewPerf.completion_rate>=50?'var(--warning)':'var(--danger)'],
              ].map(([l,v,c]) => (
                <div key={l} className="perf-stat">
                  <div className="perf-stat-val" style={{color:c}}>{v}</div>
                  <div className="perf-stat-lbl">{l}</div>
                </div>
              ))}
            </div>
          </div>

          {/* Progress Bars */}
          <div className="card perf-bars">
            <h3 className="section-title" style={{marginBottom:'14px'}}>Performance Breakdown</h3>
            {[
              ['Completion Rate',   viewPerf.completion_rate, 'var(--success)'],
              ['On-Time Delivery',  viewPerf.tasks_assigned>0 ? Math.round(((viewPerf.tasks_assigned-viewPerf.overdue_tasks)/viewPerf.tasks_assigned)*100) : 100, 'var(--accent)'],
              ['Workload Coverage', Math.min(100,(viewPerf.tasks_assigned||0)*5), 'var(--purple)'],
              ['Overall Score',    (viewPerf.performance_score||0)*10, 'var(--warning)'],
            ].map(([l,v,c]) => <PBar key={l} label={l} value={v} color={c} />)}
          </div>

          {/* Charts */}
          <div className="perf-charts">
            <div className="card">
              <h3 className="section-title" style={{marginBottom:'12px'}}>{period==='weekly'?'Daily completions (last 7 days)':'Weekly completions (last 30 days)'}</h3>
              {chartData.length>0 ? (
                <ResponsiveContainer width="100%" height={180}>
                  <LineChart data={chartData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                    <XAxis dataKey={chartKey} tick={{fill:'var(--text-muted)',fontSize:11}} axisLine={false} />
                    <YAxis tick={{fill:'var(--text-muted)',fontSize:11}} axisLine={false} allowDecimals={false} />
                    <Tooltip contentStyle={{background:'var(--bg-card)',border:'1px solid var(--border)',borderRadius:'8px',color:'var(--text-primary)',fontSize:'12px'}} />
                    <Line type="monotone" dataKey="completed" stroke="var(--success)" strokeWidth={2.5} dot={{fill:'var(--success)',r:4}} name="Completed" />
                  </LineChart>
                </ResponsiveContainer>
              ) : (
                <div className="empty-state" style={{height:180}}>
                  <div className="empty-state-title">No completion data yet</div>
                  <div className="empty-state-desc">Complete tasks to see your trend</div>
                </div>
              )}
            </div>
            <div className="card">
              <h3 className="section-title" style={{marginBottom:'12px'}}>Task distribution</h3>
              {viewPerf.task_distribution?.some(d=>d.value>0) ? (
                <ResponsiveContainer width="100%" height={180}>
                  <PieChart>
                    <Pie data={viewPerf.task_distribution.filter(d=>d.value>0)} cx="50%" cy="50%" innerRadius={40} outerRadius={70} dataKey="value" label={({name,value})=>`${name}: ${value}`} labelLine={false}>
                      {viewPerf.task_distribution.map((_,i)=><Cell key={i} fill={PIE_COLORS[i]} />)}
                    </Pie>
                    <Tooltip contentStyle={{background:'var(--bg-card)',border:'1px solid var(--border)',color:'var(--text-primary)'}} />
                  </PieChart>
                </ResponsiveContainer>
              ) : (
                <div className="empty-state" style={{height:180}}>
                  <div className="empty-state-title">No tasks assigned yet</div>
                </div>
              )}
            </div>
          </div>
        </>
      ) : null}

      {/* ── Team Table (Admin + Manager only) ── */}
      {(isAdmin || isManager) && team.length > 0 && (
        <div className="card perf-team">
          <div className="perf-team-header">
            <h3 className="section-title">Team Performance Overview</h3>
          </div>
          <p style={{fontSize:'12px',color:'var(--text-muted)',marginBottom:'12px'}}>
            Click any row to view that member's detailed report above ↑
          </p>
          <div className="perf-team-table">
            <div className="ptt-head">
              <span>Member</span><span>Role</span><span>Assigned</span><span>Done</span><span>Completion</span><span>Overdue</span><span>Score</span>
            </div>
            {team.map(m => (
              <div key={m.id}
                className={`ptt-row ${viewingId===m.id?'selected':''}`}
                onClick={() => setViewingId(viewingId===m.id ? null : m.id)}>
                <div className="ptt-member">
                  <div className="avatar avatar-xs">{m.name.split(' ').map(n=>n[0]).join('').slice(0,2)}</div>
                  <span>{m.name}</span>
                  {m.id===user.id && <span style={{fontSize:'10px',color:'var(--accent)',marginLeft:'4px'}}>(you)</span>}
                </div>
                <span><span className="tag">{m.role}</span></span>
                <span>{m.tasks_assigned}</span>
                <span style={{color:'var(--success)',fontWeight:600}}>{m.tasks_completed}</span>
                <div className="ptt-rate">
                  <div className="progress-bar" style={{width:50,height:4}}>
                    <div className="progress-fill" style={{width:`${m.completion_rate}%`,height:'4px',background:m.completion_rate>=70?'var(--success)':m.completion_rate>=50?'var(--warning)':'var(--danger)'}}></div>
                  </div>
                  <span style={{fontSize:'12px'}}>{m.completion_rate}%</span>
                </div>
                <span style={{color:m.overdue>0?'var(--danger)':'var(--text-muted)'}}>{m.overdue}</span>
                <span><span className={`score-pill ${m.score>=8?'score-hi':m.score>=6?'score-mid':'score-lo'}`}>{m.score}/10</span></span>
              </div>
            ))}
          </div>
          <div style={{marginTop:'20px'}}>
            <h3 className="section-title" style={{marginBottom:'12px'}}>Team Comparison Chart</h3>
            <ResponsiveContainer width="100%" height={180}>
              <BarChart data={team.slice(0,8).map(m=>({name:m.name.split(' ')[0],Assigned:m.tasks_assigned,Done:m.tasks_completed}))}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                <XAxis dataKey="name" tick={{fill:'var(--text-muted)',fontSize:11}} axisLine={false} />
                <YAxis tick={{fill:'var(--text-muted)',fontSize:11}} axisLine={false} />
                <Tooltip contentStyle={{background:'var(--bg-card)',border:'1px solid var(--border)',color:'var(--text-primary)'}} />
                <Bar dataKey="Assigned" fill="#253045" radius={[4,4,0,0]} />
                <Bar dataKey="Done"     fill="var(--success)" radius={[4,4,0,0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      {/* ── Improve My Performance Modal ── */}
      {showCoaching && (
        <div className="modal-overlay" onClick={e=>e.target===e.currentTarget&&setShowCoaching(false)}>
          <div className="modal modal-lg">
            <div className="modal-header">
              <h2 className="modal-title"> Improve My Performance</h2>
              <button className="btn btn-ghost btn-icon" onClick={()=>setShowCoaching(false)}>✕</button>
            </div>
            {coachLoading ? (
              <div className="page-loading" style={{minHeight:'200px'}}><div className="spinner"></div> Analysing your performance…</div>
            ) : coaching ? (
              <div className="coaching-content">
                <div className="coaching-top">
                  <div className={`coaching-score ${coaching.performance_score>=8?'score-hi':coaching.performance_score>=6?'score-mid':'score-lo'}`}>
                    {coaching.performance_score}<span>/10</span>
                  </div>
                  <p className="coaching-summary">{coaching.summary}</p>
                </div>
                <div className="coaching-stats">
                  {[['Assigned',coaching.tasks_assigned],['Done',coaching.tasks_completed],['Rate',`${coaching.completion_rate}%`],['Overdue',coaching.overdue_tasks]].map(([l,v])=>(
                    <div key={l} className="coaching-stat"><div className="coaching-stat-val">{v}</div><div className="coaching-stat-lbl">{l}</div></div>
                  ))}
                </div>
                {coaching.issues?.length>0 && (
                  <div className="coaching-section">
                    <h4 className="coaching-sec-title">🔍 Analysis</h4>
                    {coaching.issues.map((x,i)=>(
                      <div key={i} className={`issue-row issue-${x.type}`}>
                        <span>{x.type==='error'?'❌':x.type==='warning'?'⚠️':x.type==='success'?'✅':'ℹ️'}</span>
                        <span>{x.text}</span>
                      </div>
                    ))}
                  </div>
                )}
                {coaching.suggestions?.length>0 && (
                  <div className="coaching-section">
                    <h4 className="coaching-sec-title"> Personalised Suggestions</h4>
                    {coaching.suggestions.map((s,i)=>(
                      <div key={i} className="suggestion-row"><span className="sug-num">{i+1}</span><span>{s}</span></div>
                    ))}
                  </div>
                )}
                {coaching.roadmap?.length>0 && (
                  <div className="coaching-section">
                    <h4 className="coaching-sec-title">🗓 2-Week Improvement Roadmap</h4>
                    {coaching.roadmap.map((r,i)=>(
                      <div key={i} className="roadmap-row">
                        <div className="roadmap-week">Week {r.week}</div>
                        <div className="roadmap-action">{r.action}</div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ) : null}
          </div>
        </div>
      )}

      {/* ── AI Agent Chat ── */}
      {showAIChat && (
        <AIAgentChat
          perfData={myPerf}
          onClose={() => setShowAIChat(false)}
        />
      )}

    </div>
  );
}

function PBar({ label, value, color }) {
  const pct = Math.max(0, Math.min(100, value||0));
  return (
    <div className="pbar-row">
      <div className="pbar-label">{label}</div>
      <div className="progress-bar pbar"><div className="progress-fill" style={{width:`${pct}%`,height:'8px',background:color}}></div></div>
      <div className="pbar-val" style={{color}}>{Math.round(pct)}%</div>
    </div>
  );
}
