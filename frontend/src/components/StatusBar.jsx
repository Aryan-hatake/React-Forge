import React from 'react';

export default function StatusBar({ activeFile, isLive, errorCount, cursorLine, cursorCol }) {
  return (
    <footer style={{
      height: '24px',
      width: '100%',
      padding: '0 16px',
      backgroundColor: 'var(--color-surface-dim)',
      borderTop: '1px solid var(--color-outline-variant)',
      display: 'flex',
      justifyContent: 'space-between',
      alignItems: 'center',
      flexShrink: 0,
    }}>
      <div style={{
        display: 'flex',
        alignItems: 'center',
        gap: '16px',
        fontSize: '10px',
        fontFamily: 'var(--font-mono)',
        color: 'var(--color-on-surface-variant)',
        opacity: 0.6,
      }}>
        <span style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
          <span className="material-symbols-outlined" style={{ fontSize: '12px' }}>
            {isLive ? 'sync' : 'sync_disabled'}
          </span>
          {isLive ? 'LIVE SYNC' : 'OFFLINE'}
        </span>
        <span style={{
          color: errorCount > 0 ? 'var(--color-error)' : 'inherit',
        }}>
          {errorCount} ERRORS
        </span>
        {activeFile && (
          <span style={{ opacity: 0.7, maxWidth: '200px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            {activeFile.replace(/^\//, '')}
          </span>
        )}
      </div>

      <div style={{
        display: 'flex',
        alignItems: 'center',
        gap: '12px',
        fontSize: '10px',
        fontFamily: 'var(--font-mono)',
        color: 'var(--color-on-surface-variant)',
        opacity: 0.6,
      }}>
        <span>UTF-8</span>
        {cursorLine && (
          <span>Ln {cursorLine}, Col {cursorCol || 1}</span>
        )}
      </div>
    </footer>
  );
}
