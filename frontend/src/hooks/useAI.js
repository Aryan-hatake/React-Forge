import { useState, useRef, useCallback } from 'react';
import { invokeAI } from '../api/sandboxApi';

/**
 * Manages AI chat state and SSE streaming.
 */
export function useAI(sandboxId, onFilesUpdated) {
  const [messages, setMessages] = useState([
    {
      id: 'welcome',
      role: 'assistant',
      content: 'Hello! I\'m your AI coding assistant. I can help you build React components, fix bugs, optimize code, or create entire features. Just describe what you want!',
      timestamp: new Date(),
    }
  ]);
  const [streamLog, setStreamLog] = useState([]);
  const [isStreaming, setIsStreaming] = useState(false);
  const [input, setInput] = useState('');
  const abortRef = useRef(null);

  const sendMessage = useCallback(async (prompt) => {
    if (!prompt.trim() || !sandboxId || isStreaming) return;

    const userMsg = {
      id: Date.now().toString(),
      role: 'user',
      content: prompt,
      timestamp: new Date(),
    };

    setMessages(prev => [...prev, userMsg]);
    setStreamLog([]);
    setIsStreaming(true);
    setInput('');

    const aiMsgId = (Date.now() + 1).toString();
    const aiMsg = {
      id: aiMsgId,
      role: 'assistant',
      content: '',
      isStreaming: true,
      timestamp: new Date(),
    };
    setMessages(prev => [...prev, aiMsg]);

    let filesWereUpdated = false;

    abortRef.current = invokeAI(
      prompt,
      sandboxId,
      (chunk) => {
        const text = chunk.trim();
        if (!text) return;

        setStreamLog(prev => [...prev, { text, time: new Date() }]);

        // Detect file updates in stream
        if (text.includes('files updated:') || text.includes('updating file')) {
          filesWereUpdated = true;
        }

        // Update streaming AI message with log lines
        setMessages(prev => prev.map(m =>
          m.id === aiMsgId
            ? { ...m, content: m.content + (m.content ? '\n' : '') + text }
            : m
        ));
      },
      () => {
        // Stream done
        setIsStreaming(false);
        setMessages(prev => prev.map(m =>
          m.id === aiMsgId ? { ...m, isStreaming: false } : m
        ));
        if (filesWereUpdated) {
          onFilesUpdated?.();
        }
        abortRef.current = null;
      }
    );
  }, [sandboxId, isStreaming, onFilesUpdated]);

  const cancelStream = useCallback(() => {
    abortRef.current?.abort();
    setIsStreaming(false);
    setMessages(prev => prev.map(m =>
      m.isStreaming ? { ...m, isStreaming: false, content: m.content + '\n[Cancelled]' } : m
    ));
  }, []);

  const quickAction = useCallback((action) => {
    sendMessage(action);
  }, [sendMessage]);

  return {
    messages,
    streamLog,
    isStreaming,
    input,
    setInput,
    sendMessage,
    cancelStream,
    quickAction,
  };
}
