import { useEffect, useRef, useCallback, useState } from 'react';
import { io } from 'socket.io-client';
import { useSelector } from 'react-redux';

/**
 * Manages Socket.IO terminal connection for a sandbox agent.
 * Integrates with xterm.js terminal instance.
 *
 * Returns: { sendInput, connectionStatus, errorMessage, reconnect }
 *   connectionStatus: 'idle' | 'connecting' | 'connected' | 'disconnected' | 'error'
 */

// ── Prompt sanitizer ──────────────────────────────────────────────────────────
// The sandbox bash prompt looks like:  root@sandbox-pod-<uuid>:/workspace#
// We rewrite it to:                    dev@reactforge:~/workspace$
const PROMPT_RE =
  /(\x1b\[[0-9;]*m)?root@sandbox-pod-[a-z0-9-]+(\x1b\[[0-9;]*m)?(\s*:\s*)(\x1b\[[0-9;]*m)?\/workspace(\x1b\[[0-9;]*m)?(#|\$)(\s?)/g;


function sanitizePrompt(data) {
  return data.replace(
    PROMPT_RE,
    (_match, esc1, esc2, colon, esc3, esc4, sigil, space) => {
      const e1 = esc1 || '';
      const e2 = esc2 || '';
      const e3 = esc3 || '';
      const e4 = esc4 || '';
      return `${e1}dev@reactforge${e2}:${e3}~/workspace${e4}$${space}`;
    }
  );
}

export function useTerminal(agentUrl, terminalRef) {
  const socketRef       = useRef(null);
  const isConnectedRef  = useRef(false);
  const instance        = useRef(crypto.randomUUID());
  const socketCreated   = useRef(0);

  const [connectionStatus, setConnectionStatus] = useState('idle'); // 'idle'|'connecting'|'connected'|'disconnected'|'error'
  const [errorMessage, setErrorMessage]         = useState('');
  // Incrementing this triggers the useEffect to create a new socket (reconnect)
  const [reconnectKey, setReconnectKey]         = useState(0);

  const podIsActive = useSelector((state) => state.sandbox.podIsActive);

  const sendInput = useCallback((data) => {
    if (socketRef.current && isConnectedRef.current) {
      socketRef.current.emit('terminal-input', data);
    }
  }, []);

  /** Call this to manually reconnect after a failure. */
  const reconnect = useCallback(() => {
    setErrorMessage('');
    setConnectionStatus('connecting');
    setReconnectKey((k) => k + 1);
  }, []);

  useEffect(() => {
    if (!agentUrl || !terminalRef?.current || !podIsActive) return;

    setConnectionStatus('connecting');
    setErrorMessage('');

    let socket = null;

    const timer = setTimeout(() => {
      // Tear down any existing socket
      if (socketRef.current) {
        socketRef.current.removeAllListeners();
        socketRef.current.disconnect();
        socketRef.current = null;
      }

      socket = io(`https://${agentUrl}`, {
        transports: ['websocket'],
        forceNew: true,
        multiplex: false,
        reconnection: false,
      });

      socketCreated.current += 1;
      socketRef.current = socket;

      socket.on('connect', () => {
        isConnectedRef.current = true;
        setConnectionStatus('connected');
        setErrorMessage('');
        terminalRef.current?.write(`\r\n\x1b[32m✓ Terminal connected\x1b[0m\r\n`);
      });

      socket.on('disconnect', (reason) => {
        isConnectedRef.current = false;
        setConnectionStatus('disconnected');
        terminalRef.current?.write(`\r\n\x1b[33m⚠ Terminal disconnected (${reason})\x1b[0m\r\n`);
      });

      socket.on('connect_error', (err) => {
        isConnectedRef.current = false;
        setConnectionStatus('error');
        setErrorMessage(err.message || 'Connection failed');
        terminalRef.current?.write(`\r\n\x1b[31m✗ Connection error: ${err.message}\x1b[0m\r\n`);
      });

      socket.on('terminal-output', (data) => {
        terminalRef.current?.write(sanitizePrompt(data));
      });
    }, 100);

    return () => {
      clearTimeout(timer);
      if (socket) {
        socket.removeAllListeners();
        socket.disconnect();
      }
      socketCreated.current -= 1;
      socketRef.current = null;
      isConnectedRef.current = false;
    };
    // reconnectKey lets us force a new socket on demand
  }, [podIsActive, reconnectKey]); // eslint-disable-line react-hooks/exhaustive-deps

  return { sendInput, connectionStatus, errorMessage, reconnect };
}
