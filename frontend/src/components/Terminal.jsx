import React, { useEffect, useRef } from 'react';
import { useSelector, useDispatch } from 'react-redux';
import { Terminal as XTerm } from 'xterm';
import { FitAddon } from 'xterm-addon-fit';
import 'xterm/css/xterm.css';
import { useTerminal } from '../hooks/useTerminal';
import { selectTerminalActiveTab, setTerminalActiveTab } from '../store/uiSlice';

export default function Terminal({ agentUrl }) {
  const dispatch = useDispatch();
  const terminalElRef = useRef(null);
  const xtermRef = useRef(null);
  const fitAddonRef = useRef(null);



  // ── Redux UI state ──
  const activeTab = useSelector(selectTerminalActiveTab);

  const { sendInput } = useTerminal(agentUrl, xtermRef);



  useEffect(() => {
    if (!terminalElRef.current) return;
    if (xtermRef.current) return; // Already initialized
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
      fontFamily: "'JetBrains Mono', monospace",
      fontSize: 12,
      lineHeight: 1.5,
      cursorStyle: 'block',
      cursorBlink: true,
      scrollback: 1000,
      allowTransparency: true,
    });

    const fitAddon = new FitAddon();
    fitAddonRef.current = fitAddon;
    xterm.loadAddon(fitAddon);
    xterm.open(terminalElRef.current);

    xtermRef.current = xterm;

    // Initial message while connecting
    xterm.write('\x1b[32m ReactForge Terminal\x1b[0m\r\n');
    xterm.write('\x1b[90m Connecting to sandbox...\x1b[0m\r\n\r\n');

    // Handle user input
    xterm.onData((data) => {
      sendInput(data);
    });

    setTimeout(() => {
      try { fitAddon.fit(); } catch (e) { /* ignore */ }
    }, 100);

    const observer = new ResizeObserver(() => {
      try { fitAddonRef.current?.fit(); } catch (e) { /* ignore */ }
    });
    if (terminalElRef.current) {
      observer.observe(terminalElRef.current);
    }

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
    { id: 'console', label: 'CONSOLE' },
    { id: 'logs', label: 'LOGS' },
  ];

  return (
    <div style={{
      flex: 1,
      display: 'flex',
      flexDirection: 'column',
      backgroundColor: 'var(--color-surface-lowest)',
      overflow: 'hidden',
    }}>
      {/* Tab Bar */}
      <div style={{
        display: 'flex',
        backgroundColor: 'var(--color-surface-container)',
        borderBottom: '1px solid var(--color-outline-variant)',
        flexShrink: 0,
      }}>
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
            }}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Terminal Content */}
      <div style={{
        flex: 1,
        overflow: 'hidden',
        padding: '4px',
        display: activeTab === 'terminal' ? 'flex' : 'none',
      }}>
        <div
          ref={terminalElRef}
          style={{ width: '100%', height: '100%' }}
          className="xterm-container"
        />
      </div>

      {activeTab === 'console' && (
        <div style={{
          flex: 1,
          padding: '16px',
          fontFamily: 'var(--font-mono)',
          fontSize: '12px',
          color: 'var(--color-on-surface-variant)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          opacity: 0.5,
        }}>
          Console output will appear here
        </div>
      )}

      {activeTab === 'logs' && (
        <div style={{
          flex: 1,
          padding: '16px',
          fontFamily: 'var(--font-mono)',
          fontSize: '12px',
          color: 'var(--color-on-surface-variant)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          opacity: 0.5,
        }}>
          Application logs will appear here
        </div>
      )}
    </div>
  );
}
