import React, { useState, useEffect } from 'react';

// ─── Config ───────────────────────────────────────────────────────────────────
const TRACK_WIDTH   = 400;
const PACMAN_SIZE   = 44;
const PACMAN_TRAVEL = TRACK_WIDTH - PACMAN_SIZE;           // 356
const ANIM_DUR      = 3.2;                                 // seconds per lap
const DOT_POSITIONS = [72, 120, 168, 216, 264, 312, 356]; // dot centre x (px)
const STATUSES = [
  'Allocating sandbox container...',
  'Pulling container image...',
  'Warming up the runtime...',
  'Installing Node.js modules...',
  'Starting development server...',
  'Setting up hot reload...',
  'Connecting live preview...',
  'Almost ready — hang tight!',
];

// When does Pacman (centre) reach each dot? → % of animation
// pacman_centre = PACMAN_SIZE/2 + left  |  left travels 0→PACMAN_TRAVEL (90% of anim)
function eatFraction(dotX) {
  const leftAtDot = dotX - PACMAN_SIZE / 2;
  return (leftAtDot / PACMAN_TRAVEL) * 0.9; // 0.9 because travel occupies 0-90% of keyframe
}

function buildDotKeyframes() {
  return DOT_POSITIONS.map((dx, i) => {
    const eat    = (eatFraction(dx) * 100).toFixed(2);
    const eatEnd = Math.min(parseFloat(eat) + 3.5, 88.5).toFixed(2);
    return `
      @keyframes dot-eat-${i} {
        0%           { opacity:1; transform:scale(1); }
        ${eat}%      { opacity:1; transform:scale(1.4); }
        ${eatEnd}%   { opacity:0; transform:scale(0); }
        89.9%        { opacity:0; transform:scale(0); }
        91%          { opacity:1; transform:scale(1); }
        100%         { opacity:1; transform:scale(1); }
      }
    `;
  }).join('');
}

// ─── Component ────────────────────────────────────────────────────────────────
export default function PacmanLoader() {
  const [statusIdx, setStatusIdx] = useState(0);

  useEffect(() => {
    const id = setInterval(
      () => setStatusIdx(i => (i + 1) % STATUSES.length),
      1900
    );
    return () => clearInterval(id);
  }, []);

  return (
    <div style={{
      position: 'fixed', inset: 0,
      backgroundColor: '#050b0f',
      display: 'flex', flexDirection: 'column',
      alignItems: 'center', justifyContent: 'center',
      gap: '0',
      overflow: 'hidden',
      fontFamily: "'JetBrains Mono', 'Courier New', monospace",
    }}>
      <style>{`
        /* ── Pacman mouth ── */
        @keyframes pac-chomp {
          0%,100% { clip-path: polygon(50% 50%, 100% 12%, 100% 0%, 0% 0%, 0% 100%, 100% 100%, 100% 88%); }
          50%      { clip-path: polygon(50% 50%, 100% 50%, 100% 0%, 0% 0%, 0% 100%, 100% 100%, 100% 50%); }
        }

        /* ── Pacman travel (left → right → instant reset) ── */
        @keyframes pac-travel {
          0%    { left: 0px; }
          90%   { left: ${PACMAN_TRAVEL}px; }
          90.1% { left: 0px; }
          100%  { left: 0px; }
        }

        /* ── Dot eaten keyframes ── */
        ${buildDotKeyframes()}

        /* ── Status text fade ── */
        @keyframes status-in {
          from { opacity:0; transform:translateY(8px); }
          to   { opacity:1; transform:translateY(0); }
        }

        /* ── Scanline overlay ── */
        .pac-scanlines::after {
          content: '';
          position: fixed; inset: 0;
          background: repeating-linear-gradient(
            0deg,
            transparent, transparent 3px,
            rgba(0,0,0,0.07) 3px, rgba(0,0,0,0.07) 4px
          );
          pointer-events: none; z-index: 0;
        }

        /* ── Animated grid ── */
        @keyframes grid-drift {
          from { background-position: 0 0; }
          to   { background-position: 40px 40px; }
        }
        .pac-grid {
          background-image:
            linear-gradient(rgba(29,226,150,0.035) 1px, transparent 1px),
            linear-gradient(90deg, rgba(29,226,150,0.035) 1px, transparent 1px);
          background-size: 40px 40px;
          animation: grid-drift 4s linear infinite;
        }

        /* ── Glow pulse on branding ── */
        @keyframes brand-glow {
          0%,100% { text-shadow: 0 0 20px rgba(29,226,150,0.5), 0 0 40px rgba(29,226,150,0.2); }
          50%      { text-shadow: 0 0 30px rgba(29,226,150,0.8), 0 0 60px rgba(29,226,150,0.4); }
        }

        /* ── Corner decorations ── */
        @keyframes corner-spin {
          from { transform: rotate(0deg); }
          to   { transform: rotate(360deg); }
        }
      `}</style>

      {/* Animated grid background */}
      <div className="pac-grid pac-scanlines" style={{ position:'fixed', inset:0, zIndex:0 }} />

      {/* Corner brackets (arcade aesthetics) */}
      {[
        { top:16, left:16, borderTop:'2px solid', borderLeft:'2px solid' },
        { top:16, right:16, borderTop:'2px solid', borderRight:'2px solid' },
        { bottom:16, left:16, borderBottom:'2px solid', borderLeft:'2px solid' },
        { bottom:16, right:16, borderBottom:'2px solid', borderRight:'2px solid' },
      ].map((s, i) => (
        <div key={i} style={{
          position:'fixed', width:32, height:32,
          borderColor:'rgba(29,226,150,0.25)',
          zIndex:1, ...s,
        }} />
      ))}

      {/* ── Main content ── */}
      <div style={{ position:'relative', zIndex:2, display:'flex', flexDirection:'column', alignItems:'center', gap:40 }}>

        {/* Branding */}
        <div style={{ textAlign:'center' }}>
          <div style={{
            fontSize:32, fontWeight:900, letterSpacing:6,
            textTransform:'uppercase', color:'#1de296',
            animation:'brand-glow 2.5s ease-in-out infinite',
            marginBottom:8,
          }}>ReactForge</div>
          <div style={{
            fontSize:10, letterSpacing:4, textTransform:'uppercase',
            color:'rgba(29,226,150,0.45)',
          }}>[ PROVISIONING SANDBOX ]</div>
        </div>

        {/* ── Pacman track ── */}
        <div style={{ display:'flex', flexDirection:'column', alignItems:'center', gap:12 }}>
          {/* Track label */}
          <div style={{ fontSize:9, letterSpacing:3, color:'rgba(255,255,255,0.15)', textTransform:'uppercase' }}>
            loading
          </div>

          {/* Track container */}
          <div style={{
            position:'relative',
            width: TRACK_WIDTH,
            height: PACMAN_SIZE,
          }}>
            {/* Track gutter */}
            <div style={{
              position:'absolute', top:'50%', left:0, right:0,
              height:1, transform:'translateY(-50%)',
              background:'linear-gradient(90deg, transparent, rgba(29,226,150,0.12), transparent)',
            }} />

            {/* Dots */}
            {DOT_POSITIONS.map((dx, i) => (
              <div key={i} style={{
                position:'absolute',
                left: dx - 5,                  // centre 10px dot at dx
                top: 'calc(50% - 5px)',
                width:10, height:10,
                borderRadius:'50%',
                backgroundColor:'#ffe100',
                boxShadow:'0 0 8px rgba(255,225,0,0.8), 0 0 16px rgba(255,225,0,0.3)',
                transformOrigin:'center',
                animation:`dot-eat-${i} ${ANIM_DUR}s linear infinite`,
              }} />
            ))}

            {/* ── Pacman ── */}
            <div style={{
              position:'absolute',
              top:0, left:0,
              width: PACMAN_SIZE, height: PACMAN_SIZE,
              borderRadius:'50%',
              backgroundColor:'#ffe100',
              boxShadow:'0 0 20px rgba(255,225,0,0.7), 0 0 40px rgba(255,225,0,0.3)',
              animation:`pac-chomp 0.32s linear infinite, pac-travel ${ANIM_DUR}s linear infinite`,
            }} />
          </div>

          {/* Score-style label row */}
          <div style={{
            display:'flex', gap:24,
            fontSize:9, letterSpacing:3, color:'rgba(255,225,0,0.3)',
            textTransform:'uppercase',
          }}>
            <span>1 UP</span>
            <span>HIGH SCORE</span>
            <span>2 UP</span>
          </div>
        </div>

        {/* ── Status message ── */}
        <div style={{ minHeight:22, textAlign:'center' }}>
          <span
            key={statusIdx}
            style={{
              display:'inline-flex', alignItems:'center', gap:8,
              fontSize:12, color:'#64748b',
              animation:'status-in 0.35s ease-out forwards',
            }}
          >
            <span style={{ color:'#1de296', fontSize:14 }}>›</span>
            {STATUSES[statusIdx]}
          </span>
        </div>

        {/* ── Step checklist ── */}
        <div style={{
          display:'flex', flexDirection:'column', gap:10,
          padding:'18px 28px',
          background:'rgba(255,255,255,0.02)',
          border:'1px solid rgba(255,255,255,0.06)',
          borderRadius:12,
          minWidth:300,
        }}>
          {[
            { icon:'dns',       label:'Container allocated',       done:true },
            { icon:'download',  label:'Dependencies installed',    done:true },
            { icon:'bolt',      label:'Dev server initializing…',  done:false },
          ].map(({ icon, label, done }) => (
            <div key={label} style={{
              display:'flex', alignItems:'center', gap:10,
              fontSize:11, color: done ? '#1de296' : '#334155',
            }}>
              <span className="material-symbols-outlined" style={{
                fontSize:14,
                color: done ? '#1de296' : '#1e3a2e',
                fontVariationSettings:"'FILL' 1",
              }}>{done ? 'check_circle' : icon}</span>
              {label}
              {!done && (
                <span style={{
                  display:'inline-block',
                  width:8, height:8, borderRadius:'50%',
                  border:'2px solid #1de296',
                  borderTopColor:'transparent',
                  animation:'corner-spin 0.8s linear infinite',
                  marginLeft:'auto', flexShrink:0,
                }} />
              )}
            </div>
          ))}
        </div>

        {/* hint */}
        <p style={{ fontSize:9, color:'rgba(255,255,255,0.12)', letterSpacing:2, textTransform:'uppercase' }}>
          takes ~10s · don't refresh
        </p>
      </div>
    </div>
  );
}
