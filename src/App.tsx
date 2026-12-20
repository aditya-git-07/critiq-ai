import { useState, useEffect, useCallback } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { auth, authFetch } from './lib/firebase.ts';
import { LandingPage } from './components/landing/LandingPage.tsx';
import { LeaderboardPage } from './components/LeaderboardPage.tsx';
import { AuthGateModal } from './components/studio/AuthGateModal.tsx';
import { StudioShell } from './components/studio/StudioShell.tsx';

type AppView = 'landing' | 'leaderboard' | 'auth' | 'studio';

function resolveInitialView(): AppView {
  if (window.location.pathname === '/leaderboard') return 'leaderboard';
  const params = new URLSearchParams(window.location.search);
  return params.get('autostart') === '1' ? 'studio' : 'landing';
}

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [view, setView] = useState<AppView>(resolveInitialView);

  const navigate = useCallback((nextView: AppView, nextPath?: string) => {
    const targetPath = nextPath ?? (nextView === 'leaderboard' ? '/leaderboard' : '/');
    if (window.location.pathname !== targetPath) {
      window.history.pushState({}, '', targetPath);
    }
    setView(nextView);
    window.scrollTo({ top: 0 });
  }, []);

  useEffect(() => {
    const handlePopState = () => {
      setView(resolveInitialView());
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      if (nextUser) {
        try {
          await authFetch('/api/auth/sync', { method: 'POST' });
        } catch {
          // Sync retries automatically on subsequent authenticated requests
        }
      }
    });
    return () => unsubscribe();
  }, []);

  const handleLaunchStudio = () => {
    if (user) {
      navigate('studio', '/');
    } else {
      navigate('auth', '/');
    }
  };

  const handleExploreEngine = () => {
    const el = document.getElementById('sample-report');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth' });
    } else {
      handleLaunchStudio();
    }
  };

  if (view === 'leaderboard') {
    return (
      <LeaderboardPage
        onBackHome={() => navigate('landing', '/')}
        onLaunchStudio={handleLaunchStudio}
      />
    );
  }

  if (view === 'landing') {
    return (
      <LandingPage
        onLaunchStudio={handleLaunchStudio}
        onExploreEngine={handleExploreEngine}
        onOpenLeaderboard={() => navigate('leaderboard', '/leaderboard')}
        isSignedIn={Boolean(user)}
      />
    );
  }

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#08090D] flex items-center justify-center text-sm text-[#8A92A6]">
        Initializing workspace...
      </div>
    );
  }

  if (!user || view === 'auth') {
    return (
      <AuthGateModal
        onBackToLanding={() => navigate('landing', '/')}
        onSuccess={() => navigate('studio', '/')}
      />
    );
  }

  return (
    <StudioShell
      user={user}
      onGoLanding={() => navigate('landing', '/')}
      onOpenLeaderboard={() => navigate('leaderboard', '/leaderboard')}
    />
  );
}
