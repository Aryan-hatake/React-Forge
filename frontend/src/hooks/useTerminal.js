import { useEffect, useRef, useCallback } from 'react';
import { io } from 'socket.io-client';
import { useSelector } from 'react-redux';
/**
 * Manages Socket.IO terminal connection for a sandbox agent.
 * Integrates with xterm.js terminal instance.
*/

export function useTerminal(agentUrl, terminalRef) {
  const socketRef = useRef(null);
  const isConnectedRef = useRef(false);

  const podIsActive = useSelector((state) => state.sandbox.podIsActive)
  const connect = useCallback(() => {
    if (!agentUrl || !terminalRef?.current) return;

    // Disconnect any existing connection
    if (socketRef.current) {
       socketRef.current.disconnect();
       socketRef.current.removeAllListeners(); 
    }

    const socket = io(`http://${agentUrl}`, {
      transports: ['websocket'],
      reconnection: true,
      reconnectionAttempts: 5,
      reconnectionDelay: 1000,
    });

    socketRef.current = socket;

    console.log(socketRef.current)
    socket.on('connect', () => {
      console.log("connecteddd")
      isConnectedRef.current = true;
      terminalRef.current?.write('\r\n\x1b[32m✓ Terminal connected\x1b[0m\r\n');
    });

    socket.on('disconnect', () => {
      isConnectedRef.current = false;
      terminalRef.current?.write('\r\n\x1b[33m⚠ Terminal disconnected\x1b[0m\r\n');
    });

    socket.on('connect_error', (err) => {
      terminalRef.current?.write(`\r\n\x1b[31m✗ Connection error: ${err.message}\x1b[0m\r\n`);
    });

    socket.on('terminal-output', (data) => {
      if (terminalRef.current) {
        terminalRef.current.write(data);
      }
    });
  },[agentUrl,terminalRef]);

  const sendInput = (data) => {
    if (socketRef.current && isConnectedRef.current) {
      socketRef.current.emit('terminal-input', data);
    }
  };

  useEffect(() => {
    console.log("pod", podIsActive)
    if (agentUrl && podIsActive) {
      connect();
    }
    return () => {
      socketRef.current?.removeAllListeners();
      socketRef.current?.disconnect();
      socketRef.current = null;
    };
  }, [agentUrl, connect, podIsActive]);

  return { sendInput, connect, socket: socketRef };
}
