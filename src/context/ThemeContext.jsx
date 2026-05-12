import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';

const ThemeContext = createContext();

const ACCENT_PRESETS = [
  { name:'Blue',     color:'#4f8ef7', hover:'#3a7ef0', dim:'rgba(79,142,247,0.12)' },
  { name:'Purple',   color:'#9b8afb', hover:'#8070f0', dim:'rgba(155,138,251,0.12)' },
  { name:'Pink',     color:'#f472b6', hover:'#ec4899', dim:'rgba(244,114,182,0.12)' },
  { name:'Green',    color:'#10d9a8', hover:'#0bc994', dim:'rgba(16,217,168,0.12)' },
  { name:'Orange',   color:'#ff8c42', hover:'#f07030', dim:'rgba(255,140,66,0.12)' },
  { name:'Red',      color:'#ff5e7a', hover:'#e84060', dim:'rgba(255,94,122,0.12)' },
  { name:'Teal',     color:'#14b8a6', hover:'#0d9488', dim:'rgba(20,184,166,0.12)' },
  { name:'Amber',    color:'#f59e0b', hover:'#d97706', dim:'rgba(245,158,11,0.12)' },
  { name:'Indigo',   color:'#6366f1', hover:'#4f46e5', dim:'rgba(99,102,241,0.12)' },
  { name:'Rose',     color:'#fb7185', hover:'#f43f5e', dim:'rgba(251,113,133,0.12)' },
  { name:'Cyan',     color:'#22d3ee', hover:'#06b6d4', dim:'rgba(34,211,238,0.12)' },
  { name:'Lime',     color:'#84cc16', hover:'#65a30d', dim:'rgba(132,204,22,0.12)' },
];

const BG_PRESETS = [
  // Dark backgrounds
  { name:'Midnight',  dark:'#111315', sidebar:'#1e2021',  light:'#f0f4ff', lsidebar:'#ffffff', swatch:'#111315' },
  { name:'Slate',     dark:'#0f172a', sidebar:'#1e293b',  light:'#f1f5f9', lsidebar:'#ffffff', swatch:'#0f172a' },
  { name:'Zinc',      dark:'#18181b', sidebar:'#27272a',  light:'#fafafa', lsidebar:'#ffffff', swatch:'#18181b' },
  { name:'Stone',     dark:'#1c1917', sidebar:'#292524',  light:'#fdf8f6', lsidebar:'#fffbf8', swatch:'#1c1917' },
  { name:'Navy',      dark:'#0a0f2e', sidebar:'#0d1545',  light:'#eef2ff', lsidebar:'#f8faff', swatch:'#0a0f2e' },
  { name:'Forest',    dark:'#0a1a0f', sidebar:'#0d2414',  light:'#f0fdf4', lsidebar:'#f7fef9', swatch:'#0a1a0f' },
  { name:'Charcoal',  dark:'#1a1a1a', sidebar:'#242424',  light:'#f5f5f5', lsidebar:'#ffffff', swatch:'#1a1a1a' },
  { name:'Purple',    dark:'#0e0a1f', sidebar:'#160f30',  light:'#faf5ff', lsidebar:'#f5efff', swatch:'#0e0a1f' },
  { name:'Ocean',     dark:'#020d1a', sidebar:'#041528',  light:'#f0f9ff', lsidebar:'#e8f5ff', swatch:'#020d1a' },
  { name:'Espresso',  dark:'#120d08', sidebar:'#1e150e',  light:'#fdf8f4', lsidebar:'#fef5ee', swatch:'#120d08' },
  { name:'Void',      dark:'#000000', sidebar:'#0d0d0d',  light:'#f8f8f8', lsidebar:'#ffffff', swatch:'#000000' },
  { name:'Crimson',   dark:'#1a0a0a', sidebar:'#2a1010',  light:'#fff5f5', lsidebar:'#fff0f0', swatch:'#1a0a0a' },
];

const FONT_SIZES = ['small','default','large'];
const RADIUS_PRESETS = ['none','small','default','large'];

const getSaved = (key, fallback) => {
  try { const v = localStorage.getItem(key); return v !== null ? JSON.parse(v) : fallback; }
  catch { return fallback; }
};

// Color helpers
const shadeColor = (hex, percent) => {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.min(255, (n >> 16) + percent);
  const g = Math.min(255, ((n >> 8) & 0xff) + percent);
  const b = Math.min(255, (n & 0xff) + percent);
  return '#' + ((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1);
};
const lightenColor = (hex) => {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.min(255, (n >> 16) + 200);
  const g = Math.min(255, ((n >> 8) & 0xff) + 200);
  const b = Math.min(255, (n & 0xff) + 200);
  return '#' + ((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1);
};

export const ThemeProvider = ({ children }) => {
  const [theme, setTheme]         = useState(() => localStorage.getItem('pf_theme') || 'dark');
  const [accentIdx, setAccentIdx] = useState(() => getSaved('pf_accent_idx', 0));
  const [customAccent, setCustomAccent] = useState(() => localStorage.getItem('pf_custom_accent') || '');
  const [bgIdx, setBgIdx]         = useState(() => getSaved('pf_bg_idx', 0));
  const [fontSize, setFontSize]   = useState(() => localStorage.getItem('pf_font_size') || 'default');
  const [radiusIdx, setRadiusIdx] = useState(() => getSaved('pf_radius_idx', 2));
  const [sidebarCompact, setSidebarCompact] = useState(() => getSaved('pf_sidebar_compact', false));
  const [customBgColor, setCustomBgColor] = useState(() => localStorage.getItem('pf_custom_bg') || '');

  const applyTheme = useCallback(() => {
    const root = document.documentElement;
    root.setAttribute('data-theme', theme);

    // Accent color
    const accent = customAccent || ACCENT_PRESETS[accentIdx].color;
    const accentHover = customAccent
      ? customAccent
      : ACCENT_PRESETS[accentIdx].hover;
    const accentDim = customAccent
      ? `${customAccent}22`
      : ACCENT_PRESETS[accentIdx].dim;

    root.style.setProperty('--accent', accent);
    root.style.setProperty('--accent-hover', accentHover);
    root.style.setProperty('--accent-dim', accentDim);

    // Background - apply for BOTH dark and light modes
    const bg = BG_PRESETS[bgIdx] || BG_PRESETS[0];
    const customBg = customBgColor || '';
    if (theme === 'dark') {
      root.style.setProperty('--bg-app',     customBg || bg.dark);
      root.style.setProperty('--bg-sidebar', customBg ? shadeColor(customBg, 10) : bg.sidebar);
    } else {
      root.style.setProperty('--bg-app',     customBg ? lightenColor(customBg) : bg.light);
      root.style.setProperty('--bg-sidebar', customBg ? '#ffffff' : bg.lsidebar);
    }

    // Font size
    const fontMap = { small:'13px', default:'14px', large:'16px' };
    root.style.setProperty('--base-font-size', fontMap[fontSize]);
    root.style.fontSize = fontMap[fontSize];

    // Border radius
    const radiusMap = { none:'0px', small:'4px', default:'10px', large:'16px' };
    root.style.setProperty('--radius', radiusMap[RADIUS_PRESETS[radiusIdx]]);
    root.style.setProperty('--radius-sm', radiusMap[RADIUS_PRESETS[Math.max(0,radiusIdx-1)]]);
  }, [theme, accentIdx, customAccent, bgIdx, customBgColor, fontSize, radiusIdx]);

  useEffect(() => {
    applyTheme();
    localStorage.setItem('pf_theme', theme);
    localStorage.setItem('pf_accent_idx', JSON.stringify(accentIdx));
    localStorage.setItem('pf_custom_accent', customAccent);
    localStorage.setItem('pf_bg_idx', JSON.stringify(bgIdx));
    localStorage.setItem('pf_font_size', fontSize);
    localStorage.setItem('pf_radius_idx', JSON.stringify(radiusIdx));
    localStorage.setItem('pf_sidebar_compact', JSON.stringify(sidebarCompact));
    localStorage.setItem('pf_custom_bg', customBgColor);
  }, [applyTheme, theme, accentIdx, customAccent, bgIdx, customBgColor, fontSize, radiusIdx, sidebarCompact]);

  const toggleTheme = () => setTheme(t => t === 'dark' ? 'light' : 'dark');
  const setAccentPreset = (idx) => { setAccentIdx(idx); setCustomAccent(''); };

  return (
    <ThemeContext.Provider value={{
      theme, toggleTheme, isDark: theme === 'dark',
      accentIdx, setAccentPreset,
      customAccent, setCustomAccent,
      bgIdx, setBgIdx,
      customBgColor, setCustomBgColor,
      fontSize, setFontSize,
      radiusIdx, setRadiusIdx,
      sidebarCompact, setSidebarCompact,
      ACCENT_PRESETS, BG_PRESETS, FONT_SIZES, RADIUS_PRESETS,
      currentAccent: customAccent || ACCENT_PRESETS[accentIdx].color,
    }}>
      {children}
    </ThemeContext.Provider>
  );
};

export const useTheme = () => useContext(ThemeContext);
