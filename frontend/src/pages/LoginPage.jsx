import React from 'react';

const GOOGLE_AUTH_URL = 'https://api.react-forge.me/api/auth/google';

// Spinning ring animation used in the logo
const spinStyle = {
  position: 'absolute', inset: 0, borderRadius: '50%',
  border: '2px solid transparent',
  borderTopColor: '#1de296',
  borderRightColor: '#1de296',
  opacity: 0.6,
  animation: 'spin-slow 3s linear infinite',
};

const FEATURES = [
  { icon: 'terminal',     label: 'Live Terminal',  desc: 'Full shell access in the cloud' },
  { icon: 'auto_awesome', label: 'AI Copilot',     desc: 'Intelligent code assistance'   },
  { icon: 'visibility',   label: 'Live Preview',   desc: 'Instant hot-reload preview'    },
  { icon: 'cloud_sync',   label: 'S3 Sync',        desc: 'Auto-persist your workspace'   },
  { icon: 'code',         label: 'React IDE',      desc: 'Monaco editor, full JSX'       },
  { icon: 'lock',         label: 'Isolated',       desc: 'Per-user K8s sandboxes'        },
];

export default function LoginPage() {
  return (
    <div style={{
      minHeight: '100vh',
      backgroundColor: 'var(--color-background)',
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      justifyContent: 'center',
      padding: '40px 24px',
      gap: '48px',
      position: 'relative',
      overflow: 'hidden',
    }}>

      {/* ── Subtle background grid ── */}
      <div style={{
        position: 'absolute', inset: 0, zIndex: 0,
        backgroundImage: `
          linear-gradient(rgba(29,226,150,0.04) 1px, transparent 1px),
          linear-gradient(90deg, rgba(29,226,150,0.04) 1px, transparent 1px)
        `,
        backgroundSize: '48px 48px',
        pointerEvents: 'none',
      }} />

      {/* ── Glow orbs ── */}
      <div style={{
        position: 'absolute', top: '-120px', left: '50%', transform: 'translateX(-50%)',
        width: '600px', height: '400px', borderRadius: '50%',
        background: 'radial-gradient(ellipse, rgba(29,226,150,0.08) 0%, transparent 70%)',
        zIndex: 0, pointerEvents: 'none',
      }} />

      {/* ── Logo + Hero ── */}
      <div style={{ position: 'relative', zIndex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '24px', textAlign: 'center' }}>

        {/* Animated logo icon */}
        <div style={{ position: 'relative', width: '88px', height: '88px' }}>
          <div style={{
            position: 'absolute', inset: '-8px', borderRadius: '50%',
            background: 'radial-gradient(circle, rgba(29,226,150,0.18) 0%, transparent 70%)',
            animation: 'pulse-glow 2.5s ease-in-out infinite',
          }} />
          <div style={spinStyle} />
          <div style={{
            position: 'absolute', inset: '10px', borderRadius: '50%',
            backgroundColor: 'rgba(29,226,150,0.1)',
            border: '1px solid rgba(29,226,150,0.25)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
          }}>
            <span className="material-symbols-outlined" style={{
              fontSize: '36px', color: '#1de296',
              fontVariationSettings: "'FILL' 1",
            }}>dataset</span>
          </div>
        </div>

        {/* Brand name */}
        <div>
          <h1 style={{
            fontFamily: 'var(--font-display)',
            fontSize: 'clamp(36px, 6vw, 56px)',
            fontWeight: '900',
            letterSpacing: '-2px',
            lineHeight: 1,
            marginBottom: '16px',
            background: 'linear-gradient(135deg, #ffffff 0%, #1de296 60%, #0fb87a 100%)',
            WebkitBackgroundClip: 'text',
            WebkitTextFillColor: 'transparent',
          }}>
            ReactForge
          </h1>
          <p style={{
            fontSize: '16px',
            color: 'var(--color-on-surface-variant)',
            maxWidth: '440px',
            lineHeight: '1.7',
            opacity: 0.8,
          }}>
            A cloud-powered React IDE. Spin up isolated K8s sandboxes,
            code with AI assistance, and preview changes in real-time.
          </p>
        </div>

        {/* ── Google Sign-in CTA ── */}
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '12px', marginTop: '8px' }}>
          <a
            id="google-login-btn"
            href={GOOGLE_AUTH_URL}
            style={{
              display: 'flex', alignItems: 'center', gap: '12px',
              padding: '14px 36px',
              backgroundColor: '#ffffff',
              color: '#1f1f1f',
              borderRadius: '14px',
              fontSize: '15px', fontWeight: '700',
              textDecoration: 'none',
              boxShadow: '0 4px 24px rgba(0,0,0,0.5)',
              border: '1px solid rgba(255,255,255,0.2)',
              transition: 'transform 0.18s ease, box-shadow 0.18s ease',
              letterSpacing: '0.1px',
            }}
            onMouseEnter={e => {
              e.currentTarget.style.transform = 'translateY(-3px) scale(1.02)';
              e.currentTarget.style.boxShadow = '0 8px 36px rgba(0,0,0,0.6)';
            }}
            onMouseLeave={e => {
              e.currentTarget.style.transform = 'translateY(0) scale(1)';
              e.currentTarget.style.boxShadow = '0 4px 24px rgba(0,0,0,0.5)';
            }}
          >
            {/* Google logo */}
            <svg width="20" height="20" viewBox="0 0 48 48">
              <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/>
              <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/>
              <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"/>
              <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/>
            </svg>
            Continue with Google
          </a>
          <p style={{ fontSize: '11px', color: 'var(--color-on-surface-variant)', opacity: 0.4, letterSpacing: '0.3px' }}>
            Secure OAuth 2.0 · We never store your password
          </p>
        </div>
      </div>

      {/* ── Feature grid ── */}
      <div style={{
        position: 'relative', zIndex: 1,
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))',
        gap: '12px',
        maxWidth: '680px',
        width: '100%',
      }}>
        {FEATURES.map(({ icon, label, desc }) => (
          <FeatureCard key={label} icon={icon} label={label} desc={desc} />
        ))}
      </div>

      {/* ── Footer note ── */}
      <p style={{
        position: 'relative', zIndex: 1,
        fontSize: '11px',
        color: 'var(--color-on-surface-variant)',
        opacity: 0.35,
        letterSpacing: '0.3px',
      }}>
        Built with React · Kubernetes · AWS S3
      </p>
    </div>
  );
}

function FeatureCard({ icon, label, desc }) {
  const [hovered, setHovered] = React.useState(false);
  return (
    <div
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      style={{
        padding: '16px',
        backgroundColor: hovered ? 'var(--color-surface-container)' : 'var(--color-surface-low)',
        borderRadius: '12px',
        border: `1px solid ${hovered ? 'rgba(29,226,150,0.3)' : 'var(--color-outline-variant)'}`,
        display: 'flex', flexDirection: 'column', gap: '8px',
        transition: 'all 0.18s ease',
        transform: hovered ? 'translateY(-2px)' : 'none',
      }}
    >
      <span className="material-symbols-outlined" style={{
        fontSize: '22px', color: '#1de296',
        fontVariationSettings: "'FILL' 1",
      }}>{icon}</span>
      <div>
        <p style={{ fontSize: '13px', fontWeight: '700', color: 'var(--color-on-surface)', marginBottom: '3px' }}>{label}</p>
        <p style={{ fontSize: '11px', color: 'var(--color-on-surface-variant)', opacity: 0.65, lineHeight: '1.4' }}>{desc}</p>
      </div>
    </div>
  );
}
