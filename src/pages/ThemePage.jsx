import React, { useState } from 'react';
import { useTheme } from '../context/ThemeContext.jsx';
import './ThemePage.css';

export default function ThemePage() {
  const {
    theme, toggleTheme, isDark,
    accentIdx, setAccentPreset,
    customAccent, setCustomAccent,
    bgIdx, setBgIdx,
    customBgColor, setCustomBgColor,
    fontSize, setFontSize,
    radiusIdx, setRadiusIdx,
    sidebarCompact, setSidebarCompact,
    ACCENT_PRESETS, BG_PRESETS, FONT_SIZES, RADIUS_PRESETS,
    currentAccent,
  } = useTheme();

  const [customBgInput, setCustomBgInput] = React.useState(customBgColor || '#');

  const [customInput, setCustomInput] = useState(customAccent || '#');

  const applyCustom = () => {
    if (/^#[0-9a-fA-F]{6}$/.test(customInput)) {
      setCustomAccent(customInput);
    } else {
      alert('Please enter a valid hex color like #ff5e7a');
    }
  };

  return (
    <div className="theme-page page-enter">
      <div className="page-header">
        <div>
          <h1 className="page-title">🎨 Customize Theme</h1>
          <p className="page-subtitle">Make ProjectFlow look exactly the way you want</p>
        </div>
        <button className="btn btn-secondary" onClick={toggleTheme}>
          {isDark ? '☀️ Switch to Light' : '🌙 Switch to Dark'}
        </button>
      </div>

      <div className="theme-grid">

        {/* ── Accent Color ── */}
        <div className="card theme-section">
          <h3 className="theme-section-title">🎨 Accent Color</h3>
          <p className="theme-section-desc">This color is used for buttons, links, active states and highlights</p>
          <div className="accent-presets">
            {ACCENT_PRESETS.map((a, i) => (
              <button key={a.name}
                className={`accent-swatch ${accentIdx===i&&!customAccent?'active':''}`}
                style={{background: a.color}}
                title={a.name}
                onClick={() => setAccentPreset(i)}>
                {accentIdx===i && !customAccent && <span className="swatch-check">✓</span>}
              </button>
            ))}
          </div>
          <div className="accent-labels">
            {ACCENT_PRESETS.map((a,i) => (
              <span key={a.name} className="accent-label" style={accentIdx===i&&!customAccent?{color:a.color,fontWeight:700}:{}}>{a.name}</span>
            ))}
          </div>
          <div className="custom-color-row">
            <div className="custom-color-preview" style={{background: customInput.length === 7 ? customInput : '#888'}}></div>
            <input className="form-input custom-color-input" value={customInput} onChange={e=>setCustomInput(e.target.value)} placeholder="#ff5e7a" maxLength={7} />
            <button className="btn btn-primary btn-sm" onClick={applyCustom}>Apply</button>
            {customAccent && <button className="btn btn-ghost btn-sm" onClick={()=>{setCustomAccent('');setCustomInput('#');}}>✕ Reset</button>}
          </div>
          <div className="current-accent-preview" style={{background:`linear-gradient(135deg, ${currentAccent}, ${currentAccent}88)`}}>
            <span>Current Accent</span>
            <span className="cap-value">{currentAccent}</span>
          </div>
        </div>

        {/* ── Background Style ── */}
        <div className="card theme-section">
          <h3 className="theme-section-title">🌑 Background Color</h3>
          <p className="theme-section-desc">Choose the base background tone for your workspace — works in both dark and light mode</p>

          {/* Swatch grid — same style as accent */}
          <div className="accent-presets">
            {BG_PRESETS.map((b, i) => (
              <button key={b.name}
                className={`accent-swatch ${bgIdx===i && !customBgColor ? 'active' : ''}`}
                style={{background: b.swatch}}
                title={b.name}
                onClick={() => { setBgIdx(i); setCustomBgColor(''); setCustomBgInput('#'); }}>
                {bgIdx===i && !customBgColor && <span className="swatch-check">✓</span>}
              </button>
            ))}
          </div>

          {/* Labels */}
          <div className="accent-labels">
            {BG_PRESETS.map((b, i) => (
              <span key={b.name} className="accent-label"
                style={bgIdx===i && !customBgColor ? {color:'var(--accent)', fontWeight:700} : {}}>
                {b.name}
              </span>
            ))}
          </div>

          {/* Custom hex input */}
          <div className="custom-color-row">
            <div className="custom-color-preview" style={{background: customBgInput.length===7 ? customBgInput : '#555'}}></div>
            <input className="form-input custom-color-input" value={customBgInput}
              onChange={e => setCustomBgInput(e.target.value)}
              placeholder="#0f1117" maxLength={7} />
            <button className="btn btn-primary btn-sm" onClick={() => {
              if (/^#[0-9a-fA-F]{6}$/.test(customBgInput)) {
                setCustomBgColor(customBgInput);
              } else {
                alert('Please enter a valid hex color like #0f1117');
              }
            }}>Apply</button>
            {customBgColor && (
              <button className="btn btn-ghost btn-sm" onClick={() => { setCustomBgColor(''); setCustomBgInput('#'); }}>
                ✕ Reset
              </button>
            )}
          </div>

          {/* Current BG preview */}
          <div className="bg-current-preview">
            <div className="bcp-left">
              <div className="bcp-swatch app" style={{background: customBgColor || (isDark ? BG_PRESETS[bgIdx]?.dark : BG_PRESETS[bgIdx]?.light) || 'var(--bg-app)'}}></div>
              <span className="bcp-label">App</span>
            </div>
            <div className="bcp-left">
              <div className="bcp-swatch sidebar" style={{background: customBgColor ? customBgColor : (isDark ? BG_PRESETS[bgIdx]?.sidebar : BG_PRESETS[bgIdx]?.lsidebar) || 'var(--bg-sidebar)'}}></div>
              <span className="bcp-label">Sidebar</span>
            </div>
            <div className="bcp-name">{customBgColor ? 'Custom' : BG_PRESETS[bgIdx]?.name}</div>
          </div>
        </div>

        {/* ── Light/Dark Mode ── */}
        <div className="card theme-section">
          <h3 className="theme-section-title">🌓 Color Mode</h3>
          <p className="theme-section-desc">Switch between dark and light interface</p>
          <div className="mode-cards">
            <div className={`mode-card ${isDark?'active':''}`} onClick={()=>isDark||toggleTheme()}>
              <div className="mode-preview dark-preview">
                <div className="mp-sidebar"></div>
                <div className="mp-content">
                  <div className="mp-bar"></div>
                  <div className="mp-bar short"></div>
                </div>
              </div>
              <div className="mode-label">🌙 Dark {isDark && '✓'}</div>
            </div>
            <div className={`mode-card ${!isDark?'active':''}`} onClick={()=>isDark&&toggleTheme()}>
              <div className="mode-preview light-preview">
                <div className="mp-sidebar light"></div>
                <div className="mp-content light">
                  <div className="mp-bar light"></div>
                  <div className="mp-bar short light"></div>
                </div>
              </div>
              <div className="mode-label">☀️ Light {!isDark && '✓'}</div>
            </div>
          </div>
        </div>

        {/* ── Font Size ── */}
        <div className="card theme-section">
          <h3 className="theme-section-title">🔤 Font Size</h3>
          <p className="theme-section-desc">Adjust text size across the entire app</p>
          <div className="font-size-options">
            {['small','default','large'].map(f => (
              <button key={f}
                className={`font-btn ${fontSize===f?'active':''}`}
                style={fontSize===f?{borderColor:'var(--accent)',color:'var(--accent)',background:'var(--accent-dim)'}:{}}
                onClick={()=>setFontSize(f)}>
                <span style={{fontSize: f==='small'?'12px':f==='large'?'18px':'14px'}}>Aa</span>
                <span className="font-btn-label">{f.charAt(0).toUpperCase()+f.slice(1)}</span>
              </button>
            ))}
          </div>
        </div>

        {/* ── Border Radius ── */}
        <div className="card theme-section">
          <h3 className="theme-section-title">⬛ Corner Style</h3>
          <p className="theme-section-desc">How rounded should buttons and cards be</p>
          <div className="radius-options">
            {[{key:0,label:'Sharp',r:'0px'},{key:1,label:'Slight',r:'4px'},{key:2,label:'Rounded',r:'10px'},{key:3,label:'Pill',r:'16px'}].map(r => (
              <button key={r.key}
                className={`radius-btn ${radiusIdx===r.key?'active':''}`}
                style={radiusIdx===r.key?{borderColor:'var(--accent)'}:{}}
                onClick={()=>setRadiusIdx(r.key)}>
                <div className="radius-preview" style={{borderRadius:r.r,background:radiusIdx===r.key?'var(--accent)':'var(--bg-hover)',border:`2px solid ${radiusIdx===r.key?'var(--accent)':'var(--border)'}`}}></div>
                <span className="radius-label">{r.label}</span>
              </button>
            ))}
          </div>
        </div>

        {/* ── Sidebar ── */}
        <div className="card theme-section">
          <h3 className="theme-section-title">📐 Layout</h3>
          <p className="theme-section-desc">Adjust sidebar and layout preferences</p>
          <div className="layout-options">
            <label className="layout-toggle">
              <div>
                <div className="layout-toggle-label">Compact Sidebar</div>
                <div className="layout-toggle-desc">Always show sidebar in mini (icon-only) mode</div>
              </div>
              <div className={`toggle-switch ${sidebarCompact?'on':''}`} onClick={()=>setSidebarCompact(!sidebarCompact)}>
                <div className="toggle-knob"></div>
              </div>
            </label>
          </div>
        </div>

        {/* ── Live Preview ── */}
        <div className="card theme-section theme-preview-section">
          <h3 className="theme-section-title">👁 Live Preview</h3>
          <p className="theme-section-desc">See how your theme looks right now</p>
          <div className="live-preview">
            <div className="lp-sidebar" style={{background:'var(--bg-sidebar)',borderRight:'1px solid var(--border)'}}>
              <div className="lp-logo" style={{background:'var(--accent)'}}>PF</div>
              <div className="lp-nav-item active" style={{background:'var(--accent-dim)',color:'var(--accent)'}}>◈ Projects</div>
              <div className="lp-nav-item">⬡ Dashboard</div>
              <div className="lp-nav-item">📅 Calendar</div>
            </div>
            <div className="lp-main" style={{background:'var(--bg-app)'}}>
              <div className="lp-topbar" style={{background:'var(--bg-sidebar)',borderBottom:'1px solid var(--border)'}}></div>
              <div className="lp-content">
                <div className="lp-card" style={{background:'var(--bg-card)',border:'1px solid var(--border)',borderRadius:'var(--radius)'}}>
                  <div className="lp-text-primary" style={{background:'var(--text-primary)',opacity:0.15}}></div>
                  <div className="lp-text-secondary" style={{background:'var(--text-secondary)',opacity:0.15}}></div>
                  <div className="lp-btn" style={{background:'var(--accent)',borderRadius:'var(--radius-sm)'}}>Button</div>
                </div>
              </div>
            </div>
          </div>
        </div>

      </div>
    </div>
  );
}
