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

// ─── Stateful Stream Log Parser ───────────────────────────────────────────────
// SSE arrives chunk-by-chunk (one line per chunk), so we can't detect code by
// per-line heuristics. Instead we use BOUNDARY EVENTS:
//   • Enter code mode on "updating file..." / "writing file..."
//   • Exit on any next metadata line (files updated / reading / listed / event:done)
function parseStreamLog(streamLog) {
  const entries = [];
  let inCodeMode = false;
  let codeBuffer = '';
  let codeLang = '';
  let codeStartTime = null;

  const flushCode = () => {
    if (inCodeMode && codeBuffer.trim()) {
      entries.push({ type: 'code', text: codeBuffer.trim(), lang: codeLang, time: codeStartTime });
    }
    inCodeMode = false;
    codeBuffer = '';
    codeLang = '';
    codeStartTime = null;
  };

  for (const log of streamLog) {
    let raw = log.text || '';
    if (typeof raw === 'string' && raw.startsWith('data: ')) {
      raw = raw.slice(6);
    }
    let t = raw.trim();
    if (!t) continue;

    // Try parsing JSON if raw string starts with '{'
    if (t.startsWith('{') && t.endsWith('}')) {
      try {
        const obj = JSON.parse(t);
        if (obj && typeof obj === 'object') {
          if (obj.message) t = obj.message;
          else if (obj.status) t = `Status: ${obj.status}`;
          else if (obj.action && obj.path) t = `${obj.action}: ${obj.path}`;
          else if (Object.keys(obj).length === 0) continue;
        }
      } catch (e) {
        // Not JSON, keep raw string
      }
    }

    const lower = t.toLowerCase();

    // ─ Completion signal
    if (lower.startsWith('event:') && lower.includes('done')) {
      flushCode();
      entries.push({ ...log, text: t, type: 'done' });
      continue;
    }
    // ─ Bare {} payload that follows event:done — swallow it
    if (t === '{}') {
      flushCode();
      continue;
    }
    // ─ File listing
    if (lower.startsWith('listed files:') || lower.startsWith('listing files:')) {
      flushCode();
      entries.push({ ...log, text: t, type: 'file-list' });
      continue;
    }
    // ─ Files updated confirmation
    if (lower.startsWith('files updated:') || lower.startsWith('file updated:')) {
      flushCode();
      entries.push({ ...log, text: t, type: 'file-updated' });
      continue;
    }
    // ─ Reading / read-done
    if (lower.startsWith('reading file') || lower.startsWith('read file')) {
      flushCode();
      entries.push({ ...log, text: t, type: 'file-reading' });
      continue;
    }
    if (lower.startsWith('readed files:') || lower.startsWith('read files:') || lower.startsWith('readed file:')) {
      flushCode();
      entries.push({ ...log, text: t, type: 'file-read-done' });
      continue;
    }
    // ─ Updating / writing a file — ENTER code mode
    if (lower.startsWith('updating file') || lower.startsWith('writing file') || lower.startsWith('creating file')) {
      flushCode();
      const extMatch = t.match(/\.([a-z0-9]+)\s*$/i);
      codeLang = extMatch ? extMatch[1].toLowerCase() : '';
      entries.push({ ...log, text: t, type: 'file-writing' });
      inCodeMode = true;
      codeStartTime = log.time;
      continue;
    }

    // ─ Command execution
    if (lower.startsWith('executing:') || lower.startsWith('running command:') || lower.startsWith('cmd:')) {
      flushCode();
      entries.push({ ...log, text: t, type: 'command' });
      continue;
    }

    // ─ If we are in code mode, accumulate everything
    if (inCodeMode) {
      codeBuffer += (codeBuffer ? '\n' : '') + raw;
      continue;
    }

    // ─ Generic / error fallback
    const type = (lower.includes('error') || lower.includes('failed') || lower.includes('exception')) ? 'error' : 'generic';
    entries.push({ ...log, text: t, type });
  }

  // Flush any trailing code buffer (still streaming mid-file)
  flushCode();
  return entries;
}

// ─── File Extension → language + color ────────────────────────────────────────
function getFileInfo(filePath) {
  const ext = filePath.split('.').pop()?.toLowerCase() || '';
  const map = {
    jsx: { icon: 'code', color: '#61DAFB', lang: 'jsx' },
    tsx: { icon: 'code', color: '#61DAFB', lang: 'tsx' },
    js: { icon: 'javascript', color: '#F7DF1E', lang: 'js' },
    ts: { icon: 'code', color: '#3178C6', lang: 'ts' },
    css: { icon: 'css', color: '#264DE4', lang: 'css' },
    html: { icon: 'html', color: '#E44D26', lang: 'html' },
    json: { icon: 'data_object', color: '#CBB69F', lang: 'json' },
    md: { icon: 'description', color: '#a78bfa', lang: 'markdown' },
    dockerfile: { icon: 'dns', color: '#0db7ed', lang: 'dockerfile' },
    yml: { icon: 'settings', color: '#CB171E', lang: 'yaml' },
    yaml: { icon: 'settings', color: '#CB171E', lang: 'yaml' },
    gitignore: { icon: 'commit', color: '#F05032', lang: 'text' },
    dockerignore: { icon: 'dns', color: '#0db7ed', lang: 'text' },
    svg: { icon: 'image', color: '#FFB13B', lang: 'xml' },
    png: { icon: 'image', color: '#FFB13B', lang: '' },
    lock: { icon: 'lock', color: '#94a3b8', lang: '' },
  };
  const key = ext || filePath.split('/').pop()?.split('.').pop() || '';
  return map[key] || { icon: 'insert_drive_file', color: '#94a3b8', lang: ext };
}

// ─── File Tree Display ─────────────────────────────────────────────────────────
function FileListDisplay({ fileList }) {
  const files = fileList.split(',').map(f => f.trim()).filter(Boolean);

  // Build a simple directory tree
  const tree = {};
  files.forEach(f => {
    const parts = f.replace(/^\//, '').split('/');
    if (parts.length === 1) {
      tree[''] = tree[''] || [];
      tree[''].push(f);
    } else {
      const dir = parts[0];
      tree[dir] = tree[dir] || [];
      tree[dir].push(f);
    }
  });

  return (
    <div style={{
      background: 'rgba(0,0,0,0.35)',
      border: '1px solid rgba(96,165,250,0.2)',
      borderRadius: '10px',
      overflow: 'hidden',
      margin: '6px 0',
    }}>
      {/* Header */}
      <div style={{
        display: 'flex', alignItems: 'center', gap: '8px',
        padding: '7px 12px',
        background: 'rgba(96,165,250,0.07)',
        borderBottom: '1px solid rgba(96,165,250,0.12)',
      }}>
        <span className="material-symbols-outlined" style={{ fontSize: '14px', color: '#60a5fa', fontVariationSettings: "'FILL' 1" }}>folder_open</span>
        <span style={{ fontSize: '10px', fontFamily: 'var(--font-mono)', color: '#60a5fa', fontWeight: 700, letterSpacing: '0.6px', textTransform: 'uppercase' }}>
          Listed {files.length} files
        </span>
      </div>
      {/* Files */}
      <div style={{ padding: '8px 0', maxHeight: '200px', overflowY: 'auto' }} className="no-scrollbar">
        {Object.entries(tree).map(([dir, dirFiles]) => (
          <div key={dir}>
            {dir && (
              <div style={{
                display: 'flex', alignItems: 'center', gap: '6px',
                padding: '3px 12px',
              }}>
                <span className="material-symbols-outlined" style={{ fontSize: '12px', color: '#94a3b8', fontVariationSettings: "'FILL' 1" }}>folder</span>
                <span style={{ fontSize: '11px', color: '#94a3b8', fontFamily: 'var(--font-mono)', fontWeight: 600 }}>{dir}/</span>
              </div>
            )}
            {dirFiles.map(f => {
              const name = f.split('/').pop();
              const info = getFileInfo(f);
              return (
                <div key={f} style={{
                  display: 'flex', alignItems: 'center', gap: '7px',
                  padding: '2px 12px 2px ' + (dir ? '28px' : '12px'),
                  transition: 'background 0.1s',
                }}>
                  <span className="material-symbols-outlined" style={{
                    fontSize: '12px', color: info.color, flexShrink: 0,
                    fontVariationSettings: "'FILL' 1",
                  }}>{info.icon}</span>
                  <span style={{
                    fontSize: '11px',
                    fontFamily: 'var(--font-mono)',
                    color: '#cbd5e1',
                    whiteSpace: 'nowrap',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                  }}>{name}</span>
                </div>
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
}

// ─── File Operation Card ───────────────────────────────────────────────────────
function FileOpCard({ type, text }) {
  const isUpdating = type === 'file-writing';
  const isUpdated = type === 'file-updated';
  const isReading = type === 'file-reading';
  const isReadDone = type === 'file-read-done';

  const cfg = {
    'file-writing':  { color: '#fbbf24', icon: 'edit', bg: 'rgba(251,191,36,0.07)', label: 'Writing', border: 'rgba(251,191,36,0.2)' },
    'file-updated':  { color: '#4ade80', icon: 'check_circle', bg: 'rgba(74,222,128,0.07)', label: 'Updated', border: 'rgba(74,222,128,0.2)' },
    'file-reading':  { color: '#60a5fa', icon: 'search', bg: 'rgba(96,165,250,0.07)', label: 'Reading', border: 'rgba(96,165,250,0.2)' },
    'file-read-done': { color: '#60a5fa', icon: 'done_all', bg: 'rgba(96,165,250,0.07)', label: 'Read', border: 'rgba(96,165,250,0.2)' },
  };
  const c = cfg[type] || cfg['file-writing'];

  // Extract the file path from text
  const filePath = text
    .replace(/^(updating file[.]*|writing file[.]*|files? updated[:]?|file updated[:]?|reading file[.]*|readed? files?[:]?)/i, '')
    .replace('/workspace', '')
    .trim();
  const fileName = filePath.split('/').pop() || filePath;
  const info = getFileInfo(filePath);

  return (
    <div style={{
      display: 'flex', alignItems: 'center', gap: '10px',
      padding: '7px 12px',
      background: c.bg,
      border: `1px solid ${c.border}`,
      borderRadius: '8px',
      margin: '3px 0',
    }}>
      {/* File type dot */}
      <span style={{
        width: '6px', height: '6px', borderRadius: '50%',
        background: info.color,
        boxShadow: `0 0 6px ${info.color}88`,
        flexShrink: 0,
      }} />
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
          <span style={{
            fontSize: '9px', fontFamily: 'var(--font-mono)',
            color: c.color, fontWeight: 700, textTransform: 'uppercase',
            letterSpacing: '0.7px',
          }}>{c.label}</span>
          <span style={{
            fontSize: '11px', fontFamily: 'var(--font-mono)',
            color: '#e2e8f0',
            whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis',
          }}>{fileName}</span>
        </div>
        {filePath && filePath !== fileName && (
          <div style={{
            fontSize: '9px', color: '#475569',
            fontFamily: 'var(--font-mono)',
            marginTop: '1px',
            whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis',
          }}>{filePath}</div>
        )}
      </div>
      <span className="material-symbols-outlined" style={{
        fontSize: '14px', color: c.color, flexShrink: 0,
        fontVariationSettings: "'FILL' 1",
        animation: (isUpdating || isReading) ? 'cursor-blink 1.5s infinite' : 'none',
      }}>{c.icon}</span>
    </div>
  );
}

// ─── Code Content Display ──────────────────────────────────────────────────────
function InlineCodeDisplay({ text }) {
  const [expanded, setExpanded] = useState(false);
  const [copied, setCopied] = useState(false);

  const handleCopy = () => {
    navigator.clipboard.writeText(text).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  };

  const lines = text.split('\n');
  const preview = lines.slice(0, 4).join('\n');
  const hasMore = lines.length > 4;

  return (
    <div style={{
      background: 'rgba(0,0,0,0.4)',
      border: '1px solid rgba(167,139,250,0.15)',
      borderRadius: '8px',
      overflow: 'hidden',
      margin: '4px 0',
    }}>
      <div style={{
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        padding: '5px 10px',
        background: 'rgba(167,139,250,0.06)',
        borderBottom: '1px solid rgba(167,139,250,0.1)',
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
          <span className="material-symbols-outlined" style={{ fontSize: '12px', color: '#a78bfa' }}>data_object</span>
          <span style={{ fontSize: '10px', color: '#a78bfa', fontFamily: 'var(--font-mono)', fontWeight: 700, letterSpacing: '0.5px' }}>FILE CONTENT</span>
          <span style={{ fontSize: '9px', color: '#475569', fontFamily: 'var(--font-mono)' }}>{lines.length} lines</span>
        </div>
        <div style={{ display: 'flex', gap: '6px' }}>
          <button onClick={handleCopy} style={{
            fontSize: '9px', color: copied ? '#4ade80' : '#64748b',
            background: 'none', border: 'none', cursor: 'pointer',
            display: 'flex', alignItems: 'center', gap: '3px',
            fontFamily: 'var(--font-sans)',
          }}>
            <span className="material-symbols-outlined" style={{ fontSize: '11px' }}>{copied ? 'check' : 'content_copy'}</span>
            {copied ? 'Copied' : 'Copy'}
          </button>
          {hasMore && (
            <button onClick={() => setExpanded(!expanded)} style={{
              fontSize: '9px', color: '#a78bfa',
              background: 'none', border: 'none', cursor: 'pointer',
              display: 'flex', alignItems: 'center', gap: '3px',
              fontFamily: 'var(--font-sans)',
            }}>
              <span className="material-symbols-outlined" style={{ fontSize: '11px' }}>
                {expanded ? 'expand_less' : 'expand_more'}
              </span>
              {expanded ? 'Collapse' : `+${lines.length - 4} more`}
            </button>
          )}
        </div>
      </div>
      <pre style={{
        margin: 0,
        padding: '10px 12px',
        fontSize: '10.5px',
        fontFamily: 'var(--font-mono)',
        color: '#e2e8f0',
        lineHeight: 1.65,
        overflowX: 'auto',
        whiteSpace: 'pre',
        maxHeight: expanded ? '320px' : '90px',
        overflowY: expanded ? 'auto' : 'hidden',
        transition: 'max-height 0.25s ease',
      }} className="no-scrollbar">
        <code>{expanded ? text : preview}{!expanded && hasMore ? '\n...' : ''}</code>
      </pre>
    </div>
  );
}

// ─── Completion Banner ─────────────────────────────────────────────────────────
function CompletionBanner() {
  return (
    <div style={{
      margin: '8px 0 4px',
      borderRadius: '12px',
      overflow: 'hidden',
      background: 'linear-gradient(135deg, rgba(52,211,153,0.08) 0%, rgba(99,102,241,0.08) 100%)',
      border: '1px solid rgba(52,211,153,0.25)',
      boxShadow: '0 0 20px rgba(52,211,153,0.08)',
      animation: 'completion-pop 0.4s cubic-bezier(0.34, 1.56, 0.64, 1) forwards',
    }}>
      <style>{`
        @keyframes completion-pop {
          from { opacity: 0; transform: scale(0.95) translateY(6px); }
          to   { opacity: 1; transform: scale(1) translateY(0); }
        }
        @keyframes completion-shimmer {
          0%   { background-position: -200% center; }
          100% { background-position: 200% center; }
        }
      `}</style>
      <div style={{
        display: 'flex', alignItems: 'center', gap: '10px',
        padding: '12px 14px',
      }}>
        {/* Success icon */}
        <div style={{
          width: '32px', height: '32px', borderRadius: '50%',
          background: 'linear-gradient(135deg, #34d399 0%, #10b981 100%)',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          flexShrink: 0,
          boxShadow: '0 0 14px rgba(52,211,153,0.4)',
        }}>
          <span className="material-symbols-outlined" style={{
            fontSize: '18px', color: '#fff',
            fontVariationSettings: "'FILL' 1",
          }}>check_circle</span>
        </div>

        <div style={{ flex: 1 }}>
          <div style={{
            fontSize: '12px', fontWeight: 700,
            background: 'linear-gradient(90deg, #34d399, #a78bfa, #34d399)',
            backgroundSize: '200% auto',
            WebkitBackgroundClip: 'text',
            WebkitTextFillColor: 'transparent',
            animation: 'completion-shimmer 2.5s linear infinite',
            fontFamily: 'var(--font-sans)',
            letterSpacing: '-0.2px',
          }}>Task Completed Successfully</div>
          <div style={{
            fontSize: '10px', color: '#64748b',
            fontFamily: 'var(--font-sans)',
            marginTop: '2px',
          }}>AI has finished processing your request</div>
        </div>

        {/* Decorative dots */}
        <div style={{ display: 'flex', gap: '3px' }}>
          {['#34d399', '#6366f1', '#a78bfa'].map((c, i) => (
            <div key={i} style={{
              width: '5px', height: '5px', borderRadius: '50%',
              backgroundColor: c,
              opacity: 0.7,
              animation: `cursor-blink 1.5s ${i * 0.2}s infinite`,
            }} />
          ))}
        </div>
      </div>

      {/* Bottom accent bar */}
      <div style={{
        height: '2px',
        background: 'linear-gradient(90deg, #34d399, #6366f1, #a78bfa)',
        opacity: 0.6,
      }} />
    </div>
  );
}

// ─── Code Block with Copy + language badge ────────────────────────────────────
function CodeBlock({ code, lang }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = useCallback(() => {
    navigator.clipboard.writeText(code).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  }, [code]);

  const langColors = {
    js: '#F7DF1E', javascript: '#F7DF1E',
    ts: '#3178C6', typescript: '#3178C6',
    jsx: '#61DAFB', tsx: '#61DAFB',
    css: '#264DE4', html: '#E44D26',
    json: '#CBB69F', bash: '#4fffb0',
    sh: '#4fffb0', python: '#3572A5',
    py: '#3572A5',
  };
  const langColor = langColors[lang?.toLowerCase()] || '#94a3b8';

  return (
    <div style={{
      position: 'relative',
      margin: '10px 0',
      borderRadius: '10px',
      overflow: 'hidden',
      border: '1px solid rgba(148,163,184,0.12)',
      background: 'rgba(0,0,0,0.45)',
      boxShadow: '0 2px 12px rgba(0,0,0,0.3)',
    }}>
      {/* Header */}
      <div style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: '6px 14px',
        background: 'rgba(255,255,255,0.03)',
        borderBottom: '1px solid rgba(148,163,184,0.08)',
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <span style={{
            width: '8px', height: '8px', borderRadius: '50%',
            backgroundColor: langColor,
            boxShadow: `0 0 6px ${langColor}88`,
          }} />
          <span style={{
            fontSize: '10px',
            fontFamily: 'var(--font-mono)',
            color: langColor,
            textTransform: 'uppercase',
            letterSpacing: '0.8px',
            fontWeight: 700,
          }}>{lang || 'code'}</span>
        </div>
        <button
          onClick={handleCopy}
          style={{
            display: 'flex', alignItems: 'center', gap: '5px',
            fontSize: '10px',
            color: copied ? '#4ade80' : '#64748b',
            background: copied ? 'rgba(74,222,128,0.1)' : 'none',
            border: copied ? '1px solid rgba(74,222,128,0.2)' : '1px solid transparent',
            cursor: 'pointer', padding: '3px 8px', borderRadius: '5px',
            transition: 'all 0.2s', fontFamily: 'var(--font-sans)',
          }}
        >
          <span className="material-symbols-outlined" style={{ fontSize: '13px' }}>
            {copied ? 'check' : 'content_copy'}
          </span>
          {copied ? 'Copied!' : 'Copy'}
        </button>
      </div>
      {/* Code */}
      <pre style={{
        margin: 0, padding: '14px 16px',
        overflowX: 'auto', fontSize: '12px', lineHeight: 1.75,
        fontFamily: 'var(--font-mono)', color: '#e2e8f0', whiteSpace: 'pre',
        tabSize: 2,
      }}>
        <code>{code}</code>
      </pre>
    </div>
  );
}

// ─── Inline formatting: **bold**, *italic*, `code`, ~~strike~~ ────────────────
function InlineLine({ text }) {
  const parts = [];
  const pattern = /(\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`|~~[^~]+~~)/g;
  let last = 0;
  let match;
  let key = 0;

  while ((match = pattern.exec(text)) !== null) {
    if (match.index > last) {
      parts.push(<span key={key++}>{text.slice(last, match.index)}</span>);
    }
    const raw = match[0];
    if (raw.startsWith('**')) {
      parts.push(<strong key={key++} style={{ color: '#f1f5f9', fontWeight: 700 }}>{raw.slice(2, -2)}</strong>);
    } else if (raw.startsWith('~~')) {
      parts.push(<s key={key++} style={{ color: '#64748b' }}>{raw.slice(2, -2)}</s>);
    } else if (raw.startsWith('*')) {
      parts.push(<em key={key++} style={{ color: '#cbd5e1', fontStyle: 'italic' }}>{raw.slice(1, -1)}</em>);
    } else if (raw.startsWith('`')) {
      parts.push(
        <code key={key++} style={{
          fontFamily: 'var(--font-mono)', fontSize: '11.5px',
          backgroundColor: 'rgba(99,102,241,0.15)',
          border: '1px solid rgba(99,102,241,0.25)',
          borderRadius: '4px', padding: '1px 6px',
          color: '#c4b5fd',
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
        margin: '8px 0',
        paddingLeft: '22px',
        display: 'flex',
        flexDirection: 'column',
        gap: '4px',
        color: 'var(--color-on-surface)',
      }}>
        {listItems.map((item, idx) => (
          <li key={idx} style={{
            fontSize: '12.5px',
            lineHeight: 1.7,
            color: 'var(--color-on-surface)',
            paddingLeft: '2px',
          }}>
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
      const sizes    = { 1: '16px', 2: '14px', 3: '13px' };
      const weights  = { 1: 800, 2: 700, 3: 600 };
      const colors   = { 1: '#f1f5f9', 2: '#e2e8f0', 3: '#cbd5e1' };
      const margins  = { 1: '16px 0 6px', 2: '14px 0 5px', 3: '10px 0 4px' };
      elements.push(
        <div key={`h-${i}`} style={{
          fontSize: sizes[level],
          fontWeight: weights[level],
          color: colors[level],
          margin: margins[level],
          borderBottom: level <= 2 ? '1px solid rgba(148,163,184,0.1)' : 'none',
          paddingBottom: level <= 2 ? '6px' : '0',
          fontFamily: 'var(--font-sans)',
          letterSpacing: level === 1 ? '-0.3px' : 'normal',
          display: 'flex',
          alignItems: 'center',
          gap: '8px',
        }}>
          {level === 1 && (
            <span style={{
              width: '3px', height: '16px', borderRadius: '2px',
              background: 'linear-gradient(180deg, #a78bfa, #6366f1)',
              flexShrink: 0,
            }} />
          )}
          {level === 2 && (
            <span className="material-symbols-outlined" style={{
              fontSize: '14px', color: '#a78bfa', fontVariationSettings: "'FILL' 1",
            }}>arrow_right</span>
          )}
          <InlineLine text={text} />
        </div>
      );
      i++;
      continue;
    }

    // Horizontal rule
    if (line.match(/^---+$/) || line.match(/^===+$/)) {
      flushList();
      elements.push(
        <div key={`hr-${i}`} style={{
          margin: '12px 0',
          height: '1px',
          background: 'linear-gradient(90deg, transparent, rgba(148,163,184,0.2), transparent)',
        }} />
      );
      i++;
      continue;
    }

    // Blockquote
    if (line.startsWith('> ')) {
      flushList();
      elements.push(
        <div key={`bq-${i}`} style={{
          borderLeft: '3px solid #a78bfa',
          paddingLeft: '12px',
          margin: '8px 0',
          background: 'rgba(167,139,250,0.06)',
          borderRadius: '0 6px 6px 0',
          padding: '8px 12px',
          color: '#94a3b8',
          fontSize: '12.5px',
          fontStyle: 'italic',
          lineHeight: 1.7,
        }}>
          <InlineLine text={line.slice(2)} />
        </div>
      );
      i++;
      continue;
    }

    // Unordered list
    const ulMatch = line.match(/^[-*+]\s+(.*)/);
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
      elements.push(<div key={`br-${i}`} style={{ height: '6px' }} />);
      i++;
      continue;
    }

    // Normal paragraph
    flushList();
    elements.push(
      <p key={`p-${i}`} style={{
        margin: '3px 0',
        fontSize: '12.5px',
        lineHeight: 1.75,
        color: 'var(--color-on-surface)',
      }}>
        <InlineLine text={line} />
      </p>
    );
    i++;
  }

  flushList();
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
      {elements}
    </div>
  );
}

// ─── Typing Indicator ─────────────────────────────────────────────────────────
function TypingDots() {
  return (
    <span style={{ display: 'flex', alignItems: 'center', gap: '8px', color: 'var(--color-on-surface-variant)' }}>
      <span style={{ display: 'flex', gap: '5px' }}>
        {[0, 0.18, 0.36].map((delay, i) => (
          <span key={i} style={{
            width: '6px', height: '6px', borderRadius: '50%',
            backgroundColor: '#a78bfa',
            animation: `cursor-blink 1.1s ${delay}s infinite`,
            display: 'inline-block',
            boxShadow: '0 0 4px rgba(167,139,250,0.5)',
          }} />
        ))}
      </span>
      <span style={{ fontSize: '11px', opacity: 0.7, fontStyle: 'italic' }}>AI is thinking…</span>
    </span>
  );
}

// ─── Rich Assistant Message Renderer ──────────────────────────────────────────
function RichAssistantMessage({ content, isStreaming }) {
  if (!content && isStreaming) {
    return <TypingDots />;
  }

  if (!content) return null;

  // Convert raw message text into log entries via parseStreamLog
  const lines = content.split('\n').map(l => ({ text: l, time: new Date().toISOString() }));
  const entries = parseStreamLog(lines);

  // Group consecutive 'generic' entries into single markdown blocks for proper paragraph formatting
  const blocks = [];
  let currentGeneric = [];

  const flushGeneric = () => {
    if (currentGeneric.length > 0) {
      blocks.push({ type: 'markdown', text: currentGeneric.join('\n') });
      currentGeneric = [];
    }
  };

  for (const entry of entries) {
    if (entry.type === 'generic') {
      currentGeneric.push(entry.text);
    } else {
      flushGeneric();
      blocks.push(entry);
    }
  }
  flushGeneric();

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', width: '100%' }}>
      {blocks.map((block, idx) => {
        if (block.type === 'markdown') {
          return <MarkdownContent key={idx} content={block.text} />;
        }
        if (block.type === 'file-list') {
          const listStr = block.text.replace(/^(listed|listing) files[:]?\s*/i, '');
          return <FileListDisplay key={idx} fileList={listStr} />;
        }
        if (block.type === 'code') {
          if (block.text.trim() === '{}') return null;
          return <InlineCodeDisplay key={idx} text={block.text} />;
        }
        if (['file-writing', 'file-updated', 'file-reading', 'file-read-done'].includes(block.type)) {
          return <FileOpCard key={idx} type={block.type} text={block.text} />;
        }
        if (block.type === 'command') {
          return (
            <div key={idx} style={{
              display: 'flex', alignItems: 'center', gap: '8px',
              padding: '6px 10px',
              background: 'rgba(167,139,250,0.08)',
              border: '1px solid rgba(167,139,250,0.2)',
              borderRadius: '8px',
              margin: '3px 0',
            }}>
              <span className="material-symbols-outlined" style={{
                fontSize: '13px', color: '#a78bfa', flexShrink: 0,
                fontVariationSettings: "'FILL' 1",
              }}>terminal</span>
              <span style={{
                fontSize: '11px', fontFamily: 'var(--font-mono)',
                color: '#c4b5fd', lineHeight: 1.55, flex: 1,
                wordBreak: 'break-word', fontWeight: 600,
              }}>{block.text}</span>
            </div>
          );
        }
        if (block.type === 'done') {
          return <CompletionBanner key={idx} />;
        }
        if (block.type === 'error') {
          return (
            <div key={idx} style={{
              display: 'flex', alignItems: 'flex-start', gap: '8px',
              padding: '6px 10px',
              background: 'rgba(255,107,107,0.07)',
              border: '1px solid rgba(255,107,107,0.2)',
              borderRadius: '8px',
              margin: '3px 0',
            }}>
              <span className="material-symbols-outlined" style={{
                fontSize: '13px', color: '#ff6b6b', flexShrink: 0,
                fontVariationSettings: "'FILL' 1",
              }}>error</span>
              <span style={{
                fontSize: '11px', fontFamily: 'var(--font-mono)',
                color: '#fca5a5', lineHeight: 1.55, flex: 1,
                wordBreak: 'break-word',
              }}>{block.text}</span>
            </div>
          );
        }
        return <MarkdownContent key={idx} content={block.text} />;
      })}
    </div>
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
      {/* AI Avatar */}
      {!isUser && (
        <div style={{
          width: '30px', height: '30px', borderRadius: '50%',
          background: 'linear-gradient(135deg, #6366f1 0%, #a78bfa 100%)',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          flexShrink: 0, marginTop: '2px',
          boxShadow: '0 0 12px rgba(167,139,250,0.4)',
          border: '1px solid rgba(167,139,250,0.3)',
        }}>
          <span className="material-symbols-outlined" style={{
            fontSize: '16px', color: '#fff', fontVariationSettings: "'FILL' 1",
          }}>bolt</span>
        </div>
      )}

      <div style={{
        maxWidth: isUser ? '80%' : '92%',
        display: 'flex', flexDirection: 'column',
        gap: '4px',
        alignItems: isUser ? 'flex-end' : 'flex-start',
      }}>
        {/* Role label */}
        <span style={{
          fontSize: '10px',
          color: isUser ? 'rgba(99,102,241,0.7)' : 'rgba(167,139,250,0.7)',
          fontWeight: 600,
          letterSpacing: '0.5px',
          textTransform: 'uppercase',
          fontFamily: 'var(--font-sans)',
        }}>
          {isUser ? 'You' : 'AI Assistant'}
        </span>

        {/* Bubble */}
        <div style={{
          backgroundColor: isUser
            ? 'rgba(99,102,241,0.1)'
            : 'rgba(15,15,20,0.6)',
          border: `1px solid ${isUser
            ? 'rgba(99,102,241,0.22)'
            : 'rgba(148,163,184,0.1)'}`,
          borderRadius: isUser ? '16px 4px 16px 16px' : '4px 16px 16px 16px',
          padding: isUser ? '10px 14px' : '14px 16px',
          color: 'var(--color-on-surface)',
          lineHeight: 1.7,
          wordBreak: 'break-word',
          backdropFilter: 'blur(6px)',
          boxShadow: isUser
            ? '0 2px 8px rgba(99,102,241,0.1)'
            : '0 2px 12px rgba(0,0,0,0.25)',
          width: '100%',
        }}>
          {isEmpty ? (
            <TypingDots />
          ) : isUser ? (
            <p style={{ margin: 0, fontSize: '12.5px', lineHeight: 1.7, whiteSpace: 'pre-wrap' }}>
              {msg.content}
            </p>
          ) : (
            <RichAssistantMessage content={msg.content} isStreaming={msg.isStreaming} />
          )}
          {msg.isStreaming && msg.content && (
            <span className="terminal-cursor" style={{ marginLeft: '2px' }} />
          )}
        </div>

        {/* Timestamp */}
        <span style={{ fontSize: '10px', color: 'var(--color-on-surface-variant)', opacity: 0.35 }}>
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

  // Stateful parse — replaces broken per-chunk heuristic
  const mergedEntries = parseStreamLog(streamLog);
  const isDone = mergedEntries.some(e => e.type === 'done');

  return (
    <div style={{
      background: 'rgba(0,0,0,0.4)',
      border: '1px solid rgba(148,163,184,0.1)',
      borderRadius: '12px',
      overflow: 'hidden',
      backdropFilter: 'blur(8px)',
      boxShadow: '0 4px 16px rgba(0,0,0,0.3)',
    }}>
      {/* Panel header */}
      <div style={{
        display: 'flex', alignItems: 'center', gap: '8px',
        padding: '8px 14px',
        borderBottom: '1px solid rgba(148,163,184,0.08)',
        background: 'rgba(255,255,255,0.025)',
      }}>
        <div style={{
          width: '7px', height: '7px', borderRadius: '50%',
          backgroundColor: isDone ? '#34d399' : '#a78bfa',
          animation: isDone ? 'none' : 'cursor-blink 1.2s 0s infinite',
          boxShadow: isDone ? '0 0 8px rgba(52,211,153,0.8)' : '0 0 8px rgba(167,139,250,0.9)',
          transition: 'all 0.4s',
        }} />
        <span style={{
          fontSize: '10px', fontFamily: 'var(--font-mono)',
          color: isDone ? '#34d399' : '#94a3b8', letterSpacing: '0.8px',
          textTransform: 'uppercase', fontWeight: 700,
          transition: 'color 0.4s',
        }}>Agent Activity</span>
        <span style={{
          marginLeft: 'auto', fontSize: '9px',
          color: '#475569', fontFamily: 'var(--font-mono)',
        }}>{streamLog.length} events</span>
      </div>

      {/* Rich log entries */}
      <div style={{ maxHeight: '380px', overflowY: 'auto', padding: '8px 10px' }} className="no-scrollbar">
        {mergedEntries.map((entry, i) => {
          const isLatest = i === mergedEntries.length - 1;

          if (entry.type === 'done') {
            return <CompletionBanner key={i} />;
          }

          if (entry.type === 'file-list') {
            const listStr = entry.text.replace(/^listed files[:]?\s*/i, '');
            return <FileListDisplay key={i} fileList={listStr} />;
          }

          if (entry.type === 'code') {
            // Skip bare '{}' that follow event: done
            if (entry.text.trim() === '{}') return null;
            return <InlineCodeDisplay key={i} text={entry.text} />;
          }

          if (['file-writing', 'file-updated', 'file-reading', 'file-read-done'].includes(entry.type)) {
            return <FileOpCard key={i} type={entry.type} text={entry.text} />;
          }

          if (entry.type === 'command') {
            return (
              <div key={i} style={{
                display: 'flex', alignItems: 'center', gap: '8px',
                padding: '6px 10px',
                background: 'rgba(167,139,250,0.08)',
                border: '1px solid rgba(167,139,250,0.2)',
                borderRadius: '8px',
                margin: '3px 0',
              }}>
                <span className="material-symbols-outlined" style={{
                  fontSize: '13px', color: '#a78bfa', flexShrink: 0,
                  fontVariationSettings: "'FILL' 1",
                }}>terminal</span>
                <span style={{
                  fontSize: '11px', fontFamily: 'var(--font-mono)',
                  color: '#c4b5fd', lineHeight: 1.55, flex: 1,
                  wordBreak: 'break-word', fontWeight: 600,
                }}>{entry.text}</span>
              </div>
            );
          }

          if (entry.type === 'error') {
            return (
              <div key={i} style={{
                display: 'flex', alignItems: 'flex-start', gap: '8px',
                padding: '6px 10px',
                background: 'rgba(255,107,107,0.07)',
                border: '1px solid rgba(255,107,107,0.2)',
                borderRadius: '8px',
                margin: '3px 0',
              }}>
                <span className="material-symbols-outlined" style={{
                  fontSize: '13px', color: '#ff6b6b', flexShrink: 0,
                  fontVariationSettings: "'FILL' 1",
                }}>error</span>
                <span style={{
                  fontSize: '11px', fontFamily: 'var(--font-mono)',
                  color: '#fca5a5', lineHeight: 1.55, flex: 1,
                  wordBreak: 'break-word',
                }}>{entry.text}</span>
              </div>
            );
          }

          // Generic log row
          const { icon, color, bg } = classifyLog(entry.text);
          return (
            <div key={i} style={{
              display: 'flex', alignItems: 'flex-start', gap: '8px',
              padding: '5px 8px',
              background: isLatest ? bg : 'transparent',
              borderRadius: '6px',
              transition: 'background 0.2s',
              borderLeft: isLatest ? `2px solid ${color}` : '2px solid transparent',
              marginBottom: '1px',
            }}>
              <span className="material-symbols-outlined" style={{
                fontSize: '13px', color, flexShrink: 0,
                marginTop: '2px', fontVariationSettings: "'FILL' 1",
              }}>{icon}</span>
              <span style={{
                fontSize: '11px', fontFamily: 'var(--font-mono)',
                color: '#cbd5e1', lineHeight: 1.55, flex: 1,
                wordBreak: 'break-word',
              }}>{entry.text}</span>
              <span style={{
                fontSize: '9px', color: '#475569', flexShrink: 0,
                fontFamily: 'var(--font-mono)', marginTop: '2px',
              }}>{formatTime(entry.time)}</span>
            </div>
          );
        })}
        <div ref={logEndRef} />
      </div>
    </div>
  );
}

// ─── Empty State ──────────────────────────────────────────────────────────────
function EmptyState({ onQuickAction }) {
  return (
    <div style={{
      flex: 1,
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      justifyContent: 'center',
      gap: '20px',
      padding: '24px',
      opacity: 0.85,
    }}>
      {/* AI Icon */}
      <div style={{
        width: '56px', height: '56px', borderRadius: '50%',
        background: 'linear-gradient(135deg, #6366f1 0%, #a78bfa 100%)',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        boxShadow: '0 0 24px rgba(167,139,250,0.35)',
        border: '1px solid rgba(167,139,250,0.3)',
      }}>
        <span className="material-symbols-outlined" style={{
          fontSize: '28px', color: '#fff', fontVariationSettings: "'FILL' 1",
        }}>auto_awesome</span>
      </div>

      <div style={{ textAlign: 'center' }}>
        <h3 style={{
          fontSize: '14px', fontWeight: 700, color: 'var(--color-on-surface)',
          marginBottom: '6px', fontFamily: 'var(--font-sans)',
        }}>AI Code Assistant</h3>
        <p style={{
          fontSize: '12px', color: 'var(--color-on-surface-variant)',
          lineHeight: 1.6, maxWidth: '220px',
        }}>
          Ask me to build features, fix bugs, refactor code, or explain anything in your project.
        </p>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', width: '100%' }}>
        <p style={{ fontSize: '10px', color: 'var(--color-on-surface-variant)', opacity: 0.5, textAlign: 'center', textTransform: 'uppercase', letterSpacing: '1px', marginBottom: '2px' }}>
          Try asking
        </p>
        {QUICK_ACTIONS.map(({ label, icon }) => (
          <button
            key={label}
            onClick={() => onQuickAction(label)}
            style={{
              display: 'flex', alignItems: 'center', gap: '8px',
              backgroundColor: 'rgba(255,255,255,0.03)',
              border: '1px solid rgba(167,139,250,0.15)',
              color: 'var(--color-on-surface-variant)',
              fontSize: '11.5px', padding: '9px 12px',
              borderRadius: '8px', fontFamily: 'var(--font-sans)',
              cursor: 'pointer', transition: 'all 0.15s', textAlign: 'left',
              width: '100%',
            }}
            onMouseEnter={e => {
              e.currentTarget.style.backgroundColor = 'rgba(167,139,250,0.08)';
              e.currentTarget.style.borderColor = 'rgba(167,139,250,0.3)';
              e.currentTarget.style.color = 'var(--color-on-surface)';
            }}
            onMouseLeave={e => {
              e.currentTarget.style.backgroundColor = 'rgba(255,255,255,0.03)';
              e.currentTarget.style.borderColor = 'rgba(167,139,250,0.15)';
              e.currentTarget.style.color = 'var(--color-on-surface-variant)';
            }}
          >
            <span className="material-symbols-outlined" style={{
              fontSize: '14px', color: '#a78bfa', fontVariationSettings: "'FILL' 1", flexShrink: 0,
            }}>{icon}</span>
            {label}
          </button>
        ))}
      </div>
    </div>
  );
}

// ─── Main Component ───────────────────────────────────────────────────────────
export default function AIChat({ onFilesUpdated, width, onResize }) {
  const dispatch = useDispatch();
  const messagesEndRef = useRef(null);
  const textareaRef = useRef(null);
  const resizerRef = useRef(null);
  const isDraggingRef = useRef(false);
  const startXRef = useRef(0);
  const startWidthRef = useRef(0);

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

  // ── Resize handle drag ──
  const handleResizerMouseDown = useCallback((e) => {
    e.preventDefault();
    isDraggingRef.current = true;
    startXRef.current = e.clientX;
    startWidthRef.current = width || 300;
    document.body.style.cursor = 'col-resize';
    document.body.style.userSelect = 'none';

    const onMove = (ev) => {
      if (!isDraggingRef.current) return;
      const delta = startXRef.current - ev.clientX; // dragging left = growing width
      const newWidth = Math.max(240, Math.min(600, startWidthRef.current + delta));
      onResize?.(newWidth);
    };
    const onUp = () => {
      isDraggingRef.current = false;
      document.body.style.cursor = '';
      document.body.style.userSelect = '';
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  }, [width, onResize]);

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
      display: 'flex', flexDirection: 'column', height: '100%',
      backgroundColor: 'var(--color-surface-low)',
      position: 'relative',
    }}>
      {/* ── Resize Handle (left edge) ── */}
      {onResize && (
        <div
          ref={resizerRef}
          onMouseDown={handleResizerMouseDown}
          title="Drag to resize AI panel"
          style={{
            position: 'absolute',
            left: 0, top: 0, bottom: 0,
            width: '4px',
            cursor: 'col-resize',
            zIndex: 10,
            transition: 'background 0.15s',
            background: 'transparent',
          }}
          onMouseEnter={e => e.currentTarget.style.background = 'rgba(167,139,250,0.35)'}
          onMouseLeave={e => e.currentTarget.style.background = 'transparent'}
        />
      )}
      {/* ── Header ── */}
      <div style={{
        padding: '11px 16px',
        borderBottom: '1px solid var(--color-outline-variant)',
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        backgroundColor: 'var(--color-surface-container)',
        flexShrink: 0,
        background: 'linear-gradient(180deg, rgba(99,102,241,0.06) 0%, var(--color-surface-container) 100%)',
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <div style={{
            width: '8px', height: '8px', borderRadius: '50%',
            background: isStreaming
              ? 'linear-gradient(135deg,#a78bfa,#6366f1)'
              : 'linear-gradient(135deg,#34d399,#10b981)',
            boxShadow: isStreaming
              ? '0 0 10px rgba(167,139,250,0.8)'
              : '0 0 10px rgba(52,211,153,0.7)',
            animation: isStreaming ? 'cursor-blink 1.2s 0s infinite' : 'none',
          }} />
          <h3 style={{
            fontFamily: 'var(--font-sans)', fontSize: '13px', fontWeight: 700,
            color: 'var(--color-primary)',
          }}>AI Assistant</h3>
          {isStreaming && (
            <span style={{
              fontSize: '9px', color: '#a78bfa',
              backgroundColor: 'rgba(167,139,250,0.12)',
              border: '1px solid rgba(167,139,250,0.3)',
              padding: '2px 8px', borderRadius: '10px',
              letterSpacing: '1px', fontWeight: 700, textTransform: 'uppercase',
            }}>Working</span>
          )}
        </div>

        {isStreaming ? (
          <button
            onClick={handleCancel}
            title="Cancel"
            style={{
              color: '#ff6b6b', display: 'flex', alignItems: 'center', gap: '5px',
              fontSize: '11px', background: 'rgba(255,107,107,0.08)',
              border: '1px solid rgba(255,107,107,0.2)', borderRadius: '6px',
              padding: '4px 10px', cursor: 'pointer',
            }}
          >
            <span className="material-symbols-outlined" style={{ fontSize: '15px' }}>stop_circle</span>
            Stop
          </button>
        ) : (
          <button
            title="Options"
            style={{ color: 'var(--color-on-surface-variant)', background: 'none', border: 'none', cursor: 'pointer' }}
            onMouseEnter={e => e.currentTarget.style.color = 'var(--color-on-surface)'}
            onMouseLeave={e => e.currentTarget.style.color = 'var(--color-on-surface-variant)'}
          >
            <span className="material-symbols-outlined" style={{ fontSize: '18px' }}>more_vert</span>
          </button>
        )}
      </div>

      {/* ── Messages ── */}
      <div style={{
        flex: 1, overflowY: 'auto', padding: '16px 14px',
        display: 'flex', flexDirection: 'column', gap: '20px',
      }} className="no-scrollbar">

        {/* Empty state */}
        {messages.length === 0 && showQuickActions && (
          <EmptyState onQuickAction={handleSend} />
        )}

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
        padding: '12px 14px',
        backgroundColor: 'var(--color-surface-container)',
        borderTop: '1px solid var(--color-outline-variant)',
        flexShrink: 0,
      }}>
        {/* Text Input */}
        <div style={{ position: 'relative' }}>
          <textarea
            ref={textareaRef}
            id="ai-chat-input"
            value={input}
            onChange={e => dispatch(setInput(e.target.value))}
            onKeyDown={handleKeyDown}
            placeholder="Ask AI to build, fix, or explain… (Enter to send)"
            disabled={isStreaming}
            rows={3}
            style={{
              width: '100%',
              backgroundColor: 'var(--color-surface-lowest)',
              border: '1px solid var(--color-outline-variant)',
              borderRadius: '12px',
              padding: '11px 48px 11px 14px',
              color: 'var(--color-on-surface)',
              fontSize: '12.5px',
              resize: 'none',
              fontFamily: 'var(--font-sans)',
              lineHeight: 1.6,
              transition: 'border-color 0.15s, box-shadow 0.15s',
              opacity: isStreaming ? 0.6 : 1,
              boxSizing: 'border-box',
            }}
            onFocus={e => {
              e.target.style.borderColor = 'rgba(167,139,250,0.5)';
              e.target.style.boxShadow = '0 0 0 3px rgba(167,139,250,0.08)';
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
              position: 'absolute', right: '8px', top: '50%',
              transform: 'translateY(-50%)',
              width: '34px', height: '34px',
              background: input.trim() && !isStreaming
                ? 'linear-gradient(135deg,#6366f1,#a78bfa)'
                : 'var(--color-surface-highest)',
              color: input.trim() && !isStreaming ? '#fff' : 'var(--color-on-surface-variant)',
              borderRadius: '9px', display: 'flex',
              alignItems: 'center', justifyContent: 'center',
              transition: 'all 0.15s',
              opacity: isStreaming ? 0.5 : 1,
              border: 'none',
              cursor: input.trim() && !isStreaming ? 'pointer' : 'not-allowed',
              boxShadow: input.trim() && !isStreaming ? '0 0 14px rgba(99,102,241,0.5)' : 'none',
            }}
          >
            <span className="material-symbols-outlined" style={{ fontSize: '17px', fontVariationSettings: "'FILL' 1" }}>send</span>
          </button>
        </div>

        <p style={{
          fontSize: '10px', color: 'var(--color-on-surface-variant)',
          opacity: 0.3, marginTop: '7px', textAlign: 'center',
        }}>
          Shift+Enter for new line · AI modifies your project files
        </p>
      </div>
    </div>
  );
}
