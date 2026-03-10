import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { Layout } from './components/Layout';
import { Dashboard } from './pages/Dashboard';
import { Tools } from './pages/Tools';
import { Settings } from './pages/Settings';
import { useEffect } from 'react';
import { useAppStore } from './store/useAppStore';
import { fetchTools } from './services/dataService';

function App() {
  const { setTools, tools } = useAppStore();

  useEffect(() => {
    // Only fetch if no tools are loaded (or you might want to always fetch to sync)
    // For now, let's fetch if empty to allow initial population
    if (tools.length === 0) {
      fetchTools().then(data => {
        if (data.length > 0) {
          setTools(data);
        }
      });
    }
  }, []);

  return (
    <Router>
      <Layout>
        <Routes>
          <Route path="/" element={<Dashboard />} />
          <Route path="/tools" element={<Tools />} />
          <Route path="/settings" element={<Settings />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Layout>
    </Router>
  );
}

export default App;
