import React, { useEffect, useRef, useState, useCallback } from 'react';
import { useSelector, useDispatch } from 'react-redux';
import { useNavigate, useParams } from 'react-router-dom';
import './index.css';

// ── Pages ──────────────────────────────────────────────────────────────────
import LoginPage from './pages/LoginPage';
import DashboardPage from './pages/DashboardPage';

// ── Redux ──────────────────────────────────────────────────────────────────
import {
  initSandboxThunk, checkAuthThunk, fetchProjectsThunk,
  selectSandboxId, selectAgentUrl, selectPreviewUrl,
  selectSandboxLoading, selectSandboxError,
  selectUser, selectAuthChecked, selectUserAuthLoading, selectProjects, selectProjectsLoading,
  clearSandbox, restoreSandboxFromUrl, verifySandboxThunk,
} from './store/sandboxSlice';
import { fetchFileListThunk, openFileThunk, saveFileThunk, closeTab, updateContent, updateContentThunk, clearFileTree, selectTree, selectOpenTabs, selectActiveFile, selectCurrentFileContent, selectLoadingFile, selectSaving, selectTreeLoading, selectFiles } from './store/fileTreeSlice';
import { clearAIChat } from './store/aiSlice';
import { selectMobilePanelActive, setMobilePanelActive } from './store/uiSlice';

// ── Components ─────────────────────────────────────────────────────────────
import Topbar from './components/Topbar';
import Sidebar from './components/Sidebar';
import Editor from './components/Editor';
import Preview from './components/Preview';
import Terminal from './components/Terminal';
import AIChat from './components/AIChat';
import StatusBar from './components/StatusBar';
import PacmanLoader from './components/PacmanLoader';

// ── Loading Screen ─────────────────────────────────────────────────────────
function LoadingScreen({ message }) {
  return (
    <div style={{
      position: 'fixed',
      inset: 0,
      backgroundColor: 'var(--color-background)',
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      justifyContent: 'center',
      gap: '24px',
      zIndex: 100,
    }}>
      {/* Animated logo */}
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '16px' }}>
        <div style={{ position: 'relative', width: '64px', height: '64px' }}>
          {/* Outer ring */}
          <div style={{
            position: 'absolute',
            inset: 0,
            borderRadius: '50%',
            border: '2px solid transparent',
            borderTopColor: 'var(--color-primary-fixed)',
            borderRightColor: 'var(--color-primary-fixed)',
            animation: 'spin-slow 1.5s linear infinite',
          }} />
          {/* Inner icon */}
          <div style={{
            position: 'absolute',
            inset: '8px',
            borderRadius: '50%',
            backgroundColor: 'rgba(29, 226, 150, 0.1)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}>
            <span className="material-symbols-outlined" style={{
              fontSize: '28px',
              color: 'var(--color-primary-fixed)',
              fontVariationSettings: "'FILL' 1",
            }}>dataset</span>
          </div>
        </div>

        <div style={{ textAlign: 'center' }}>
          <h1 style={{
            fontFamily: 'var(--font-display)',
            fontSize: '24px',
            color: 'var(--color-primary)',
            letterSpacing: '-0.5px',
            textTransform: 'uppercase',
            marginBottom: '8px',
          }}>ReactForge</h1>
          <p style={{
            fontSize: '13px',
            color: 'var(--color-on-surface-variant)',
            opacity: 0.7,
          }}>{message || 'Starting sandbox...'}</p>
        </div>
      </div>

      {/* Progress dots */}
      <div style={{ display: 'flex', gap: '6px' }}>
        {[0, 0.2, 0.4].map((delay, i) => (
          <div key={i} style={{
            width: '6px',
            height: '6px',
            borderRadius: '50%',
            backgroundColor: 'var(--color-primary-fixed)',
            opacity: 0.5,
            animation: `cursor-blink 1s ${delay}s infinite`,
          }} />
        ))}
      </div>

      {/* Steps */}
      <div style={{
        padding: '16px 24px',
        backgroundColor: 'var(--color-surface-container)',
        borderRadius: '12px',
        border: '1px solid var(--color-outline-variant)',
        maxWidth: '320px',
        width: '100%',
      }}>
        {[
          'Allocating sandbox container',
          'Installing Node.js dependencies',
          'Starting dev server',
        ].map((step, i) => (
          <div key={i} style={{
            display: 'flex',
            alignItems: 'center',
            gap: '10px',
            padding: '6px 0',
            fontSize: '12px',
            color: 'var(--color-on-surface-variant)',
            opacity: 0.7,
          }}>
            <span className="material-symbols-outlined" style={{
              fontSize: '14px',
              color: 'var(--color-primary-fixed)',
              fontVariationSettings: "'FILL' 1",
            }}>check_circle</span>
            {step}
          </div>
        ))}
      </div>
    </div>
  );
}

// ── Sandbox Welcome Screen ─────────────────────────────────────────────────
function SandboxWelcome({ onCreate, isCreating }) {
  return (
    <div style={{
      position: 'fixed',
      inset: 0,
      backgroundColor: 'var(--color-background)',
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      justifyContent: 'center',
      gap: '32px',
      padding: '24px',
      zIndex: 100,
    }}>
      {/* Animated logo */}
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '20px' }}>
        <div style={{ position: 'relative', width: '80px', height: '80px' }}>
          {/* Outer glow ring */}
          <div style={{
            position: 'absolute',
            inset: '-6px',
            borderRadius: '50%',
            background: 'radial-gradient(circle, rgba(29,226,150,0.15) 0%, transparent 70%)',
            animation: 'pulse-glow 2.5s ease-in-out infinite',
          }} />
          {/* Spinning ring */}
          <div style={{
            position: 'absolute',
            inset: 0,
            borderRadius: '50%',
            border: '2px solid transparent',
            borderTopColor: 'var(--color-primary-fixed)',
            borderRightColor: 'var(--color-primary-fixed)',
            opacity: 0.6,
            animation: 'spin-slow 3s linear infinite',
          }} />
          {/* Inner icon */}
          <div style={{
            position: 'absolute',
            inset: '10px',
            borderRadius: '50%',
            backgroundColor: 'rgba(29, 226, 150, 0.12)',
            border: '1px solid rgba(29,226,150,0.2)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}>
            <span className="material-symbols-outlined" style={{
              fontSize: '32px',
              color: 'var(--color-primary-fixed)',
              fontVariationSettings: "'FILL' 1",
            }}>dataset</span>
          </div>
        </div>

        {/* Branding */}
        <div style={{ textAlign: 'center' }}>
          <h1 style={{
            fontFamily: 'var(--font-display)',
            fontSize: '32px',
            fontWeight: '800',
            color: 'var(--color-primary)',
            letterSpacing: '-1px',
            textTransform: 'uppercase',
            marginBottom: '8px',
            background: 'linear-gradient(135deg, var(--color-primary) 0%, var(--color-primary-fixed) 100%)',
            WebkitBackgroundClip: 'text',
            WebkitTextFillColor: 'transparent',
          }}>ReactForge</h1>
          <p style={{
            fontSize: '14px',
            color: 'var(--color-on-surface-variant)',
            opacity: 0.75,
            maxWidth: '360px',
            lineHeight: '1.6',
          }}>
            A cloud-powered React IDE. Spin up an isolated sandbox environment to start coding instantly.
          </p>
        </div>
      </div>

      {/* Features */}
      <div style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(3, 1fr)',
        gap: '12px',
        maxWidth: '520px',
        width: '100%',
      }}>
        {[
          { icon: 'terminal', label: 'Live Terminal', desc: 'Full shell access' },
          { icon: 'auto_awesome', label: 'AI Copilot', desc: 'Intelligent code help' },
          { icon: 'visibility', label: 'Live Preview', desc: 'Instant hot reload' },
        ].map(({ icon, label, desc }) => (
          <div key={label} style={{
            padding: '14px 12px',
            backgroundColor: 'var(--color-surface-container)',
            borderRadius: '12px',
            border: '1px solid var(--color-outline-variant)',
            textAlign: 'center',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: '6px',
            transition: 'border-color 0.2s, background 0.2s',
          }}>
            <span className="material-symbols-outlined" style={{
              fontSize: '22px',
              color: 'var(--color-primary-fixed)',
              fontVariationSettings: "'FILL' 1",
            }}>{icon}</span>
            <span style={{ fontSize: '11px', fontWeight: '700', color: 'var(--color-on-surface)', letterSpacing: '0.3px' }}>{label}</span>
            <span style={{ fontSize: '10px', color: 'var(--color-on-surface-variant)', opacity: 0.65 }}>{desc}</span>
          </div>
        ))}
      </div>

      {/* CTA Button */}
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '12px' }}>
        <button
          id="create-sandbox-btn"
          onClick={onCreate}
          disabled={isCreating}
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '10px',
            padding: '14px 32px',
            background: isCreating
              ? 'rgba(29,226,150,0.25)'
              : 'linear-gradient(135deg, var(--color-primary-fixed) 0%, #0fb87a 100%)',
            color: isCreating ? 'var(--color-primary-fixed)' : '#0a1f14',
            borderRadius: '12px',
            fontSize: '15px',
            fontWeight: '700',
            letterSpacing: '0.3px',
            cursor: isCreating ? 'not-allowed' : 'pointer',
            boxShadow: isCreating ? 'none' : '0 4px 24px rgba(29,226,150,0.35)',
            transition: 'transform 0.15s, box-shadow 0.15s, opacity 0.15s',
            border: '1px solid rgba(29,226,150,0.4)',
            opacity: isCreating ? 0.8 : 1,
          }}
          onMouseEnter={e => { if (!isCreating) e.currentTarget.style.transform = 'translateY(-2px)'; }}
          onMouseLeave={e => { e.currentTarget.style.transform = 'translateY(0)'; }}
        >
          {isCreating ? (
            <>
              <div style={{
                width: '16px',
                height: '16px',
                borderRadius: '50%',
                border: '2px solid transparent',
                borderTopColor: 'var(--color-primary-fixed)',
                animation: 'spin-slow 0.8s linear infinite',
                flexShrink: 0,
              }} />
              Provisioning Sandbox...
            </>
          ) : (
            <>
              <span className="material-symbols-outlined" style={{
                fontSize: '20px',
                fontVariationSettings: "'FILL' 1",
              }}>rocket_launch</span>
              Create Sandbox
            </>
          )}
        </button>
        <p style={{
          fontSize: '11px',
          color: 'var(--color-on-surface-variant)',
          opacity: 0.5,
        }}>Takes ~10 seconds to provision your environment</p>
      </div>

      {/* Animation keyframes */}
      <style>{`
        @keyframes pulse-glow {
          0%, 100% { transform: scale(1); opacity: 0.6; }
          50% { transform: scale(1.15); opacity: 1; }
        }
      `}</style>
    </div>
  );
}

// ── Error Screen ───────────────────────────────────────────────────────────
function ErrorScreen({ error, onRetry }) {
  return (
    <div style={{
      position: 'fixed',
      inset: 0,
      backgroundColor: 'var(--color-background)',
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      justifyContent: 'center',
      gap: '16px',
    }}>
      <span className="material-symbols-outlined" style={{
        fontSize: '48px',
        color: 'var(--color-error)',
      }}>error</span>
      <h2 style={{ color: 'var(--color-primary)', fontSize: '18px' }}>Sandbox Failed to Start</h2>
      <p style={{ color: 'var(--color-on-surface-variant)', fontSize: '13px', maxWidth: '400px', textAlign: 'center' }}>
        {error}
      </p>
      <button
        onClick={onRetry}
        style={{
          backgroundColor: 'var(--color-primary-fixed)',
          color: 'var(--color-on-primary)',
          padding: '10px 24px',
          borderRadius: '8px',
          fontSize: '13px',
          fontWeight: '600',
          display: 'flex',
          alignItems: 'center',
          gap: '8px',
        }}
      >
        <span className="material-symbols-outlined" style={{ fontSize: '18px' }}>refresh</span>
        Retry
      </button>
    </div>
  );
}

// ── Mobile Tab Panel ───────────────────────────────────────────────────────
function MobilePanel({ panels, activeTab, setActiveTab }) {
  const current = panels.find(p => p.id === activeTab);

  return (
    <div style={{ flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
      {/* Tab Bar */}
      <div style={{
        display: 'flex',
        backgroundColor: 'var(--color-surface-container)',
        borderBottom: '1px solid var(--color-outline-variant)',
        overflowX: 'auto',
        flexShrink: 0,
      }} className="no-scrollbar">
        {panels.map(panel => (
          <button
            key={panel.id}
            onClick={() => setActiveTab(panel.id)}
            style={{
              flex: 1,
              minWidth: '70px',
              padding: '12px 4px 8px',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: '4px',
              borderBottom: activeTab === panel.id
                ? '2px solid var(--color-primary-fixed)'
                : '2px solid transparent',
              color: activeTab === panel.id
                ? 'var(--color-primary)'
                : 'var(--color-on-surface-variant)',
            }}
          >
            <span className="material-symbols-outlined" style={{ fontSize: '20px' }}>{panel.icon}</span>
            <span style={{ fontSize: '9px', fontWeight: '600', letterSpacing: '0.5px' }}>
              {panel.label}
            </span>
          </button>
        ))}
      </div>

      {/* Active Panel */}
      <div style={{ flex: 1, overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>
        {current?.content}
      </div>
    </div>
  );
}

// ── Resizable Divider ──────────────────────────────────────────────────────
function VerticalResizer({ onResize }) {
  const dragging = useRef(false);

  const onMouseDown = useCallback((e) => {
    e.preventDefault();
    dragging.current = true;
    document.body.style.cursor = 'col-resize';
    document.body.style.userSelect = 'none';

    const onMove = (ev) => {
      if (!dragging.current) return;
      onResize(ev.clientX);
    };
    const onUp = () => {
      dragging.current = false;
      document.body.style.cursor = '';
      document.body.style.userSelect = '';
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  }, [onResize]);

  return (
    <div
      onMouseDown={onMouseDown}
      style={{
        width: '5px',
        flexShrink: 0,
        cursor: 'col-resize',
        backgroundColor: 'var(--color-outline-variant)',
        transition: 'background-color 0.15s',
        position: 'relative',
        zIndex: 10,
      }}
      onMouseEnter={e => e.currentTarget.style.backgroundColor = 'var(--color-primary)'}
      onMouseLeave={e => e.currentTarget.style.backgroundColor = 'var(--color-outline-variant)'}
    />
  );
}

function HorizontalResizer({ onResize }) {
  const dragging = useRef(false);

  const onMouseDown = useCallback((e) => {
    e.preventDefault();
    dragging.current = true;
    document.body.style.cursor = 'row-resize';
    document.body.style.userSelect = 'none';

    const onMove = (ev) => {
      if (!dragging.current) return;
      onResize(ev.clientY);
    };
    const onUp = () => {
      dragging.current = false;
      document.body.style.cursor = '';
      document.body.style.userSelect = '';
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  }, [onResize]);

  return (
    <div
      onMouseDown={onMouseDown}
      style={{
        height: '5px',
        flexShrink: 0,
        cursor: 'row-resize',
        backgroundColor: 'var(--color-outline-variant)',
        transition: 'background-color 0.15s',
        position: 'relative',
        zIndex: 10,
      }}
      onMouseEnter={e => e.currentTarget.style.backgroundColor = 'var(--color-primary)'}
      onMouseLeave={e => e.currentTarget.style.backgroundColor = 'var(--color-outline-variant)'}
    />
  );
}

// ── Main App ───────────────────────────────────────────────────────────────
export default function App() {
  const dispatch = useDispatch();
  const navigate = useNavigate();

  // Read ALL URL params — present when user reloads on /:userId/:projectTitle/:sandboxId
  const {
    sandboxId: urlSandboxId,
    projectTitle: urlProjectTitle,
    userId: urlUserId,
  } = useParams() ?? {};

  // ── Auth + projects ──
  const user             = useSelector(selectUser);
  console.log("user in app.jsx",user)
  const authChecked      = useSelector(selectAuthChecked);
  const userAuthLoading  = useSelector(selectUserAuthLoading);
  const projects         = useSelector(selectProjects);
  const projectsLoading  = useSelector(selectProjectsLoading);

  // ── Sandbox state ──
  const sandboxId = useSelector(selectSandboxId);
  const agentUrl  = useSelector(selectAgentUrl);
  const previewUrl = useSelector(selectPreviewUrl);
  const loading   = useSelector(selectSandboxLoading);
  const error     = useSelector(selectSandboxError);

  // ── File tree state ──
  const tree           = useSelector(selectTree);
  const openTabs       = useSelector(selectOpenTabs);
  const activeFile     = useSelector(selectActiveFile);
  const currentContent = useSelector(selectCurrentFileContent);
  const loadingFile    = useSelector(selectLoadingFile);
  const saving         = useSelector(selectSaving);
  const treeLoading    = useSelector(selectTreeLoading);
  const files          = useSelector(selectFiles);

  // ── UI state ──
  const mobilePanelActive = useSelector(selectMobilePanelActive);

  // ── Resizable layout state ──
  const mainRef = useRef(null);
  const [leftWidth, setLeftWidth] = useState(null);
  const [terminalHeight, setTerminalHeight] = useState(220);
  const [aiChatWidth, setAIChatWidth] = useState(300);

  // ── On mount: verify auth cookie ──
  useEffect(() => { 
    
    dispatch(checkAuthThunk()); 

  }, [dispatch]);

  // ── Once logged in: load their projects ──
  useEffect(() => {
    if (user) dispatch(fetchProjectsThunk());
  }, [user, dispatch]);

  // ── Load file tree once sandbox is ready ──
  useEffect(() => {
    if (agentUrl) {
      dispatch(fetchFileListThunk(agentUrl));
    }
  }, [agentUrl, dispatch]);

  // ── Restore / re-provision sandbox on page reload ──
  // Fires once auth resolves + there is a sandboxId in the URL but none in Redux yet.
  useEffect(() => {
    if (!authChecked || !user || !urlSandboxId || sandboxId) return;

    (async () => {
      // 1. Ask the server whether this sandboxId is still valid
      const verifyResult = await dispatch(
        verifySandboxThunk({
          userId:       urlUserId,
          projectTitle: urlProjectTitle,
          sandboxId:    urlSandboxId,
        })
      );

      if (!verifySandboxThunk.fulfilled.match(verifyResult)) return;

      const { createNewSandBox, agentUrl, previewUrl, project } = verifyResult.payload;
   
      if (createNewSandBox) {
    
        // 2a. Sandbox is stale / missing → start a fresh one
        const startResult = await dispatch(
          initSandboxThunk({
            projectTitle: urlProjectTitle,
            projectId:    project?.projectId ?? null,
          })
        );
        if (initSandboxThunk.fulfilled.match(startResult)) {
          const { sandboxId: newId } = startResult.payload;
          const slugTitle = urlProjectTitle?.toLowerCase().replace(/[^a-z0-9]+/g, '-') ?? 'project';
          navigate(`/${urlUserId}/${slugTitle}/${newId}`);
        }
      } else {
        // 2b. Sandbox is valid → restore state using server-returned URLs
        dispatch(restoreSandboxFromUrl({ sandboxId: urlSandboxId, agentUrl, previewUrl }));
      }
    })();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authChecked, user, urlSandboxId]);  // intentionally omit dispatch / navigate – stable refs

  // ── Flush files & chat history ONLY when Project Title / User changes in URL ──
  const prevProjectKeyRef = useRef(null);

  useEffect(() => {
    if (!urlProjectTitle) return;
    const projectKey = `${urlUserId || ''}/${urlProjectTitle}`;
    if (prevProjectKeyRef.current && prevProjectKeyRef.current !== projectKey) {
      dispatch(clearFileTree());
      dispatch(clearAIChat());
    }
    prevProjectKeyRef.current = projectKey;
  }, [urlProjectTitle, urlUserId, dispatch]);

  // ── Auto-open first file ──
  useEffect(() => {
    if (files.length > 0 && !activeFile && !treeLoading) {
      const firstSrcFile = files.find(f => f.endsWith('.jsx') || f.endsWith('.js'));
      if (firstSrcFile) {
        dispatch(openFileThunk({ agentUrl, filePath: firstSrcFile }));
      }
    }
  }, [files, activeFile, agentUrl, dispatch, treeLoading]);

  // ── Vertical resizer handler ──
  const handleVerticalResize = useCallback((clientX) => {
    if (!mainRef.current) return;
    const rect = mainRef.current.getBoundingClientRect();
    const sidebarWidth = 280; // fixed sidebar
    const available = rect.width - sidebarWidth - aiChatWidth - 5; // 5px divider
    const newLeft = Math.max(200, Math.min(clientX - rect.left - sidebarWidth, available - 200));
    setLeftWidth(newLeft);
  }, [aiChatWidth]);

  // ── AI Chat resize handler ──
  const handleAIChatResize = useCallback((newWidth) => {
    setAIChatWidth(newWidth);
    // Also re-clamp left pane if needed
    if (leftWidth !== null && mainRef.current) {
      const rect = mainRef.current.getBoundingClientRect();
      const available = rect.width - 280 - newWidth - 5;
      if (leftWidth > available - 200) {
        setLeftWidth(Math.max(200, available - 200));
      }
    }
  }, [leftWidth]);

  // ── Horizontal resizer handler ──
  const handleHorizontalResize = useCallback((clientY) => {
    if (!mainRef.current) return;
    const rect = mainRef.current.getBoundingClientRect();
    const newHeight = Math.max(80, Math.min(rect.bottom - clientY, rect.height * 0.6));
    setTerminalHeight(newHeight);
  }, []);

  // ── Handlers ──

  // ── URL slug helper ──
  const toSlug = (str) =>
    str.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

  // Existing project card clicked → create sandbox only (projectId sent)
  const handleOpenProject = async (project) => {
    dispatch(clearFileTree());
    dispatch(clearAIChat());
    const result = await dispatch(initSandboxThunk({
      projectTitle: project.projectTitle,
      projectId: project.projectId,
    }));
    if (initSandboxThunk.fulfilled.match(result)) {
      const { sandboxId } = result.payload;

      const uid       = user?.userId || user?._id || user || 'me';
      const titleSlug = toSlug(project.projectTitle);
      navigate(`/${uid}/${titleSlug}/${sandboxId}`);
    }
  };

  // New project form submitted → server creates project + sandbox (projectId = null)
  const handleCreateProject = async (projectTitle) => {
    dispatch(clearFileTree());
    dispatch(clearAIChat());
    const result = await dispatch(initSandboxThunk({ projectTitle, projectId: null }));
    if (initSandboxThunk.fulfilled.match(result)) {
      const { sandboxId } = result.payload;
      const uid       = user?.userId || user?._id || user || 'me';
      const titleSlug = toSlug(projectTitle);
      navigate(`/${uid}/${titleSlug}/${sandboxId}`);
    }
  };

  const handleOpenFile     = (filePath) => dispatch(openFileThunk({ agentUrl, filePath }));
  const handleCloseTab     = (filePath) => dispatch(closeTab(filePath));
  const handleFilesUpdated = ()         => dispatch(fetchFileListThunk(agentUrl));
  const handleBackHome = () => {
    dispatch(clearSandbox());
    dispatch(clearFileTree());
    dispatch(clearAIChat());
    prevProjectKeyRef.current = null;
    navigate('/');
  };

  // ── Debounced auto-save via updateContentThunk ──
  // Sync `updateContent` runs on every keystroke (local state only).
  // `updateContentThunk` is debounced 1.5s to batch API writes.
  const autoSaveTimer = useRef(null);
  const handleEditorContentChange = useCallback((filePath, content) => {
    // 1. Update local Redux state immediately (no API call)
    dispatch(updateContent({ filePath, content }));

    // 2. Debounce the sandbox write by 0.5 s
    if (autoSaveTimer.current) clearTimeout(autoSaveTimer.current);
    autoSaveTimer.current = setTimeout(async () => {
      const result = await dispatch(updateContentThunk({ agentUrl, filePath }));
      // 3. If write succeeded, refresh the preview after a short delay
      //    to give the dev server time to pick up the change.
      if (updateContentThunk.fulfilled.match(result)) {
        setTimeout(() => window.dispatchEvent(new Event('refresh-preview')), 100);
      }
    }, 500);
  }, [dispatch, agentUrl]);

  // Clear pending auto-save timer on unmount
  useEffect(() => {
    return () => {
      if (autoSaveTimer.current) clearTimeout(autoSaveTimer.current);
    };
  }, []);

  // ── Manual save — also refresh preview ──
  const handleSave = useCallback(async () => {
    const result = await dispatch(saveFileThunk({ agentUrl, filePath: activeFile }));
    if (saveFileThunk.fulfilled.match(result)) {
      setTimeout(() => window.dispatchEvent(new Event('refresh-preview')), 500);
    }
  }, [dispatch, agentUrl, activeFile]);

  // ── Screen routing ──

  // 1. Auth check in-flight → show loader until authChecked resolves
  // !authChecked covers the race gap between first render and pending firing.
  // userAuthLoading covers the remainder of the in-flight request.


  if (!authChecked || userAuthLoading) {
    return <LoadingScreen message="Checking authentication…" />;
  }

  // 2. Not logged in → Login page
  if (!user) {
    return <LoginPage />;
  }

  // 3. Logged in, no active sandbox → Project dashboard
  if (!sandboxId && !loading && !error) {
    return (
      <DashboardPage
        user={user}
        projects={projects}
        loading={projectsLoading}
        onOpenProject={handleOpenProject}
        onCreateProject={handleCreateProject}
      />
    );
  }

  // 4. Sandbox provisioning → Pacman loading screen
  if (loading) {
    return <PacmanLoader />;
  }

  // 5. Error
  if (error) {
    return <ErrorScreen error={error} onRetry={() => { dispatch(fetchProjectsThunk()); }} />;
  }

  // ── Shared content components ──
  const editorContent = (
    <Editor
      activeFile={activeFile}
      content={currentContent}
      loadingFile={loadingFile}
      saving={saving}
      onContentChange={handleEditorContentChange}
      onSave={handleSave}
    />
  );

  const previewContent = (
    <Preview previewUrl={previewUrl} />
  );

  const terminalContent = (
    <Terminal agentUrl={agentUrl} />
  );

  const aiContent = (
    <AIChat
      onFilesUpdated={handleFilesUpdated}
      width={aiChatWidth}
      onResize={handleAIChatResize}
    />
  );

  const mobilePanels = [
    { id: 'editor', label: 'EDITOR', icon: 'code', content: editorContent },
    { id: 'preview', label: 'PREVIEW', icon: 'visibility', content: previewContent },
    { id: 'terminal', label: 'SHELL', icon: 'terminal', content: terminalContent },
    { id: 'ai', label: 'AI', icon: 'auto_awesome', content: aiContent },
  ];

  // Compute left pane width style
  const leftPaneStyle = leftWidth !== null
    ? { width: `${leftWidth}px`, flexShrink: 0 }
    : { flex: 1 }; // default 50% of remaining space

  const rightPaneStyle = leftWidth !== null
    ? { flex: 1 }
    : { flex: 1 };

  return (
    <div style={{
      height: '100vh',
      display: 'flex',
      flexDirection: 'column',
      overflow: 'hidden',
      backgroundColor: 'var(--color-background)',
    }}>
      {/* Topbar */}
      <Topbar
        openTabs={openTabs}
        activeFile={activeFile}
        onTabClick={handleOpenFile}
        onTabClose={handleCloseTab}
        onRun={() => {
          window.dispatchEvent(new Event('refresh-preview'));
        }}
      />

      {/* Main Layout */}
      <main ref={mainRef} style={{ flex: 1, overflow: 'hidden', position: 'relative', display: 'flex' }}>

        {/* ===================== DESKTOP LAYOUT ===================== */}
        {/* Desktop: Sidebar | [Editor | Resizer | Preview] | AI Chat */}
        <div style={{
          display: 'flex',
          width: '100%',
          height: '100%',
        }} className="ide-grid">

          {/* Column 1: Sidebar — fixed width */}
          <div style={{
            width: '280px',
            flexShrink: 0,
            display: 'flex',
            overflow: 'hidden',
            borderRight: '1px solid var(--color-outline-variant)',
          }}>
            <Sidebar
              tree={tree}
              activeFile={activeFile}
              onFileOpen={handleOpenFile}
              treeLoading={treeLoading}
              onBackHome={handleBackHome}
            />
          </div>

          {/* Center area: Editor + Preview side-by-side, Terminal at bottom */}
          <div style={{
            flex: 1,
            display: 'flex',
            flexDirection: 'column',
            overflow: 'hidden',
            borderRight: '1px solid var(--color-outline-variant)',
          }}>
            {/* Top: Editor | Vertical Resizer | Preview */}
            <div style={{ flex: 1, display: 'flex', overflow: 'hidden' }}>

              {/* Left pane: Editor (file read/write) */}
              <div style={{
                ...leftPaneStyle,
                display: 'flex',
                flexDirection: 'column',
                overflow: 'hidden',
                minWidth: '200px',
              }}>
                {editorContent}
              </div>

              {/* Vertical Drag Resizer */}
              <VerticalResizer onResize={handleVerticalResize} />

              {/* Right pane: Preview — fills remaining space */}
              <div style={{
                ...rightPaneStyle,
                display: 'flex',
                flexDirection: 'column',
                overflow: 'hidden',
                minWidth: '200px',
              }}>
                {previewContent}
              </div>
            </div>

            {/* Horizontal Drag Resizer (above Terminal) */}
            <HorizontalResizer onResize={handleHorizontalResize} />

            {/* Terminal — resizable height, scrollable */}
            <div style={{
              height: `${terminalHeight}px`,
              flexShrink: 0,
              display: 'flex',
              flexDirection: 'column',
              overflow: 'hidden',
              borderTop: 'none',
              minHeight: '80px',
            }}>
              {terminalContent}
            </div>
          </div>

          {/* Column 3: AI Chat — resizable width */}
          <div style={{
            width: `${aiChatWidth}px`,
            flexShrink: 0,
            display: 'flex',
            flexDirection: 'column',
            overflow: 'hidden',
            transition: 'width 0.05s',
          }}>
            {aiContent}
          </div>
        </div>

        {/* ===================== MOBILE LAYOUT ===================== */}
        <div className="mobile-layout" style={{ width: '100%', display: 'none', flexDirection: 'column' }}>
          <MobilePanel
            panels={mobilePanels}
            activeTab={mobilePanelActive}
            setActiveTab={(tab) => dispatch(setMobilePanelActive(tab))}
          />
        </div>
      </main>

      {/* Status Bar */}
      <StatusBar
        activeFile={activeFile}
        isLive={!!agentUrl}
        errorCount={0}
        cursorLine={1}
        cursorCol={1}
      />

      {/* Responsive styles */}
      <style>{`
        @media (max-width: 768px) {
          .ide-grid {
            display: none !important;
          }
          .mobile-layout {
            display: flex !important;
          }
        }
        @media (min-width: 769px) {
          .ide-grid {
            display: flex !important;
          }
          .mobile-layout {
            display: none !important;
          }
        }
      `}</style>
    </div>
  );
}
