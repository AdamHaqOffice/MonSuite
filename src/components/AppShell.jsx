import React from 'react';

export default function AppShell({ theme = 'dark', onToggleTheme, children }) {
  return (
    <div className="app-shell">
      <header className="topbar" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '1rem', flexWrap: 'wrap' }}>
        <a href="/" style={{ color: '#f2f8ff', fontWeight: 850, fontSize: '1.12rem', textDecoration: 'none' }}>Abatement Technologies <span style={{ opacity: .72, fontWeight: 500 }}> / Airflow Planner</span></a>
        <div className="user-menu" style={{ display: 'flex', alignItems: 'center', gap: '.75rem' }}>
          <button className="button secondary small" type="button" onClick={onToggleTheme} aria-label="Toggle color theme">{theme === 'dark' ? 'Light mode' : 'Dark mode'}</button>
        </div>
      </header>
      {children}
    </div>
  );
}
