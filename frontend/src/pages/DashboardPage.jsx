import React, { useState } from 'react';

const PROJECT_ICONS = ['code', 'layers', 'hub', 'memory', 'bolt', 'widgets', 'extension', 'palette'];

function projectIcon(id) {
  if (!id) return PROJECT_ICONS[0];
  return PROJECT_ICONS[id.charCodeAt(0) % PROJECT_ICONS.length];
}

// ─── New-project modal ───────────────────────────────────────────────────────
function NewProjectModal({ onClose, onCreate }) {
  const [title, setTitle] = useState('');
  const [creating, setCreating] = useState(false);

  const submit = async () => {
    if (!title.trim() || creating) return;
    setCreating(true);
    await onCreate(title.trim());
    setCreating(false);
    onClose();
  };

  return (
    <div
      style={{
        position: 'fixed', inset: 0, zIndex: 300,
        backgroundColor: 'rgba(0,0,0,0.65)',
        backdropFilter: 'blur(6px)',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        padding: '24px',
      }}
      onClick={e => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div style={{
        backgroundColor: 'var(--color-surface-container)',
        border: '1px solid var(--color-outline-variant)',
        borderRadius: '18px',
        padding: '36px',
        width: '100%', maxWidth: '460px',
        boxShadow: '0 32px 96px rgba(0,0,0,0.6)',
        animation: 'fade-in-up 0.2s ease forwards',
      }}>
        {/* Header */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '28px' }}>
          <div style={{
            width: '40px', height: '40px', borderRadius: '12px',
            background: 'rgba(29,226,150,0.12)',
            border: '1px solid rgba(29,226,150,0.25)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
          }}>
            <span className="material-symbols-outlined" style={{ fontSize: '22px', color: '#1de296', fontVariationSettings: "'FILL' 1" }}>add_circle</span>
          </div>
          <div>
            <h2 style={{ fontSize: '17px', fontWeight: '800', color: 'var(--color-on-surface)' }}>New Project</h2>
            <p style={{ fontSize: '12px', color: 'var(--color-on-surface-variant)', opacity: 0.6, marginTop: '2px' }}>
              A fresh sandbox will be provisioned automatically
            </p>
          </div>
        </div>

        {/* Input */}
        <label style={{ display: 'block', fontSize: '11px', fontWeight: '700', color: 'var(--color-on-surface-variant)', marginBottom: '8px', letterSpacing: '0.8px', textTransform: 'uppercase' }}>
          Project Name
        </label>
        <input
          id="project-title-input"
          type="text"
          autoFocus
          placeholder="e.g. My Awesome App"
          value={title}
          onChange={e => setTitle(e.target.value)}
          onKeyDown={e => { if (e.key === 'Enter') submit(); if (e.key === 'Escape') onClose(); }}
          style={{
            width: '100%', padding: '13px 16px',
            backgroundColor: 'var(--color-surface-lowest)',
            border: '1px solid var(--color-outline-variant)',
            borderRadius: '10px',
            color: 'var(--color-on-surface)',
            fontSize: '14px', marginBottom: '24px',
            transition: 'border-color 0.15s',
          }}
          onFocus={e => e.target.style.borderColor = '#1de296'}
          onBlur={e => e.target.style.borderColor = 'var(--color-outline-variant)'}
        />

        {/* Actions */}
        <div style={{ display: 'flex', gap: '10px', justifyContent: 'flex-end' }}>
          <button
            onClick={onClose}
            style={{
              padding: '11px 22px',
              backgroundColor: 'var(--color-surface-high)',
              color: 'var(--color-on-surface-variant)',
              borderRadius: '9px', fontSize: '13px', fontWeight: '600',
            }}
          >Cancel</button>
          <button
            id="confirm-create-btn"
            onClick={submit}
            disabled={!title.trim() || creating}
            style={{
              display: 'flex', alignItems: 'center', gap: '8px',
              padding: '11px 26px',
              background: (!title.trim() || creating)
                ? 'rgba(29,226,150,0.15)'
                : 'linear-gradient(135deg, #1de296 0%, #0fb87a 100%)',
              color: (!title.trim() || creating) ? '#1de296' : '#0a1f14',
              borderRadius: '9px', fontSize: '13px', fontWeight: '700',
              cursor: (!title.trim() || creating) ? 'not-allowed' : 'pointer',
              opacity: (!title.trim() || creating) ? 0.7 : 1,
              transition: 'all 0.15s',
            }}
          >
            {creating ? (
              <>
                <div style={{ width: '14px', height: '14px', borderRadius: '50%', border: '2px solid transparent', borderTopColor: '#1de296', animation: 'spin-slow 0.8s linear infinite' }} />
                Provisioning...
              </>
            ) : (
              <>
                <span className="material-symbols-outlined" style={{ fontSize: '16px', fontVariationSettings: "'FILL' 1" }}>rocket_launch</span>
                Create & Launch
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}

// ─── Project card ────────────────────────────────────────────────────────────
function ProjectCard({ project, onOpen }) {
  const [hovered, setHovered] = useState(false);
  const [launching, setLaunching] = useState(false);
  const icon = projectIcon(project.projectId);

  const handleClick = async () => {
    if (launching) return;
    setLaunching(true);
    await onOpen(project);
    setLaunching(false);
  };

  return (
    <div
      onClick={handleClick}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      style={{
        backgroundColor: hovered ? 'var(--color-surface-high)' : 'var(--color-surface-container)',
        border: `1px solid ${hovered ? 'rgba(29,226,150,0.4)' : 'var(--color-outline-variant)'}`,
        borderRadius: '16px', padding: '22px',
        cursor: launching ? 'wait' : 'pointer',
        transition: 'all 0.18s ease',
        transform: hovered && !launching ? 'translateY(-4px)' : 'none',
        boxShadow: hovered ? '0 12px 40px rgba(0,0,0,0.35)' : 'none',
        display: 'flex', flexDirection: 'column', gap: '16px',
      }}
    >
      {/* Top row: icon + status badge */}
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between' }}>
        <div style={{
          width: '44px', height: '44px', borderRadius: '12px',
          background: 'rgba(29,226,150,0.1)',
          border: '1px solid rgba(29,226,150,0.2)',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
        }}>
          <span className="material-symbols-outlined" style={{ fontSize: '24px', color: '#1de296', fontVariationSettings: "'FILL' 1" }}>{icon}</span>
        </div>
        <div style={{
          display: 'flex', alignItems: 'center', gap: '5px',
          padding: '4px 10px', borderRadius: '20px',
          backgroundColor: project.sandboxId ? 'rgba(29,226,150,0.1)' : 'var(--color-surface-lowest)',
          border: `1px solid ${project.sandboxId ? 'rgba(29,226,150,0.3)' : 'var(--color-outline-variant)'}`,
        }}>
          <div style={{
            width: '6px', height: '6px', borderRadius: '50%',
            backgroundColor: project.sandboxId ? '#1de296' : 'var(--color-outline-variant)',
            animation: project.sandboxId ? 'pulse-glow 2s infinite' : 'none',
          }} />
          <span style={{
            fontSize: '10px', fontWeight: '700', letterSpacing: '0.5px',
            color: project.sandboxId ? '#1de296' : 'var(--color-on-surface-variant)',
          }}>
            {project.sandboxId ? 'ACTIVE' : 'IDLE'}
          </span>
        </div>
      </div>

      {/* Project info */}
      <div>
        <p style={{ fontSize: '15px', fontWeight: '700', color: 'var(--color-on-surface)', marginBottom: '4px' }}>
          {project.projectTitle}
        </p>
        <p style={{ fontSize: '11px', color: 'var(--color-on-surface-variant)', opacity: 0.5, fontFamily: 'var(--font-mono)' }}>
          {project.projectId?.slice(0, 8)}…
        </p>
      </div>

      {/* Bottom launch row */}
      <div style={{
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        paddingTop: '12px',
        borderTop: '1px solid var(--color-outline-variant)',
      }}>
        <span style={{ fontSize: '11px', color: 'var(--color-on-surface-variant)', opacity: 0.45 }}>
          Click to open in IDE
        </span>
        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', color: '#1de296', fontSize: '12px', fontWeight: '700' }}>
          {launching
            ? <div style={{ width: '14px', height: '14px', borderRadius: '50%', border: '2px solid transparent', borderTopColor: '#1de296', animation: 'spin-slow 0.8s linear infinite' }} />
            : <span className="material-symbols-outlined" style={{ fontSize: '16px', fontVariationSettings: "'FILL' 1" }}>rocket_launch</span>
          }
          {launching ? 'Launching…' : 'Launch'}
        </div>
      </div>
    </div>
  );
}

// ─── Empty state ─────────────────────────────────────────────────────────────
function EmptyState({ onNew }) {
  return (
    <div style={{
      display: 'flex', flexDirection: 'column', alignItems: 'center',
      justifyContent: 'center', height: '340px', gap: '20px', textAlign: 'center',
    }}>
      <div style={{
        width: '72px', height: '72px', borderRadius: '18px',
        backgroundColor: 'var(--color-surface-container)',
        border: '1px solid var(--color-outline-variant)',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
      }}>
        <span className="material-symbols-outlined" style={{ fontSize: '36px', color: 'var(--color-outline-variant)' }}>folder_open</span>
      </div>
      <div>
        <p style={{ fontSize: '17px', fontWeight: '700', color: 'var(--color-on-surface)', marginBottom: '6px' }}>No projects yet</p>
        <p style={{ fontSize: '13px', color: 'var(--color-on-surface-variant)', opacity: 0.6, maxWidth: '280px', lineHeight: '1.6' }}>
          Create your first project and we'll spin up an isolated sandbox in seconds.
        </p>
      </div>
      <button
        onClick={onNew}
        style={{
          display: 'flex', alignItems: 'center', gap: '8px',
          padding: '12px 28px',
          background: 'linear-gradient(135deg, #1de296 0%, #0fb87a 100%)',
          color: '#0a1f14', borderRadius: '12px',
          fontSize: '14px', fontWeight: '700',
          boxShadow: '0 4px 20px rgba(29,226,150,0.35)',
          transition: 'transform 0.15s',
        }}
        onMouseEnter={e => e.currentTarget.style.transform = 'translateY(-2px)'}
        onMouseLeave={e => e.currentTarget.style.transform = 'translateY(0)'}
      >
        <span className="material-symbols-outlined" style={{ fontSize: '18px' }}>rocket_launch</span>
        Create First Project
      </button>
    </div>
  );
}

// ─── Dashboard page ──────────────────────────────────────────────────────────
export default function DashboardPage({ user, projects, loading, onOpenProject, onCreateProject }) {
  const [showModal, setShowModal] = useState(false);

  return (
    <div style={{
      minHeight: '100vh',
      backgroundColor: 'var(--color-background)',
      display: 'flex', flexDirection: 'column',
    }}>

      {/* ── Navbar ── */}
      <header style={{
        padding: '16px 32px',
        borderBottom: '1px solid var(--color-outline-variant)',
        backgroundColor: 'var(--color-surface-container)',
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        flexShrink: 0,
        position: 'sticky', top: 0, zIndex: 100,
        backdropFilter: 'blur(12px)',
      }}>
        {/* Brand */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <span className="material-symbols-outlined" style={{ fontSize: '26px', color: '#1de296', fontVariationSettings: "'FILL' 1" }}>dataset</span>
          <div>
            <span style={{
              fontFamily: 'var(--font-display)', fontSize: '18px', fontWeight: '800',
              background: 'linear-gradient(135deg, #ffffff 0%, #1de296 100%)',
              WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent',
            }}>ReactForge</span>
            <span style={{ fontSize: '11px', color: 'var(--color-on-surface-variant)', opacity: 0.55, marginLeft: '8px' }}>Dashboard</span>
          </div>
        </div>

        {/* Right: user pill + new button */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          {user && (
            <div style={{
              display: 'flex', alignItems: 'center', gap: '8px',
              padding: '6px 12px',
              backgroundColor: 'var(--color-surface-low)',
              borderRadius: '20px',
              border: '1px solid var(--color-outline-variant)',
            }}>
              {user.picture
                ? <img src={user.picture} alt="avatar" style={{ width: '22px', height: '22px', borderRadius: '50%', objectFit: 'cover' }} />
                : <span className="material-symbols-outlined" style={{ fontSize: '20px', color: 'var(--color-on-surface-variant)' }}>account_circle</span>
              }
              <span style={{ fontSize: '12px', fontWeight: '600', color: 'var(--color-on-surface)', maxWidth: '120px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {user.name || user.email}
              </span>
            </div>
          )}
          <button
            id="new-project-btn"
            onClick={() => setShowModal(true)}
            style={{
              display: 'flex', alignItems: 'center', gap: '7px',
              padding: '9px 18px',
              background: 'linear-gradient(135deg, #1de296 0%, #0fb87a 100%)',
              color: '#0a1f14', borderRadius: '10px',
              fontSize: '13px', fontWeight: '700',
              boxShadow: '0 2px 12px rgba(29,226,150,0.3)',
              transition: 'transform 0.15s, box-shadow 0.15s',
            }}
            onMouseEnter={e => { e.currentTarget.style.transform = 'translateY(-1px)'; e.currentTarget.style.boxShadow = '0 4px 20px rgba(29,226,150,0.45)'; }}
            onMouseLeave={e => { e.currentTarget.style.transform = 'translateY(0)'; e.currentTarget.style.boxShadow = '0 2px 12px rgba(29,226,150,0.3)'; }}
          >
            <span className="material-symbols-outlined" style={{ fontSize: '18px' }}>add</span>
            New Project
          </button>
        </div>
      </header>

      {/* ── Body ── */}
      <main style={{ flex: 1, padding: '40px 32px', maxWidth: '1200px', width: '100%', margin: '0 auto' }}>

        {/* Section heading */}
        <div style={{ marginBottom: '28px' }}>
          <h2 style={{ fontSize: '22px', fontWeight: '800', color: 'var(--color-on-surface)', marginBottom: '4px' }}>Your Projects</h2>
          <p style={{ fontSize: '13px', color: 'var(--color-on-surface-variant)', opacity: 0.6 }}>
            {loading ? 'Loading…' : `${projects.length} project${projects.length !== 1 ? 's' : ''}`}
          </p>
        </div>

        {/* Content */}
        {loading ? (
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '200px', gap: '12px', color: 'var(--color-on-surface-variant)' }}>
            <div style={{ width: '22px', height: '22px', borderRadius: '50%', border: '2px solid transparent', borderTopColor: '#1de296', animation: 'spin-slow 0.8s linear infinite' }} />
            Loading your projects…
          </div>
        ) : projects.length === 0 ? (
          <EmptyState onNew={() => setShowModal(true)} />
        ) : (
          <div style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))',
            gap: '16px',
          }}>
            {projects.map(p => (
              <ProjectCard key={p.projectId} project={p} onOpen={onOpenProject} />
            ))}
          </div>
        )}
      </main>

      {/* ── Modal ── */}
      {showModal && (
        <NewProjectModal
          onClose={() => setShowModal(false)}
          onCreate={onCreateProject}
        />
      )}
    </div>
  );
}
