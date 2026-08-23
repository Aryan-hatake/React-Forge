import React, { useState, useRef, useEffect } from 'react';
import { useSelector } from 'react-redux';
export default function Preview({ previewUrl }) {
  const [mobileView, setMobileView] = useState(false);
  const iframeRef = useRef(null);

  const fullUrl = previewUrl ? `https://${previewUrl}/` : null;

  const refresh = () => {
    if (iframeRef.current) {
      iframeRef.current.src = iframeRef.current.src;
    }
  };

  // Listen for the global refresh-preview event (fired after file writes)
  useEffect(() => {
    window.addEventListener('refresh-preview', refresh);
    return () => window.removeEventListener('refresh-preview', refresh);
  }, []);

  const isPodActive = useSelector((state) => state.sandbox.podIsActive);

  return (
    <div style={{
      flex: 1,
      display: 'flex',
      flexDirection: 'column',
      overflow: 'hidden',
      backgroundColor: 'var(--color-background)',
    }}>
      {/* Browser Chrome Bar */}
      <div style={{
        padding: '8px 12px',
        backgroundColor: 'var(--color-surface-container)',
        borderBottom: '1px solid var(--color-outline-variant)',
        display: 'flex',
        alignItems: 'center',
        gap: '12px',
        flexShrink: 0,
      }}>
        {/* Traffic Lights */}
        <div style={{ display: 'flex', gap: '6px' }}>
          <div style={{
            width: '10px',
            height: '10px',
            borderRadius: '50%',
            backgroundColor: 'rgba(255, 180, 171, 0.4)',
          }} />
          <div style={{
            width: '10px',
            height: '10px',
            borderRadius: '50%',
            backgroundColor: 'rgba(255, 225, 115, 0.4)',
          }} />
          <div style={{
            width: '10px',
            height: '10px',
            borderRadius: '50%',
            backgroundColor: 'rgba(29, 226, 150, 0.4)',
            ...(previewUrl ? { backgroundColor: 'rgba(29, 226, 150, 0.8)' } : {}),
          }} className={previewUrl ? 'glow-dot' : ''} />
        </div>

        {/* Address Bar */}
        <div style={{
          flex: 1,
          backgroundColor: 'var(--color-background)',
          border: '1px solid var(--color-outline-variant)',
          borderRadius: '6px',
          padding: '4px 12px',
          display: 'flex',
          alignItems: 'center',
          gap: '8px',
          fontSize: '12px',
          fontFamily: 'var(--font-mono)',
          color: 'var(--color-on-surface-variant)',
        }}>
          <span className="material-symbols-outlined" style={{ fontSize: '14px' }}>
            {previewUrl ? 'lock' : 'public_off'}
          </span>
          {fullUrl || 'Waiting for sandbox...'}
        </div>

        {/* Controls */}
        <div style={{ display: 'flex', gap: '4px' }}>
          <button
            title="Refresh"
            onClick={refresh}
            style={{ color: 'var(--color-on-surface-variant)', padding: '4px' }}
            onMouseEnter={e => e.currentTarget.style.color = 'var(--color-on-surface)'}
            onMouseLeave={e => e.currentTarget.style.color = 'var(--color-on-surface-variant)'}
          >
            <span className="material-symbols-outlined" style={{ fontSize: '18px' }}>refresh</span>
          </button>
          <button
            title="Toggle Mobile View"
            onClick={() => setMobileView(v => !v)}
            style={{
              color: mobileView ? 'var(--color-primary-fixed)' : 'var(--color-on-surface-variant)',
              padding: '4px',
            }}
            onMouseEnter={e => { if (!mobileView) e.currentTarget.style.color = 'var(--color-on-surface)'; }}
            onMouseLeave={e => { if (!mobileView) e.currentTarget.style.color = 'var(--color-on-surface-variant)'; }}
          >
            <span className="material-symbols-outlined" style={{ fontSize: '18px' }}>smartphone</span>
          </button>
        </div>
      </div>

      {/* Preview Frame Area */}
      <div style={{
        flex: 1,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        overflow: 'hidden',
        backgroundColor: isPodActive ? '#ffffff' : 'var(--color-surface-lowest)',
      }}>
        {!isPodActive ? (
          /* Loading Animation */
          <div style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: '20px',
            color: 'var(--color-on-surface-variant)',
          }}>
            <div style={{ position: 'relative', width: '56px', height: '56px' }}>
              <div style={{
                position: 'absolute',
                inset: 0,
                borderRadius: '50%',
                border: '3px solid var(--color-outline-variant)',
                borderTopColor: 'var(--color-primary)',
                animation: 'spin 1s linear infinite',
              }} />
              <div style={{
                position: 'absolute',
                inset: '10px',
                borderRadius: '50%',
                border: '3px solid transparent',
                borderTopColor: 'var(--color-secondary)',
                animation: 'spin 0.75s linear infinite reverse',
              }} />
            </div>
            <div style={{ textAlign: 'center' }}>
              <p style={{ fontSize: '14px', fontWeight: 500, marginBottom: '4px', color: 'var(--color-on-surface)' }}>
                Starting Sandbox...
              </p>
              <p style={{ fontSize: '12px', opacity: 0.5 }}>
                Preview will appear once the pod is active
              </p>
            </div>
            <style>{`
              @keyframes spin {
                to { transform: rotate(360deg); }
              }
            `}</style>
          </div>
        ) : mobileView ? (
          <div style={{
            width: '390px',
            height: '844px',
            maxHeight: '100%',
            border: '2px solid var(--color-outline-variant)',
            borderRadius: '32px',
            overflow: 'hidden',
            boxShadow: '0 0 40px rgba(0,0,0,0.5)',
          }}>
            <iframe
              ref={iframeRef}
              src={fullUrl}
              style={{ width: '100%', height: '100%', border: 'none' }}
              title="Sandbox Preview (Mobile)"
            />
          </div>
        ) : (
          <iframe
            ref={iframeRef}
            src={fullUrl}
            style={{ width: '100%', height: '100%', border: 'none' }}
            title="Sandbox Preview"
          />
        )}
      </div>
    </div>
  );
}
