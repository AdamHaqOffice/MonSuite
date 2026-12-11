import { useEffect, useState } from 'react';
import SetupBuilderPage from './pages/SetupBuilderPage.jsx';

const STORAGE_KEY = 'abatement-airflow-theme';

export default function App() {
  const [theme, setTheme] = useState(() => {
    try { return localStorage.getItem(STORAGE_KEY) || 'dark'; } catch { return 'dark'; }
  });
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    try { localStorage.setItem(STORAGE_KEY, theme); } catch { /* private browsing */ }
  }, [theme]);
  return <SetupBuilderPage user={null} theme={theme} onToggleTheme={() => setTheme(value => value === 'dark' ? 'light' : 'dark')} onLogout={() => {}} />;
}
