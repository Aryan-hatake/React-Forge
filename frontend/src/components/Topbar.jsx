import React from 'react';
import { useSelector } from 'react-redux';
import { selectAvatar } from '../store/sandboxSlice';

const LANG_ICONS = {
  jsx: 'javascript',
  tsx: 'javascript',
  js: 'javascript',
  ts: 'javascript',
  css: 'css',
  html: 'html',
  json: 'data_object',
  md: 'description',
  svg: 'image',
  png: 'image',
  jpg: 'image',
};

function getIcon(filename) {
  const ext = filename?.split('.').pop()?.toLowerCase();
  return LANG_ICONS[ext] || 'description';
}

export default function Topbar({ openTabs, activeFile, onTabClick, onTabClose, onRun }) {
  const avatar = useSelector(selectAvatar);
  
  return (
    <header style={{
      height: '48px',
      width: '100%',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'space-between',
      padding: '0 16px',
      backgroundColor: 'var(--color-surface-container)',
      borderBottom: '1px solid var(--color-outline-variant)',
      zIndex: 50,
      flexShrink: 0,
    }}>
      {/* Left: Logo + Tabs */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '24px', overflow: 'hidden' }}>
        {/* Logo */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexShrink: 0 }}>
          <span className="material-symbols-outlined" style={{
            color: 'var(--color-primary-fixed)',
            fontSize: '22px',
            fontVariationSettings: "'FILL' 1",
          }}>dataset</span>
          <h1 style={{
            fontFamily: 'var(--font-display)',
            fontSize: '15px',
            color: 'var(--color-primary)',
            letterSpacing: '-0.5px',
            textTransform: 'uppercase',
          }}>ReactForge</h1>
        </div>

        {/* File Tabs */}
        <div style={{
          display: 'flex',
          alignItems: 'stretch',
          gap: '1px',
          overflow: 'hidden',
          height: '48px',
        }} className="no-scrollbar">
          {openTabs.map(tab => {
            const filename = tab.split('/').pop();
            const isActive = tab === activeFile;
            return (
              <div
                key={tab}
                onClick={() => onTabClick(tab)}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                  padding: '0 12px',
                  borderTop: isActive ? '2px solid var(--color-primary-fixed)' : '2px solid transparent',
                  backgroundColor: isActive ? 'var(--color-surface-highest)' : 'transparent',
                  color: isActive ? 'var(--color-primary)' : 'var(--color-on-surface-variant)',
                  fontSize: '12px',
                  fontFamily: 'var(--font-mono)',
                  cursor: 'pointer',
                  whiteSpace: 'nowrap',
                  transition: 'background-color 0.15s',
                }}
              >
                <span className="material-symbols-outlined" style={{ fontSize: '14px' }}>
                  {getIcon(filename)}
                </span>
                {filename}
                <button
                  onClick={(e) => { e.stopPropagation(); onTabClose(tab); }}
                  style={{
                    width: '16px',
                    height: '16px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    borderRadius: '3px',
                    opacity: 0.5,
                    fontSize: '10px',
                    color: 'inherit',
                  }}
                  onMouseEnter={e => e.currentTarget.style.opacity = '1'}
                  onMouseLeave={e => e.currentTarget.style.opacity = '0.5'}
                >
                  <span className="material-symbols-outlined" style={{ fontSize: '14px' }}>close</span>
                </button>
              </div>
            );
          })}
        </div>
      </div>

      {/* Right: Actions */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexShrink: 0 }}>
        <button
          id="run-btn"
          onClick={onRun}
          style={{
            backgroundColor: 'var(--color-primary-fixed)',
            color: 'var(--color-on-primary)',
            padding: '6px 16px',
            borderRadius: '8px',
            display: 'flex',
            alignItems: 'center',
            gap: '6px',
            fontSize: '11px',
            fontWeight: '600',
            letterSpacing: '0.5px',
            fontFamily: 'var(--font-sans)',
          }}
          onMouseEnter={e => e.currentTarget.style.opacity = '0.9'}
          onMouseLeave={e => e.currentTarget.style.opacity = '1'}
        >
          <span className="material-symbols-outlined" style={{
            fontSize: '16px',
            fontVariationSettings: "'FILL' 1",
          }}>play_arrow</span>
          RUN
        </button>

        <button
          title="Share"
          style={{ padding: '6px', color: 'var(--color-on-surface-variant)' }}
          onMouseEnter={e => e.currentTarget.style.color = 'var(--color-primary)'}
          onMouseLeave={e => e.currentTarget.style.color = 'var(--color-on-surface-variant)'}
        >
          <span className="material-symbols-outlined" style={{ fontSize: '20px' }}>share</span>
        </button>

        <button
          title="Settings"
          style={{ padding: '6px', color: 'var(--color-on-surface-variant)' }}
          onMouseEnter={e => e.currentTarget.style.color = 'var(--color-primary)'}
          onMouseLeave={e => e.currentTarget.style.color = 'var(--color-on-surface-variant)'}
        >
          <span className="material-symbols-outlined" style={{ fontSize: '20px' }}>settings</span>
        </button>

        <div
          title="Profile"
          style={{
            width: '32px',
            height: '32px',
            borderRadius: '50%',
      
            border: '2px solid var(--color-outline-variant)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            overflow: 'hidden',
            flexShrink: 0,
            cursor: 'pointer',
            transition: 'border-color 0.15s',
          }}
          onMouseEnter={e => e.currentTarget.style.borderColor = 'var(--color-primary-fixed)'}
          onMouseLeave={e => e.currentTarget.style.borderColor = 'var(--color-outline-variant)'}
        >
        
            <img
              src={avatar}
              alt="User avatar"
              style={{ width: '100%', height: '100%', objectFit: 'cover' }}
              onError={e => {
                // If image fails to load, fall back to the person icon
                e.currentTarget.style.display = 'none';
                e.currentTarget.nextSibling.style.display = 'flex';
              }}
            />
       
        </div>
      </div>
    </header>
  );
}
