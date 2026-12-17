import AppShell from '../components/AppShell.jsx';

/**
 * PPM4 Academy – simulator-only replacement page.
 * The training instrument itself is isolated in public/academy/ppm4-simulator.html
 * to keep its 800x480 hardware coordinate system and state-machine self-contained.
 */
export default function AcademyPage({ user, onLogout, theme, onToggleTheme }) {
  return (
    <AppShell user={user} onLogout={onLogout} theme={theme} onToggleTheme={onToggleTheme}>
      <main style={{ width: '100%', maxWidth: 1560, margin: 'auto', padding: '20px clamp(10px, 2vw, 28px) 50px' }}>
        <div style={{ marginBottom: 12 }}>
          <p className="eyebrow">MONSUITE ACADEMY / PPM4</p>
          <h1 style={{ margin: '0 0 6px' }}>Interactive PPM4 Training Lab</h1>
          <p style={{ margin: 0, color: 'var(--muted, #404041)' }}>Full menu walkthrough, room pressure, sensor setup and calibrations. All changes stay inside the training simulator.</p>
        </div>
        <iframe
          title="PPM4 interactive training simulator"
          src="/academy/ppm4-simulator.html"
          style={{ display: 'block', width: '100%', minHeight: '1070px', height: 'calc(100vh - 170px)', border: '0', borderRadius: 13, background: '#002C5C' }}
          allow="fullscreen"
        />
      </main>
    </AppShell>
  );
}