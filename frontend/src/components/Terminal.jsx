import React, { useEffect, useRef } from 'react';
import { useSelector, useDispatch } from 'react-redux';
import { Terminal as XTerm } from 'xterm';
import { FitAddon } from 'xterm-addon-fit';
import 'xterm/css/xterm.css';
import { useTerminal } from '../hooks/useTerminal';
import { selectTerminalActiveTab, setTerminalActiveTab } from '../store/uiSlice';

export default function Terminal({ agentUrl }) {
  const dispatch       = useDispatch();
  const terminalElRef  = useRef(null);
  const xtermRef       = useRef(null);
  const fitAddonRef    = useRef(null);

  // ── Redux UI state ──
  const activeTab = useSelector(selectTerminalActiveTab);

  const { sendInput, connectionStatus, errorMessage, reconnect } = useTerminal(agentUrl, xtermRef);

  // ── Initialise xterm once ──
  useEffect(() => {
    if (!terminalElRef.current) return;
    if (xtermRef.current) return;

    const xterm = new XTerm({
      theme: {
        background: '#08100b',
        foreground: '#dce5dc',
        cursor: '#1de296',
        cursorAccent: '#08100b',
        selection: '#1de29630',
        black: '#0d1510',
        red: '#ffb4ab',
        green: '#1de296',
        yellow: '#ffe173',
        blue: '#b1c5ff',
        magenta: '#d9b4ff',
        cyan: '#4fffb0',
        white: '#dce5dc',
        brightBlack: '#3b4a40',
        brightRed: '#ff897d',
        brightGreen: '#4fffb0',
        brightYellow: '#ffd966',
        brightBlue: '#b1c5ff',
        brightMagenta: '#e9b4ff',
        brightCyan: '#7fffcf',
        brightWhite: '#ffffff',
      },
      fontFamily: "'JetBrains Mono', 'Fira Code', monospace",
      fontSize: 13,
      lineHeight: 1.7,
      letterSpacing: 0.3,
      cursorStyle: 'block',
      cursorBlink: true,
      scrollback: 3000,
      allowTransparency: true,
      cols: 220,
      rows: 24,
      wordSeparator: ' ()[]{}\'",`',
      convertEol: true,
    });

    const fitAddon = new FitAddon();
    fitAddonRef.current = fitAddon;
    xterm.loadAddon(fitAddon);
    xterm.open(terminalElRef.current);
    xtermRef.current = xterm;

    xterm.write('\x1b[32m ReactForge Terminal\x1b[0m\r\n');
    xterm.write('\x1b[90m Connecting to sandbox...\x1b[0m\r\n\r\n');

    xterm.onData((data) => sendInput(data));

    setTimeout(() => {
      try { fitAddon.fit(); } catch (e) { /* ignore */ }
    }, 100);

    const observer = new ResizeObserver(() => {
      try { fitAddonRef.current?.fit(); } catch (e) { /* ignore */ }
    });
    if (terminalElRef.current) observer.observe(terminalElRef.current);

    return () => {
      observer.disconnect();
      xterm.dispose();
      xtermRef.current = null;
    };
  }, []);

  // Re-fit when tab becomes visible
  useEffect(() => {
    if (activeTab === 'terminal') {
      setTimeout(() => {
        try { fitAddonRef.current?.fit(); } catch (e) { /* ignore */ }
      }, 50);
    }
  }, [activeTab]);

  const tabs = [
    { id: 'terminal', label: 'TERMINAL' },
    { id: 'console',  label: 'CONSOLE' },
    { id: 'logs',     label: 'LOGS'    },
  ];

  // ── Status indicator config ──
  const statusCfg = {
    idle:         { dot: '#475569', label: '',            pulse: false },
    connecting:   { dot: '#fbbf24', label: 'Connecting…', pulse: true  },
    connected:    { dot: '#34d399', label: 'Connected',   pulse: false },
    disconnected: { dot: '#f97316', label: 'Disconnected',pulse: false },
    error:        { dot: '#ff6b6b', label: 'Error',       pulse: false },
  };
  const cfg = statusCfg[connectionStatus] || statusCfg.idle;

  const isFailed = connectionStatus === 'disconnected' || connectionStatus === 'error';

  return (
    <div style={{
      flex: 1,
      display: 'flex',
      flexDirection: 'column',
      backgroundColor: 'var(--color-surface-lowest)',
      overflow: 'hidden',
    }}>
      {/* ── Tab Bar ── */}
      <div style={{
        display: 'flex',
        alignItems: 'center',
        backgroundColor: 'var(--color-surface-container)',
        borderBottom: '1px solid var(--color-outline-variant)',
        flexShrink: 0,
      }}>
        {/* Tabs */}
        <div style={{ display: 'flex', flex: 1 }}>
          {tabs.map(tab => (
            <button
              key={tab.id}
              onClick={() => dispatch(setTerminalActiveTab(tab.id))}
              style={{
                padding: '8px 16px',
                fontSize: '10px',
                fontWeight: '600',
                letterSpacing: '0.8px',
                fontFamily: 'var(--font-sans)',
                color: activeTab === tab.id ? 'var(--color-primary)' : 'var(--color-on-surface-variant)',
                borderBottom: activeTab === tab.id ? '2px solid var(--color-primary-fixed)' : '2px solid transparent',
                opacity: activeTab === tab.id ? 1 : 0.5,
                background: 'none',
                border: 'none',
                cursor: 'pointer',
              }}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Connection status pill + reconnect button */}
    
          <div style={{
            display: 'flex', alignItems: 'center', gap: '8px',
            paddingRight: '10px',
          }}>
            {/* Status dot + label */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
              <span style={{
                width: '6px', height: '6px', borderRadius: '50%',
                backgroundColor: cfg.dot,
                boxShadow: `0 0 6px ${cfg.dot}`,
                display: 'inline-block',
                animation: cfg.pulse ? 'cursor-blink 1s infinite' : 'none',
                flexShrink: 0,
              }} />
              <span style={{
                fontSize: '9px', fontFamily: 'var(--font-mono)',
                color: cfg.dot, fontWeight: 600, letterSpacing: '0.5px',
              }}>{cfg.label}</span>
            </div>

            {/* Reconnect button — shown at all times so user can reconnect on demand */}
            <button
              id="terminal-reconnect-btn"
              onClick={reconnect}
              title="Reconnect terminal"
              style={{
                display: 'flex', alignItems: 'center', gap: '4px',
                fontSize: '9px', fontFamily: 'var(--font-mono)',
                color: '#a78bfa',
                background: 'rgba(167,139,250,0.1)',
                border: '1px solid rgba(167,139,250,0.25)',
                borderRadius: '5px',
                padding: '3px 8px',
                cursor: 'pointer',
                transition: 'all 0.15s',
                fontWeight: 600, letterSpacing: '0.4px',
              }}
              onMouseEnter={e => {
                e.currentTarget.style.background = 'rgba(167,139,250,0.2)';
                e.currentTarget.style.borderColor = 'rgba(167,139,250,0.5)';
              }}
              onMouseLeave={e => {
                e.currentTarget.style.background = 'rgba(167,139,250,0.1)';
                e.currentTarget.style.borderColor = 'rgba(167,139,250,0.25)';
              }}
            >
              <span className="material-symbols-outlined" style={{ fontSize: '11px' }}>refresh</span>
              RECONNECT
            </button>
          </div>
        
      </div>

      {/* ── Terminal content ── */}
      <div style={{
        flex: 1,
        overflow: 'hidden',
        position: 'relative',
        display: activeTab === 'terminal' ? 'flex' : 'none',
        flexDirection: 'column',
      }}>
        {/* xterm canvas */}
        <div
          ref={terminalElRef}
          style={{ width: '100%', height: '100%', padding: '4px', boxSizing: 'border-box' }}
          className="xterm-container"
        />

        {/* ── Reconnect overlay (disconnected / error) ── */}
        {isFailed && (
          <div style={{
            position: 'absolute', inset: 0,
            display: 'flex', flexDirection: 'column',
            alignItems: 'center', justifyContent: 'center',
            gap: '14px',
            background: 'rgba(8,16,11,0.88)',
            backdropFilter: 'blur(6px)',
            zIndex: 5,
            animation: 'fadeIn 0.2s ease',
          }}>
            <style>{`@keyframes fadeIn { from { opacity:0 } to { opacity:1 } }`}</style>

            {/* Icon */}
            <div style={{
              width: '52px', height: '52px', borderRadius: '50%',
              background: connectionStatus === 'error'
                ? 'rgba(255,107,107,0.12)'
                : 'rgba(249,115,22,0.12)',
              border: `1px solid ${connectionStatus === 'error' ? 'rgba(255,107,107,0.3)' : 'rgba(249,115,22,0.3)'}`,
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              boxShadow: connectionStatus === 'error'
                ? '0 0 20px rgba(255,107,107,0.15)'
                : '0 0 20px rgba(249,115,22,0.15)',
            }}>
              <span className="material-symbols-outlined" style={{
                fontSize: '26px',
                color: connectionStatus === 'error' ? '#ff6b6b' : '#f97316',
                fontVariationSettings: "'FILL' 1",
              }}>
                {connectionStatus === 'error' ? 'wifi_off' : 'link_off'}
              </span>
            </div>

            {/* Text */}
            <div style={{ textAlign: 'center' }}>
              <div style={{
                fontSize: '13px', fontWeight: 700,
                color: connectionStatus === 'error' ? '#ff6b6b' : '#f97316',
                fontFamily: 'var(--font-sans)',
                marginBottom: '4px',
              }}>
                {connectionStatus === 'error' ? 'Connection Failed' : 'Terminal Disconnected'}
              </div>
              {errorMessage ? (
                <div style={{
                  fontSize: '11px', color: '#64748b',
                  fontFamily: 'var(--font-mono)',
                  maxWidth: '280px',
                }}>
                  {errorMessage}
                </div>
              ) : (
                <div style={{
                  fontSize: '11px', color: '#64748b',
                  fontFamily: 'var(--font-sans)',
                }}>
                  The sandbox terminal connection was lost.
                </div>
              )}
            </div>

            {/* Reconnect button */}
            <button
              id="terminal-reconnect-overlay-btn"
              onClick={reconnect}
              style={{
                display: 'flex', alignItems: 'center', gap: '8px',
                padding: '10px 22px',
                background: 'linear-gradient(135deg, #6366f1, #a78bfa)',
                border: 'none',
                borderRadius: '10px',
                color: '#fff',
                fontSize: '12px', fontWeight: 700,
                fontFamily: 'var(--font-sans)',
                cursor: 'pointer',
                boxShadow: '0 0 18px rgba(99,102,241,0.4)',
                transition: 'all 0.15s',
                letterSpacing: '0.2px',
              }}
              onMouseEnter={e => {
                e.currentTarget.style.boxShadow = '0 0 28px rgba(99,102,241,0.6)';
                e.currentTarget.style.transform = 'translateY(-1px)';
              }}
              onMouseLeave={e => {
                e.currentTarget.style.boxShadow = '0 0 18px rgba(99,102,241,0.4)';
                e.currentTarget.style.transform = 'translateY(0)';
              }}
            >
              <span className="material-symbols-outlined" style={{ fontSize: '16px', fontVariationSettings: "'FILL' 1" }}>
                refresh
              </span>
              Reconnect Terminal
            </button>

            {/* Hint */}
            <span style={{
              fontSize: '10px', color: '#334155',
              fontFamily: 'var(--font-sans)',
            }}>
              Check that your sandbox is still running
            </span>
          </div>
        )}

        {/* ── Connecting spinner overlay ── */}
        {connectionStatus === 'connecting' && (
          <div style={{
            position: 'absolute', bottom: '10px', right: '12px',
            display: 'flex', alignItems: 'center', gap: '6px',
            background: 'rgba(0,0,0,0.5)',
            borderRadius: '6px', padding: '4px 10px',
            backdropFilter: 'blur(4px)',
            border: '1px solid rgba(251,191,36,0.2)',
          }}>
            <span style={{
              width: '6px', height: '6px', borderRadius: '50%',
              background: '#fbbf24',
              animation: 'cursor-blink 0.8s infinite',
              display: 'inline-block',
            }} />
            <span style={{ fontSize: '10px', color: '#fbbf24', fontFamily: 'var(--font-mono)', fontWeight: 600 }}>
              Connecting…
            </span>
          </div>
        )}
      </div>

      {/* ── Console tab ── */}
      {activeTab === 'console' && (
        <div style={{
          flex: 1, padding: '16px',
          fontFamily: 'var(--font-mono)', fontSize: '12px',
          color: 'var(--color-on-surface-variant)',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          opacity: 0.5,
        }}>
          Console output will appear here
        </div>
      )}

      {/* ── Logs tab ── */}
      {activeTab === 'logs' && (
        <div style={{
          flex: 1, padding: '16px',
          fontFamily: 'var(--font-mono)', fontSize: '12px',
          color: 'var(--color-on-surface-variant)',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          opacity: 0.5,
        }}>
          Application logs will appear here
        </div>
      )}
    </div>
  );
}
