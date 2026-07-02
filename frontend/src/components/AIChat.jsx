import React, { useRef, useEffect, useState } from 'react';
import { useSelector, useDispatch } from 'react-redux';
import {
  sendMessageThunk,
  cancelStream,
  setInput,
  selectMessages,
  selectStreamLog,
  selectIsStreaming,
  selectAIInput,
} from '../store/aiSlice';
import { fetchFileListThunk } from '../store/fileTreeSlice';
import { selectAgentUrl, selectSandboxId } from '../store/sandboxSlice';

const QUICK_ACTIONS = [
  'Fix this error',
  'Optimize performance',
  'Add TypeScript types',
  'Write unit tests',
  'Refactor this code',
  'Add dark mode',
];

function formatTime(dateStr) {
  const date = typeof dateStr === 'string' ? new Date(dateStr) : dateStr;
  return date.toLocaleTimeString('en-US', { hour12: false, hour: '2-digit', minute: '2-digit' });
}

function MessageBubble({ msg }) {
  const isUser = msg.role === 'user';

  return (
    <div style={{
      display: 'flex',
      flexDirection: isUser ? 'row-reverse' : 'row',
      gap: '10px',
      alignItems: 'flex-start',
    }}>
      {!isUser && (
        <div style={{
          width: '26px',
          height: '26px',
          borderRadius: '50%',
          backgroundColor: 'var(--color-secondary-container)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          flexShrink: 0,
          marginTop: '2px',
        }}>
          <span className="material-symbols-outlined" style={{
            fontSize: '14px',
            color: 'var(--color-on-secondary-container)',
            fontVariationSettings: "'FILL' 1",
          }}>bolt</span>
        </div>
      )}

      <div style={{
        maxWidth: '85%',
        display: 'flex',
        flexDirection: 'column',
        gap: '4px',
        alignItems: isUser ? 'flex-end' : 'flex-start',
      }}>
        <div style={{
          backgroundColor: isUser
            ? 'rgba(29, 226, 150, 0.1)'
            : 'rgba(0, 80, 191, 0.1)',
          border: `1px solid ${isUser ? 'rgba(29, 226, 150, 0.2)' : 'rgba(0, 80, 191, 0.2)'}`,
          borderRadius: isUser ? '16px 16px 4px 16px' : '16px 16px 16px 4px',
          padding: '10px 14px',
          fontSize: '12px',
          color: 'var(--color-on-surface)',
          lineHeight: 1.6,
          whiteSpace: 'pre-wrap',
          wordBreak: 'break-word',
          position: 'relative',
        }}>
          {msg.content || (msg.isStreaming ? (
            <span style={{ display: 'flex', alignItems: 'center', gap: '6px', color: 'var(--color-on-surface-variant)' }}>
              <span style={{ display: 'flex', gap: '3px' }}>
                {[0, 0.2, 0.4].map((delay, i) => (
                  <span key={i} style={{
                    width: '4px',
                    height: '4px',
                    borderRadius: '50%',
                    backgroundColor: 'var(--color-primary-fixed)',
                    animation: `cursor-blink 1s ${delay}s infinite`,
                    display: 'inline-block',
                  }} />
                ))}
              </span>
              Working...
            </span>
          ) : '')}
          {msg.isStreaming && msg.content && (
            <span className="terminal-cursor" style={{ marginLeft: '2px' }} />
          )}
        </div>
        <span style={{
          fontSize: '10px',
          color: 'var(--color-on-surface-variant)',
          opacity: 0.5,
        }}>
          {formatTime(msg.timestamp)}
        </span>
      </div>
    </div>
  );
}

export default function AIChat({ onFilesUpdated }) {
  const dispatch = useDispatch();
  const messagesEndRef = useRef(null);
  const textareaRef = useRef(null);

  // Local ephemeral UI state (not worth putting in Redux)
  const [showQuickActions, setShowQuickActions] = useState(true);

  // ── Redux state ──
  const sandboxId = useSelector(selectSandboxId);
  const messages = useSelector(selectMessages);
  const streamLog = useSelector(selectStreamLog);
  const isStreaming = useSelector(selectIsStreaming);
  const input = useSelector(selectAIInput);
  const agentUrl = useSelector(selectAgentUrl);

  // Auto-scroll on new messages
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const handleSend = async (prompt) => {
    if (!prompt.trim() || !sandboxId || isStreaming) return;
    setShowQuickActions(false);
    const result = await dispatch(sendMessageThunk({ prompt, sandboxId }));
    // If the AI updated files, refresh the file tree
    if (result?.payload?.filesWereUpdated && agentUrl) {
      dispatch(fetchFileListThunk(agentUrl));
    }
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      if (input.trim()) {
        handleSend(input);
      }
    }
  };

  const handleQuickAction = (action) => {
    handleSend(action);
  };

  const handleCancel = () => {
    dispatch(cancelStream());
  };

  return (
    <div style={{
      display: 'flex',
      flexDirection: 'column',
      height: '100%',
      backgroundColor: 'var(--color-surface-low)',
    }}>
      {/* Header */}
      <div style={{
        padding: '12px 16px',
        borderBottom: '1px solid var(--color-outline-variant)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        backgroundColor: 'var(--color-surface-container)',
        flexShrink: 0,
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <div style={{
            width: '8px',
            height: '8px',
            borderRadius: '50%',
            backgroundColor: 'var(--color-secondary)',
            boxShadow: '0 0 8px rgba(177, 197, 255, 0.6)',
          }} />
          <h3 style={{
            fontFamily: 'var(--font-sans)',
            fontSize: '13px',
            fontWeight: '600',
            color: 'var(--color-primary)',
          }}>AI Assistant</h3>
          {isStreaming && (
            <span style={{
              fontSize: '10px',
              color: 'var(--color-primary-fixed)',
              backgroundColor: 'rgba(29, 226, 150, 0.1)',
              border: '1px solid rgba(29, 226, 150, 0.2)',
              padding: '2px 8px',
              borderRadius: '10px',
              letterSpacing: '0.5px',
            }}>WORKING</span>
          )}
        </div>
        {isStreaming ? (
          <button
            onClick={handleCancel}
            title="Cancel"
            style={{
              color: 'var(--color-error)',
              display: 'flex',
              alignItems: 'center',
              gap: '4px',
              fontSize: '11px',
            }}
          >
            <span className="material-symbols-outlined" style={{ fontSize: '16px' }}>stop_circle</span>
            Stop
          </button>
        ) : (
          <button
            title="Clear chat"
            style={{ color: 'var(--color-on-surface-variant)' }}
            onMouseEnter={e => e.currentTarget.style.color = 'var(--color-on-surface)'}
            onMouseLeave={e => e.currentTarget.style.color = 'var(--color-on-surface-variant)'}
          >
            <span className="material-symbols-outlined" style={{ fontSize: '18px' }}>more_vert</span>
          </button>
        )}
      </div>

      {/* Messages */}
      <div style={{
        flex: 1,
        overflowY: 'auto',
        padding: '16px',
        display: 'flex',
        flexDirection: 'column',
        gap: '16px',
      }} className="no-scrollbar">
        {messages.map(msg => (
          <MessageBubble key={msg.id} msg={msg} />
        ))}

        {/* Stream Log */}
        {isStreaming && streamLog.length > 0 && (
          <div style={{
            backgroundColor: 'rgba(0, 0, 0, 0.3)',
            border: '1px solid var(--color-outline-variant)',
            borderRadius: '8px',
            padding: '10px',
            fontSize: '11px',
            fontFamily: 'var(--font-mono)',
            color: 'var(--color-on-surface-variant)',
            maxHeight: '120px',
            overflowY: 'auto',
          }} className="no-scrollbar">
            {streamLog.slice(-8).map((log, i) => (
              <div key={i} style={{
                display: 'flex',
                gap: '8px',
                marginBottom: '2px',
                color: log.text.includes('updated') || log.text.includes('created')
                  ? 'var(--color-primary-fixed)'
                  : log.text.includes('error') || log.text.includes('failed')
                    ? 'var(--color-error)'
                    : 'var(--color-on-surface-variant)',
              }}>
                <span style={{ opacity: 0.4, flexShrink: 0 }}>
                  {formatTime(log.time)}
                </span>
                <span>{log.text}</span>
              </div>
            ))}
          </div>
        )}

        <div ref={messagesEndRef} />
      </div>

      {/* Input Area */}
      <div style={{
        padding: '12px 16px',
        backgroundColor: 'var(--color-surface-container)',
        borderTop: '1px solid var(--color-outline-variant)',
        flexShrink: 0,
      }}>
        {/* Quick Actions */}
        {showQuickActions && (
          <div style={{
            display: 'flex',
            flexWrap: 'wrap',
            gap: '6px',
            marginBottom: '10px',
          }}>
            {QUICK_ACTIONS.slice(0, 4).map(action => (
              <button
                key={action}
                onClick={() => handleQuickAction(action)}
                style={{
                  backgroundColor: 'var(--color-background)',
                  border: '1px solid rgba(177, 197, 255, 0.3)',
                  color: 'var(--color-secondary)',
                  fontSize: '10px',
                  padding: '4px 10px',
                  borderRadius: '20px',
                  fontFamily: 'var(--font-sans)',
                }}
                onMouseEnter={e => e.currentTarget.style.backgroundColor = 'rgba(177, 197, 255, 0.1)'}
                onMouseLeave={e => e.currentTarget.style.backgroundColor = 'var(--color-background)'}
              >
                {action}
              </button>
            ))}
          </div>
        )}

        {/* Text Input */}
        <div style={{ position: 'relative' }}>
          <textarea
            ref={textareaRef}
            id="ai-chat-input"
            value={input}
            onChange={e => dispatch(setInput(e.target.value))}
            onKeyDown={handleKeyDown}
            placeholder="Ask AI to build something... (Enter to send)"
            disabled={isStreaming}
            rows={2}
            style={{
              width: '100%',
              backgroundColor: 'var(--color-surface-lowest)',
              border: '1px solid var(--color-outline-variant)',
              borderRadius: '12px',
              padding: '10px 48px 10px 14px',
              color: 'var(--color-on-surface)',
              fontSize: '12px',
              resize: 'none',
              fontFamily: 'var(--font-sans)',
              lineHeight: 1.5,
              transition: 'border-color 0.15s',
              opacity: isStreaming ? 0.6 : 1,
            }}
            onFocus={e => e.target.style.borderColor = 'rgba(177, 197, 255, 0.5)'}
            onBlur={e => e.target.style.borderColor = 'var(--color-outline-variant)'}
          />
          <button
            onClick={() => handleSend(input)}
            disabled={!input.trim() || isStreaming}
            style={{
              position: 'absolute',
              right: '8px',
              top: '50%',
              transform: 'translateY(-50%)',
              width: '32px',
              height: '32px',
              backgroundColor: input.trim() && !isStreaming
                ? 'var(--color-secondary)'
                : 'var(--color-surface-highest)',
              color: input.trim() && !isStreaming
                ? 'var(--color-on-primary)'
                : 'var(--color-on-surface-variant)',
              borderRadius: '8px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              transition: 'background-color 0.15s',
              opacity: isStreaming ? 0.5 : 1,
            }}
          >
            <span className="material-symbols-outlined" style={{ fontSize: '16px' }}>send</span>
          </button>
        </div>
        <p style={{
          fontSize: '10px',
          color: 'var(--color-on-surface-variant)',
          opacity: 0.4,
          marginTop: '6px',
          textAlign: 'center',
        }}>
          Shift+Enter for new line • AI will modify your project files
        </p>
      </div>
    </div>
  );
}
