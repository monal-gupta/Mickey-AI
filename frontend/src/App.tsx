import { useEffect } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { AppProvider } from './context/AppContext';
import { AppShell } from './components/navigation/AppShell';
import { Home } from './pages/Home';
import { Assistant } from './pages/Assistant';
import { InterviewSetup } from './pages/InterviewSetup';
import { InterviewRoom } from './pages/InterviewRoom';
import { InterviewReport } from './pages/InterviewReport';
import { History } from './pages/History';
import { Settings } from './pages/Settings';

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [pathname]);
  return null;
}

export function App() {
  return (
    <AppProvider>
      <BrowserRouter>
        <ScrollToTop />
        <AppShell>
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/assistant" element={<Assistant />} />
            <Route path="/interview" element={<Navigate to="/interview/setup" replace />} />
            <Route path="/interview/setup" element={<InterviewSetup />} />
            <Route path="/interview/room" element={<InterviewRoom />} />
            <Route path="/interview/report" element={<InterviewReport />} />
            <Route path="/interview/report/:reportId" element={<InterviewReport />} />
            <Route path="/history" element={<History />} />
            <Route path="/settings" element={<Settings />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </AppShell>
      </BrowserRouter>
    </AppProvider>
  );
}

export default App;
