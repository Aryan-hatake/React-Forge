import React, { useState, useRef, useEffect } from 'react';
import { useSelector, useDispatch } from 'react-redux';
import { selectSidebarActivePanel, setSidebarActivePanel } from '../store/uiSlice';
import { createFileThunk, selectCreating, selectCreateError, selectActiveFile } from '../store/fileTreeSlice';
import { selectAgentUrl } from '../store/sandboxSlice';

const FILE_ICONS = {
  jsx: { icon: 'javascript', color: '#61DAFB' },
  tsx: { icon: 'javascript', color: '#3178C6' },
  js: { icon: 'javascript', color: '#F7DF1E' },
  ts: { icon: 'javascript', color: '#3178C6' },
  css: { icon: 'css', color: '#264DE4' },
  html: { icon: 'html', color: '#E44D26' },
  json: { icon: 'data_object', color: '#CBB69F' },
  md: { icon: 'description', color: '#82AAFF' },
  svg: { icon: 'image', color: '#FFB86C' },
  png: { icon: 'image', color: '#FFB86C' },
  jpg: { icon: 'image', color: '#FFB86C' },
  lock: { icon: 'lock', color: '#6A9955' },
  gitignore: { icon: 'commit', color: '#F05033' },
  dockerignore: { icon: 'directions_boat', color: '#0DB7ED' },
  dockerfile: { icon: 'directions_boat', color: '#0DB7ED' },
};

const HIDDEN_FILES = ['node_modules', '.git'];

function getFileIcon(name) {
  const lower = name.toLowerCase();
  if (lower === 'dockerfile') return FILE_ICONS.dockerfile;
  if (lower === '.gitignore') return FILE_ICONS.gitignore;
  if (lower === '.dockerignore') return FILE_ICONS.dockerignore;
  const ext = name.split('.').pop()?.toLowerCase();
  return FILE_ICONS[ext] || { icon: 'description', color: 'var(--color-on-surface-variant)' };
}

function TreeNode({ node, depth, activeFile, onFileOpen }) {
  // Folder expand/collapse is local — purely ephemeral UI for each node instance
  const [expanded, setExpanded] = useState(depth < 2);
  const childNodes = Object.values(node.children || {})
    .filter(c => !HIDDEN_FILES.includes(c.name))
    .sort((a, b) => {
      if (a.isDir && !b.isDir) return -1;
      if (!a.isDir && b.isDir) return 1;
      return a.name.localeCompare(b.name);
    });

  if (node.name === '/') {
    return (
      <div>
        {childNodes.map(child => (
          <TreeNode
            key={child.path}
            node={child}
            depth={depth}
            activeFile={activeFile}
            onFileOpen={onFileOpen}
          />
        ))}
      </div>
    );
  }

  const isActive = activeFile === node.path;
  const indent = depth * 12;
  const fileInfo = getFileIcon(node.name);

  if (node.isDir) {
    return (
      <div>
        <div
          onClick={() => setExpanded(e => !e)}
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '4px',
            padding: '3px 8px',
            paddingLeft: `${8 + indent}px`,
            cursor: 'pointer',
            color: 'var(--color-on-surface)',
            fontSize: '12px',
            fontFamily: 'var(--font-mono)',
            userSelect: 'none',
            borderRadius: '4px',
          }}
          onMouseEnter={e => e.currentTarget.style.backgroundColor = 'rgba(255,255,255,0.04)'}
          onMouseLeave={e => e.currentTarget.style.backgroundColor = 'transparent'}
        >
          <span className="material-symbols-outlined" style={{ fontSize: '14px', color: 'var(--color-on-surface-variant)' }}>
            {expanded ? 'expand_more' : 'chevron_right'}
          </span>
          <span className="material-symbols-outlined" style={{
            fontSize: '14px',
            color: 'var(--color-primary-fixed)',
            fontVariationSettings: expanded ? "'FILL' 1" : "'FILL' 0",
          }}>
            {expanded ? 'folder_open' : 'folder'}
          </span>
          {node.name}
        </div>
        {expanded && (
          <div>
            {childNodes.map(child => (
              <TreeNode
                key={child.path}
                node={child}
                depth={depth + 1}
                activeFile={activeFile}
                onFileOpen={onFileOpen}
              />
            ))}
          </div>
        )}
      </div>
    );
  }

  return (
    <div
      onClick={() => onFileOpen(node.path)}
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: '6px',
        padding: '3px 8px',
        paddingLeft: `${8 + indent + 18}px`,
        cursor: 'pointer',
        backgroundColor: isActive ? 'rgba(29, 226, 150, 0.08)' : 'transparent',
        color: isActive ? 'var(--color-primary-fixed)' : 'var(--color-on-surface-variant)',
        fontSize: '12px',
        fontFamily: 'var(--font-mono)',
        borderRadius: '4px',
        transition: 'background-color 0.1s',
      }}
      onMouseEnter={e => {
        if (!isActive) e.currentTarget.style.backgroundColor = 'rgba(255,255,255,0.04)';
        e.currentTarget.style.color = 'var(--color-on-surface)';
      }}
      onMouseLeave={e => {
        if (!isActive) e.currentTarget.style.backgroundColor = 'transparent';
        e.currentTarget.style.color = isActive ? 'var(--color-primary-fixed)' : 'var(--color-on-surface-variant)';
      }}
    >
      <span className="material-symbols-outlined" style={{ fontSize: '14px', color: fileInfo.color }}>
        {fileInfo.icon}
      </span>
      {node.name}
    </div>
  );
}

export default function Sidebar({ tree, activeFile, onFileOpen, treeLoading }) {
  const dispatch = useDispatch();
  const activePanel = useSelector(selectSidebarActivePanel);
  const agentUrl = useSelector(selectAgentUrl);
  const creating = useSelector(selectCreating);
  const createError = useSelector(selectCreateError);

  // ── New File input state ──
  const [showNewFileInput, setShowNewFileInput] = useState(false);
  const [newFileName, setNewFileName] = useState('');
  const [inputError, setInputError] = useState('');
  const inputRef = useRef(null);

  useEffect(() => {
    if (showNewFileInput && inputRef.current) {
      inputRef.current.focus();
    }
  }, [showNewFileInput]);

  const handleNewFileSubmit = async () => {
    const trimmed = newFileName.trim();
    if (!trimmed) {
      setShowNewFileInput(false);
      setNewFileName('');
      setInputError('');
      return;
    }
    // Build an absolute-style path for the sandbox
    const filePath = trimmed.startsWith('/') ? trimmed : `/${trimmed}`;
    setInputError('');
    const result = await dispatch(createFileThunk({ agentUrl, filePath, content: '' }));
    if (createFileThunk.fulfilled.match(result)) {
      setShowNewFileInput(false);
      setNewFileName('');
    } else {
      setInputError(result.payload || 'Failed to create file');
    }
  };

  const handleInputKeyDown = (e) => {
    if (e.key === 'Enter') handleNewFileSubmit();
    if (e.key === 'Escape') {
      setShowNewFileInput(false);
      setNewFileName('');
      setInputError('');
    }
  };

  const iconBtns = [
    { id: 'files', icon: 'description', label: 'Explorer' },
    { id: 'search', icon: 'search', label: 'Search' },
    { id: 'git', icon: 'account_tree', label: 'Source Control' },
  ];

  return (
    <div style={{
      display: 'flex',
      height: '100%',
      borderRight: '1px solid var(--color-outline-variant)',
      backgroundColor: 'var(--color-surface-low)',
      overflow: 'hidden',
    }}>
      {/* Icon Rail */}
      <div style={{
        width: '48px',
        borderRight: '1px solid var(--color-outline-variant)',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        padding: '16px 0',
        gap: '8px',
        backgroundColor: 'var(--color-surface-container)',
        flexShrink: 0,
      }}>
        {iconBtns.map(btn => (
          <button
            key={btn.id}
            title={btn.label}
            onClick={() => dispatch(setSidebarActivePanel(btn.id))}
            style={{
              width: '36px',
              height: '36px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              borderRadius: '8px',
              color: activePanel === btn.id ? 'var(--color-primary-fixed)' : 'var(--color-on-surface-variant)',
              backgroundColor: activePanel === btn.id ? 'rgba(29, 226, 150, 0.12)' : 'transparent',
            }}
            onMouseEnter={e => {
              if (activePanel !== btn.id) e.currentTarget.style.color = 'var(--color-on-surface)';
            }}
            onMouseLeave={e => {
              if (activePanel !== btn.id) e.currentTarget.style.color = 'var(--color-on-surface-variant)';
            }}
          >
            <span className="material-symbols-outlined" style={{ fontSize: '22px' }}>{btn.icon}</span>
          </button>
        ))}
        <div style={{ marginTop: 'auto' }}>
          <button
            title="User"
            style={{
              width: '36px',
              height: '36px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              borderRadius: '8px',
              color: 'var(--color-on-surface-variant)',
              opacity: 0.4,
            }}
          >
            <span className="material-symbols-outlined" style={{ fontSize: '22px' }}>person</span>
          </button>
        </div>
      </div>

      {/* Panel Content */}
      {activePanel === 'files' && (
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
          {/* Panel Header */}
          <div style={{
            padding: '8px 12px',
            backgroundColor: 'var(--color-surface-high)',
            borderBottom: '1px solid var(--color-outline-variant)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexShrink: 0,
          }}>
            <span style={{
              fontSize: '10px',
              fontWeight: '600',
              color: 'var(--color-on-surface-variant)',
              opacity: 0.7,
              letterSpacing: '1.5px',
              textTransform: 'uppercase',
            }}>EXPLORADOR</span>
            <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
              {/* New File button */}
              <button
                id="sidebar-new-file-btn"
                title="New File"
                onClick={() => { setShowNewFileInput(v => !v); setNewFileName(''); setInputError(''); }}
                style={{
                  width: '22px',
                  height: '22px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  borderRadius: '4px',
                  color: showNewFileInput
                    ? 'var(--color-primary-fixed)'
                    : 'var(--color-on-surface-variant)',
                  backgroundColor: showNewFileInput
                    ? 'rgba(29,226,150,0.12)'
                    : 'transparent',
                  transition: 'color 0.15s, background 0.15s',
                }}
                onMouseEnter={e => { if (!showNewFileInput) e.currentTarget.style.color = 'var(--color-on-surface)'; }}
                onMouseLeave={e => { if (!showNewFileInput) e.currentTarget.style.color = 'var(--color-on-surface-variant)'; }}
              >
                <span className="material-symbols-outlined" style={{ fontSize: '16px' }}>note_add</span>
              </button>
              <span className="material-symbols-outlined" style={{ fontSize: '14px', color: 'var(--color-on-surface-variant)' }}>
                more_horiz
              </span>
            </div>
          </div>

          {/* New File inline input */}
          {showNewFileInput && (
            <div style={{
              padding: '6px 8px',
              borderBottom: '1px solid var(--color-outline-variant)',
              backgroundColor: 'var(--color-surface-container)',
              flexShrink: 0,
            }}>
              <div style={{
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
                backgroundColor: 'rgba(255,255,255,0.04)',
                borderRadius: '6px',
                border: `1px solid ${inputError ? 'var(--color-error)' : 'rgba(29,226,150,0.35)'}`,
                padding: '4px 8px',
              }}>
                <span className="material-symbols-outlined" style={{ fontSize: '13px', color: 'var(--color-primary-fixed)', flexShrink: 0 }}>description</span>
                <input
                  ref={inputRef}
                  id="sidebar-new-file-input"
                  value={newFileName}
                  onChange={e => { setNewFileName(e.target.value); setInputError(''); }}
                  onKeyDown={handleInputKeyDown}
                  onBlur={handleNewFileSubmit}
                  placeholder="filename.jsx"
                  style={{
                    flex: 1,
                    background: 'none',
                    border: 'none',
                    outline: 'none',
                    color: 'var(--color-on-surface)',
                    fontSize: '12px',
                    fontFamily: 'var(--font-mono)',
                  }}
                />
                {creating && (
                  <div style={{
                    width: '12px',
                    height: '12px',
                    borderRadius: '50%',
                    border: '2px solid transparent',
                    borderTopColor: 'var(--color-primary-fixed)',
                    animation: 'spin-slow 0.8s linear infinite',
                    flexShrink: 0,
                  }} />
                )}
              </div>
              {inputError && (
                <p style={{
                  fontSize: '10px',
                  color: 'var(--color-error)',
                  marginTop: '4px',
                  paddingLeft: '2px',
                }}
                >{inputError}</p>
              )}
              <p style={{
                fontSize: '10px',
                color: 'var(--color-on-surface-variant)',
                opacity: 0.5,
                marginTop: '4px',
                paddingLeft: '2px',
              }}>Press Enter to confirm • Esc to cancel</p>
            </div>
          )}

          {/* File Tree */}
          <div style={{
            flex: 1,
            overflowY: 'auto',
            padding: '8px 4px',
          }}>
            {treeLoading ? (
              <div style={{
                display: 'flex',
                flexDirection: 'column',
                gap: '6px',
                padding: '8px',
              }}>
                {[1, 2, 3, 4, 5].map(i => (
                  <div key={i} style={{
                    height: '18px',
                    backgroundColor: 'rgba(255,255,255,0.05)',
                    borderRadius: '4px',
                    width: `${60 + i * 8}%`,
                    animation: 'pulse-glow 1.5s infinite',
                  }} />
                ))}
              </div>
            ) : (
              <TreeNode
                node={tree}
                depth={0}
                activeFile={activeFile}
                onFileOpen={onFileOpen}
              />
            )}
          </div>
        </div>
      )}
    </div>
  );
}
