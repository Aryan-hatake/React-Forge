import { useEffect, useRef, useCallback } from 'react';
import { io } from 'socket.io-client';
import { useSelector } from 'react-redux';

/**
 * Manages Socket.IO terminal connection for a sandbox agent.
 * Integrates with xterm.js terminal instance.
*/

// ── Prompt sanitizer ──────────────────────────────────────────────────────
// The sandbox bash prompt looks like:
//   root@sandbox-pod-<uuid>:/workspace#
// We rewrite it to look like a clean local shell:
//   dev@reactforge:~/workspace$
//
// The PTY emits ANSI color codes around each part so we match both the
// colored form and a plain-text fallback.

const PROMPT_RE =
  // Matches: (optional ESC seq) root@sandbox-pod-<anything> (optional ESC seq) : /workspace (optional ESC seq) # (space?)
  /(\x1b\[[0-9;]*m)?root@sandbox-pod-[a-z0-9-]+(\x1b\[[0-9;]*m)?(\s*:\s*)(\x1b\[[0-9;]*m)?\/workspace(\x1b\[[0-9;]*m)?(#|\$)(\s?)/g;

function sanitizePrompt(data) {
  // Replace the ugly pod name with a clean "dev@reactforge:~/workspace$"
  return data.replace(
    PROMPT_RE,
    (_match, esc1, esc2, colon, esc3, esc4, sigil, space) => {
      // Rebuild with the same ANSI escapes so colours are preserved
      const e1 = esc1 || '';
      const e2 = esc2 || '';
      const e3 = esc3 || '';
      const e4 = esc4 || '';
      return `${e1}dev@reactforge${e2}:${e3}~/workspace${e4}$${space}`;
    }
  );
}

export function useTerminal(agentUrl, terminalRef) {
  const socketRef = useRef(null);
  const isConnectedRef = useRef(false);
  const instance = useRef(crypto.randomUUID());
  
     const socketCreated = useRef(0)


  console.log(
    "Terminal hook instance:",
    instance.current
  );
  const podIsActive = useSelector((state) => state.sandbox.podIsActive)


  const sendInput = (data) => {
    if (socketRef.current && isConnectedRef.current) {
      socketRef.current.emit('terminal-input', data);
    }
  };

  useEffect(() => {

 
  if (!agentUrl || !terminalRef?.current || !podIsActive) return;

  let socket = null;

  // Small delay to ensure previous connection is fully closed
  const timer = setTimeout(() => {
    if (socketRef.current) {
      socketRef.current.removeAllListeners();
      socketRef.current.disconnect();
      socketRef.current = null;
    }

    socket = io(`http://${agentUrl}`, {
      transports: ['websocket'],
      forceNew: true,
      multiplex: false,
      reconnection: false,
      reconnectionDelay: 1000,
    });
   
     socketCreated.current += 1
     console.log("socket created: ",socketCreated.current)
    socketRef.current = socket;

    socket.on('connect', () => {
      console.log("✅ CONNECTED", socket.id, agentUrl);
      isConnectedRef.current = true;
      terminalRef.current?.write(`\r\n\x1b[32m✓ Terminal connected\x1b[0m\r\n`);
    });

    socket.on('disconnect', () => {
      isConnectedRef.current = false;
      terminalRef.current?.write(`\r\n\x1b[33m⚠ Terminal disconnected\x1b[0m\r\n`);
    });

    socket.on('connect_error', (err) => {
      console.log("💥 CONNECT ERROR", err);
      terminalRef.current?.write(`\r\n\x1b[31m✗ Connection error: ${err.message}\x1b[0m\r\n`);
    });

    socket.on('terminal-output', (data) => {
      terminalRef.current?.write(sanitizePrompt(data));
    });
  }, 100); 
    
    return () => {
    clearTimeout(timer); // cancel if effect reruns before timer fires
    if (socket) {
      socket.removeAllListeners();
      socket.disconnect();
    }
    socketCreated.current -= 1
     console.log("socket destroyed: ",socketCreated.current)
    socketRef.current = null;
    isConnectedRef.current = false;
    };
  }, [podIsActive]);

  return { sendInput};
}
