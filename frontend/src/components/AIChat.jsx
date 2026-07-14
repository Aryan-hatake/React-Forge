import React, { useRef, useEffect, useState, useCallback } from 'react';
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

// ─── Quick Actions ────────────────────────────────────────────────────────────
const QUICK_ACTIONS = [
  { label: 'Fix this error', icon: 'bug_report' },
  { label: 'Optimize performance', icon: 'speed' },
  { label: 'Add TypeScript types', icon: 'code' },
  { label: 'Write unit tests', icon: 'science' },
];

// ─── Helpers ──────────────────────────────────────────────────────────────────
function formatTime(dateStr) {
  const date = typeof dateStr === 'string' ? new Date(dateStr) : dateStr;
  return date.toLocaleTimeString('en-US', { hour12: false, hour: '2-digit', minute: '2-digit' });
}

function classifyLog(text) {
  const t = text.toLowerCase();
  if (t.includes('error') || t.includes('failed') || t.includes('exception'))
    return { icon: 'error', color: '#ff6b6b', bg: 'rgba(255,107,107,0.08)' };
  if (t.includes('updated') || t.includes('created') || t.includes('writing') || t.includes('saved'))
    return { icon: 'edit_document', color: '#4ade80', bg: 'rgba(74,222,128,0.08)' };
  if (t.includes('running') || t.includes('executing') || t.includes('tool'))
    return { icon: 'terminal', color: '#a78bfa', bg: 'rgba(167,139,250,0.08)' };
  if (t.includes('reading') || t.includes('fetching') || t.includes('loading'))
    return { icon: 'search', color: '#60a5fa', bg: 'rgba(96,165,250,0.08)' };
  if (t.includes('done') || t.includes('complete') || t.includes('success') || t.includes('finished'))
    return { icon: 'check_circle', color: '#34d399', bg: 'rgba(52,211,153,0.08)' };
  return { icon: 'info', color: '#94a3b8', bg: 'rgba(148,163,184,0.06)' };
}

// ─── Code Block with Copy Button ─────────────────────────────────────────────
function CodeBlock({ code, lang }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = useCallback(() => {
    navigator.clipboard.writeText(code).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  }, [code]);

  return (
    <div style={{
      position: 'relative',
      margin: '8px 0',
      borderRadius: '8px',
      overflow: 'hidden',
      border: '1px solid rgba(148,163,184,0.15)',
      background: 'rgba(0,0,0,0.4)',
    }}>
      <div style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: '5px 12px',
        background: 'rgba(255,255,255,0.04)',
        borderBottom: '1px solid rgba(148,163,184,0.1)',
      }}>
        <span style={{
          fontSize: '10px',
          fontFamily: 'var(--font-mono)',
          color: '#94a3b8',
          textTransform: 'uppercase',
          letterSpacing: '0.5px',
        }}>{lang || 'code'}</span>
        <button
          onClick={handleCopy}
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '4px',
            fontSize: '10px',
            color: copied ? '#4ade80' : '#94a3b8',
            background: 'none',
            border: 'none',
            cursor: 'pointer',
            padding: '2px 6px',
            borderRadius: '4px',
            transition: 'color 0.2s',
          }}
        >
          <span className="material-symbols-outlined" style={{ fontSize: '13px' }}>
            {copied ? 'check' : 'content_copy'}
          </span>
          {copied ? 'Copied!' : 'Copy'}
        </button>
      </div>
      <pre style={{
        margin: 0,
        padding: '12px 14px',
        overflowX: 'auto',
        fontSize: '11.5px',
        lineHeight: 1.65,
        fontFamily: 'var(--font-mono)',
        color: '#e2e8f0',
        whiteSpace: 'pre',
      }}>
        <code>{code}</code>
      </pre>
    </div>
  );
}

// ─── Inline formatting: **bold**, *italic*, `code` ────────────────────────────
function InlineLine({ text }) {
  const parts = [];
  const pattern = /(\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`)/g;
  let last = 0;
  let match;
  let key = 0;

  while ((match = pattern.exec(text)) !== null) {
    if (match.index > last) {
      parts.push(<span key={key++}>{text.slice(last, match.index)}</span>);
    }
    const raw = match[0];
    if (raw.startsWith('**')) {
      parts.push(<strong key={key++} style={{ color: '#f1f5f9', fontWeight: 600 }}>{raw.slice(2, -2)}</strong>);
    } else if (raw.startsWith('*')) {
      parts.push(<em key={key++} style={{ color: '#cbd5e1', fontStyle: 'italic' }}>{raw.slice(1, -1)}</em>);
    } else if (raw.startsWith('`')) {
      parts.push(
        <code key={key++} style={{
          fontFamily: 'var(--font-mono)',
          fontSize: '11px',
          backgroundColor: 'rgba(148,163,184,0.12)',
          border: '1px solid rgba(148,163,184,0.15)',
          borderRadius: '4px',
          padding: '1px 5px',
          color: '#a78bfa',
        }}>{raw.slice(1, -1)}</code>
      );
    }
    last = match.index + raw.length;
  }
  if (last < text.length) {
    parts.push(<span key={key++}>{text.slice(last)}</span>);
  }
  return <>{parts}</>;
}

// ─── Full Markdown Renderer ───────────────────────────────────────────────────
function MarkdownContent({ content }) {
  if (!content) return null;

  const lines = content.split('\n');
  const elements = [];
  let i = 0;
  let listItems = [];
  let listType = null;

  const flushList = () => {
    if (listItems.length === 0) return;
    const Tag = listType === 'ol' ? 'ol' : 'ul';
    elements.push(
      <Tag key={`list-${i}`} style={{
        margin: '4px 0',
        paddingLeft: '20px',
        display: 'flex',
        flexDirection: 'column',
        gap: '2px',
      }}>
        {listItems.map((item, idx) => (
          <li key={idx} style={{ fontSize: '12px', lineHeight: 1.6, color: 'var(--color-on-surface)' }}>
            <InlineLine text={item} />
          </li>
        ))}
      </Tag>
    );
    listItems = [];
    listType = null;
  };

  while (i < lines.length) {
    const line = lines[i];

    // Fenced code block
    if (line.startsWith('```')) {
      flushList();
      const lang = line.slice(3).trim();
      const codeLines = [];
      i++;
      while (i < lines.length && !lines[i].startsWith('```')) {
        codeLines.push(lines[i]);
        i++;
      }
      elements.push(<CodeBlock key={`code-${i}`} lang={lang} code={codeLines.join('\n')} />);
      i++;
      continue;
    }

    // Headings
    const h3 = line.match(/^###\s+(.*)/);
    const h2 = line.match(/^##\s+(.*)/);
    const h1 = line.match(/^#\s+(.*)/);
    if (h1 || h2 || h3) {
      flushList();
      const text = (h1 || h2 || h3)[1];
      const level = h1 ? 1 : h2 ? 2 : 3;
      const sizes = { 1: '15px', 2: '13px', 3: '12px' };
      const weights = { 1: 700, 2: 650, 3: 600 };
      elements.push(
        <div key={`h-${i}`} style={{
          fontSize: sizes[level],
          fontWeight: weights[level],
          color: '#f1f5f9',
          margin: '10px 0 4px',
          borderBottom: level === 1 ? '1px solid rgba(148,163,184,0.15)' : 'none',
          paddingBottom: level === 1 ? '4px' : '0',
          fontFamily: 'var(--font-sans)',
        }}>
          <InlineLine text={text} />
        </div>
      );
      i++;
      continue;
    }

    // Horizontal rule
    if (line.match(/^---+$/) || line.match(/^===+$/)) {
      flushList();
      elements.push(<hr key={`hr-${i}`} style={{ border: 'none', borderTop: '1px solid rgba(148,163,184,0.15)', margin: '8px 0' }} />);
      i++;
      continue;
    }

    // Blockquote
    if (line.startsWith('> ')) {
      flushList();
      elements.push(
        <div key={`bq-${i}`} style={{
          borderLeft: '3px solid #a78bfa',
          paddingLeft: '10px',
          margin: '4px 0',
          color: '#94a3b8',
          fontSize: '12px',
          fontStyle: 'italic',
          lineHeight: 1.6,
        }}>
          <InlineLine text={line.slice(2)} />
        </div>
      );
      i++;
      continue;
    }

    // Unordered list
    const ulMatch = line.match(/^[-*]\s+(.*)/);
    if (ulMatch) {
      if (listType !== 'ul') { flushList(); listType = 'ul'; }
      listItems.push(ulMatch[1]);
      i++;
      continue;
    }

    // Ordered list
    const olMatch = line.match(/^\d+\.\s+(.*)/);
    if (olMatch) {
      if (listType !== 'ol') { flushList(); listType = 'ol'; }
      listItems.push(olMatch[1]);
      i++;
      continue;
    }

    // Empty line
    if (line.trim() === '') {
      flushList();
      elements.push(<div key={`br-${i}`} style={{ height: '5px' }} />);
      i++;
      continue;
    }

    // Normal paragraph
    flushList();
    elements.push(
      <p key={`p-${i}`} style={{ margin: '2px 0', fontSize: '12px', lineHeight: 1.65, color: 'var(--color-on-surface)' }}>
        <InlineLine text={line} />
      </p>
    );
    i++;
  }

  flushList();
  return <div style={{ display: 'flex', flexDirection: 'column', gap: '1px' }}>{elements}</div>;
}

// ─── Typing Indicator ─────────────────────────────────────────────────────────
function TypingDots() {
  return (
    <span style={{ display: 'flex', alignItems: 'center', gap: '6px', color: 'var(--color-on-surface-variant)' }}>
      <span style={{ display: 'flex', gap: '4px' }}>
        {[0, 0.18, 0.36].map((delay, i) => (
          <span key={i} style={{
            width: '5px',
            height: '5px',
            borderRadius: '50%',
            backgroundColor: '#a78bfa',
            animation: `cursor-blink 1.1s ${delay}s infinite`,
            display: 'inline-block',
          }} />
        ))}
      </span>
      <span style={{ fontSize: '11px', opacity: 0.7 }}>Thinking…</span>
    </span>
  );
}

// ─── Message Bubble ───────────────────────────────────────────────────────────
function MessageBubble({ msg }) {
  const isUser = msg.role === 'user';
  const isEmpty = !msg.content && msg.isStreaming;

  return (
    <div style={{
      display: 'flex',
      flexDirection: isUser ? 'row-reverse' : 'row',
      gap: '10px',
      alignItems: 'flex-start',
    }}>
      {!isUser && (
        <div style={{
          width: '28px',
          height: '28px',
          borderRadius: '50%',
          background: 'linear-gradient(135deg, #6366f1 0%, #a78bfa 100%)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          flexShrink: 0,
          marginTop: '2px',
          boxShadow: '0 0 10px rgba(167,139,250,0.35)',
        }}>
          <span className="material-symbols-outlined" style={{
            fontSize: '15px',
            color: '#fff',
            fontVariationSettings: "'FILL' 1",
          }}>bolt</span>
        </div>
      )}

      <div style={{
        maxWidth: '88%',
        display: 'flex',
        flexDirection: 'column',
        gap: '4px',
        alignItems: isUser ? 'flex-end' : 'flex-start',
      }}>
        <div style={{
          backgroundColor: isUser ? 'rgba(99,102,241,0.12)' : 'rgba(255,255,255,0.03)',
          border: `1px solid ${isUser ? 'rgba(99,102,241,0.25)' : 'rgba(148,163,184,0.12)'}`,
          borderRadius: isUser ? '16px 16px 4px 16px' : '4px 16px 16px 16px',
          padding: '10px 14px',
          color: 'var(--color-on-surface)',
          lineHeight: 1.6,
          wordBreak: 'break-word',
          position: 'relative',
          backdropFilter: 'blur(4px)',
        }}>
          {isEmpty ? (
            <TypingDots />
          ) : isUser ? (
            <p style={{ margin: 0, fontSize: '12px', lineHeight: 1.65, whiteSpace: 'pre-wrap' }}>
              {msg.content}
            </p>
          ) : (
            <MarkdownContent content={msg.content} />
          )}
          {msg.isStreaming && msg.content && (
            <span className="terminal-cursor" style={{ marginLeft: '2px' }} />
          )}
        </div>
        <span style={{ fontSize: '10px', color: 'var(--color-on-surface-variant)', opacity: 0.4 }}>
          {formatTime(msg.timestamp)}
        </span>
      </div>
    </div>
  );
}

// ─── SSE Stream Log Panel ─────────────────────────────────────────────────────
function StreamLogPanel({ streamLog }) {
  const logEndRef = useRef(null);

  useEffect(() => {
    logEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [streamLog]);

  return (
    <div style={{
      background: 'rgba(0,0,0,0.35)',
      border: '1px solid rgba(148,163,184,0.12)',
      borderRadius: '10px',
      overflow: 'hidden',
      backdropFilter: 'blur(6px)',
    }}>
      {/* Panel header */}
      <div style={{
        display: 'flex',
        alignItems: 'center',
        gap: '7px',
        padding: '7px 12px',
        borderBottom: '1px solid rgba(148,163,184,0.1)',
        background: 'rgba(255,255,255,0.03)',
      }}>
        <div style={{
          width: '6px',
          height: '6px',
          borderRadius: '50%',
          backgroundColor: '#a78bfa',
          animation: 'cursor-blink 1.2s 0s infinite',
          boxShadow: '0 0 6px rgba(167,139,250,0.8)',
        }} />
        <span style={{
          fontSize: '10px',
          fontFamily: 'var(--font-mono)',
          color: '#94a3b8',
          letterSpacing: '0.6px',
          textTransform: 'uppercase',
          fontWeight: 600,
        }}>Agent Activity</span>
      </div>

      {/* Log entries */}
      <div style={{ maxHeight: '160px', overflowY: 'auto', padding: '6px 0' }} className="no-scrollbar">
        {streamLog.slice(-12).map((log, i) => {
          const { icon, color, bg } = classifyLog(log.text);
          const isLatest = i === Math.min(streamLog.length, 12) - 1;
          return (
            <div key={i} style={{
              display: 'flex',
              alignItems: 'flex-start',
              gap: '8px',
              padding: '4px 12px',
              background: isLatest ? bg : 'transparent',
              transition: 'background 0.2s',
            }}>
              <span className="material-symbols-outlined" style={{
                fontSize: '13px',
                color,
                flexShrink: 0,
                marginTop: '1px',
                fontVariationSettings: "'FILL' 1",
              }}>{icon}</span>
              <span style={{
                fontSize: '11px',
                fontFamily: 'var(--font-mono)',
                color: '#cbd5e1',
                lineHeight: 1.5,
                flex: 1,
                wordBreak: 'break-all',
              }}>{log.text}</span>
              <span style={{
                fontSize: '10px',
                color: '#475569',
                flexShrink: 0,
                fontFamily: 'var(--font-mono)',
              }}>{formatTime(log.time)}</span>
            </div>
          );
        })}
        <div ref={logEndRef} />
      </div>
    </div>
  );
}

// ─── Main Component ───────────────────────────────────────────────────────────
export default function AIChat({ onFilesUpdated }) {
  const dispatch = useDispatch();
  const messagesEndRef = useRef(null);
  const textareaRef = useRef(null);

  const [showQuickActions, setShowQuickActions] = useState(true);

  const sandboxId = useSelector(selectSandboxId);
  const messages = useSelector(selectMessages);
  const streamLog = useSelector(selectStreamLog);
  const isStreaming = useSelector(selectIsStreaming);
  const input = useSelector(selectAIInput);
  const agentUrl = useSelector(selectAgentUrl);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, streamLog]);

  const handleSend = async (prompt) => {
    if (!prompt.trim() || !sandboxId || isStreaming) return;
    setShowQuickActions(false);
    const result = await dispatch(sendMessageThunk({ prompt, sandboxId }));
    if (result?.payload?.filesWereUpdated && agentUrl) {
      dispatch(fetchFileListThunk(agentUrl));
    }
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      if (input.trim()) handleSend(input);
    }
  };

  const handleCancel = () => dispatch(cancelStream());

  return (
    <div style={{
      display: 'flex',
      flexDirection: 'column',
      height: '100%',
      backgroundColor: 'var(--color-surface-low)',
    }}>
      {/* ── Header ── */}
      <div style={{
        padding: '11px 16px',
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
            background: isStreaming
              ? 'linear-gradient(135deg,#a78bfa,#6366f1)'
              : 'linear-gradient(135deg,#34d399,#10b981)',
            boxShadow: isStreaming
              ? '0 0 8px rgba(167,139,250,0.7)'
              : '0 0 8px rgba(52,211,153,0.6)',
            animation: isStreaming ? 'cursor-blink 1.2s 0s infinite' : 'none',
          }} />
          <h3 style={{
            fontFamily: 'var(--font-sans)',
            fontSize: '13px',
            fontWeight: 600,
            color: 'var(--color-primary)',
          }}>AI Assistant</h3>
          {isStreaming && (
            <span style={{
              fontSize: '9px',
              color: '#a78bfa',
              backgroundColor: 'rgba(167,139,250,0.1)',
              border: '1px solid rgba(167,139,250,0.25)',
              padding: '2px 8px',
              borderRadius: '10px',
              letterSpacing: '0.8px',
              fontWeight: 600,
              textTransform: 'uppercase',
            }}>Working</span>
          )}
        </div>

        {isStreaming ? (
          <button
            onClick={handleCancel}
            title="Cancel"
            style={{
              color: '#ff6b6b',
              display: 'flex',
              alignItems: 'center',
              gap: '4px',
              fontSize: '11px',
              background: 'rgba(255,107,107,0.08)',
              border: '1px solid rgba(255,107,107,0.2)',
              borderRadius: '6px',
              padding: '3px 10px',
              cursor: 'pointer',
            }}
          >
            <span className="material-symbols-outlined" style={{ fontSize: '15px' }}>stop_circle</span>
            Stop
          </button>
        ) : (
          <button
            title="Options"
            style={{ color: 'var(--color-on-surface-variant)' }}
            onMouseEnter={e => e.currentTarget.style.color = 'var(--color-on-surface)'}
            onMouseLeave={e => e.currentTarget.style.color = 'var(--color-on-surface-variant)'}
          >
            <span className="material-symbols-outlined" style={{ fontSize: '18px' }}>more_vert</span>
          </button>
        )}
      </div>

      {/* ── Messages ── */}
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

        {/* SSE Stream Log Panel */}
        {isStreaming && streamLog.length > 0 && (
          <StreamLogPanel streamLog={streamLog} />
        )}

        <div ref={messagesEndRef} />
      </div>

      {/* ── Input Area ── */}
      <div style={{
        padding: '12px 16px',
        backgroundColor: 'var(--color-surface-container)',
        borderTop: '1px solid var(--color-outline-variant)',
        flexShrink: 0,
      }}>
        {/* Quick Actions */}
        {showQuickActions && (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', marginBottom: '10px' }}>
            {QUICK_ACTIONS.map(({ label, icon }) => (
              <button
                key={label}
                onClick={() => handleSend(label)}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '5px',
                  backgroundColor: 'var(--color-background)',
                  border: '1px solid rgba(167,139,250,0.2)',
                  color: 'var(--color-secondary)',
                  fontSize: '10px',
                  padding: '4px 10px',
                  borderRadius: '20px',
                  fontFamily: 'var(--font-sans)',
                  cursor: 'pointer',
                  transition: 'background 0.15s, border-color 0.15s',
                }}
                onMouseEnter={e => {
                  e.currentTarget.style.backgroundColor = 'rgba(167,139,250,0.1)';
                  e.currentTarget.style.borderColor = 'rgba(167,139,250,0.4)';
                }}
                onMouseLeave={e => {
                  e.currentTarget.style.backgroundColor = 'var(--color-background)';
                  e.currentTarget.style.borderColor = 'rgba(167,139,250,0.2)';
                }}
              >
                <span className="material-symbols-outlined" style={{ fontSize: '11px', fontVariationSettings: "'FILL' 1" }}>{icon}</span>
                {label}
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
            placeholder="Ask AI to build something… (Enter to send)"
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
              transition: 'border-color 0.15s, box-shadow 0.15s',
              opacity: isStreaming ? 0.6 : 1,
              boxSizing: 'border-box',
            }}
            onFocus={e => {
              e.target.style.borderColor = 'rgba(167,139,250,0.5)';
              e.target.style.boxShadow = '0 0 0 2px rgba(167,139,250,0.1)';
            }}
            onBlur={e => {
              e.target.style.borderColor = 'var(--color-outline-variant)';
              e.target.style.boxShadow = 'none';
            }}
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
              background: input.trim() && !isStreaming
                ? 'linear-gradient(135deg,#6366f1,#a78bfa)'
                : 'var(--color-surface-highest)',
              color: input.trim() && !isStreaming ? '#fff' : 'var(--color-on-surface-variant)',
              borderRadius: '8px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              transition: 'background 0.15s',
              opacity: isStreaming ? 0.5 : 1,
              border: 'none',
              cursor: input.trim() && !isStreaming ? 'pointer' : 'not-allowed',
              boxShadow: input.trim() && !isStreaming ? '0 0 10px rgba(99,102,241,0.4)' : 'none',
            }}
          >
            <span className="material-symbols-outlined" style={{ fontSize: '16px' }}>send</span>
          </button>
        </div>

        <p style={{
          fontSize: '10px',
          color: 'var(--color-on-surface-variant)',
          opacity: 0.35,
          marginTop: '6px',
          textAlign: 'center',
        }}>
          Shift+Enter for new line · AI will modify your project files
        </p>
      </div>
    </div>
  );
}
