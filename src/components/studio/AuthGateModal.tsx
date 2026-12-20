import { useState } from 'react';
import { ArrowLeft, ShieldAlert } from 'lucide-react';
import { signInWithGoogle } from '../../lib/firebase.ts';

interface AuthGateModalProps {
  onBackToLanding: () => void;
  onSuccess?: () => void;
}

export function AuthGateModal({ onBackToLanding, onSuccess }: AuthGateModalProps) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSignIn = async () => {
    setLoading(true);
    setError(null);
    try {
      await signInWithGoogle();
      onSuccess?.();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to sign in with Google.';
      if (msg.includes('popup-closed-by-user')) {
        setError('Sign-in popup was closed before completing. Please try again.');
      } else {
        setError(msg);
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#08090D] text-[#F4F6FA] flex flex-col justify-between">
      <header className="h-16 border-b border-white/[0.08] px-6 flex items-center justify-between">
        <button
          type="button"
          onClick={onBackToLanding}
          className="inline-flex items-center gap-2 text-xs text-[#A1A8B8] hover:text-white transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to CRITIQ.AI
        </button>
        <span className="font-display text-base font-extrabold tracking-tight">
          CRITIQ<span className="text-[#FF2E4C]">.</span>AI
        </span>
      </header>

      <main className="flex-1 flex items-center justify-center px-6 py-16">
        <div className="w-full max-w-md border border-white/[0.1] bg-[#0D0F15] p-8 space-y-6">
          <div className="space-y-2">
            <p className="text-xs font-mono-tabular text-[#FF2E4C]">Private Intelligence Workspace</p>
            <h1 className="font-display text-2xl font-bold text-white text-balance">
              Sign in to enter the Critique Engine
            </h1>
            <p className="text-sm text-[#A1A8B8] leading-relaxed">
              Your ideas, version iterations, multi-critic dossiers, and comparison history are saved securely to your private account.
            </p>
          </div>

          {error && (
            <div className="border border-[#FF2E4C]/40 bg-[#FF2E4C]/10 p-3.5 text-xs text-[#FFD1D8] flex items-start gap-2.5">
              <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5 text-[#FF2E4C]" />
              <span>{error}</span>
            </div>
          )}

          <button
            type="button"
            onClick={handleSignIn}
            disabled={loading}
            className="w-full py-3.5 px-5 bg-[#FF2E4C] hover:bg-[#E02641] disabled:opacity-60 text-white text-sm font-semibold transition-colors cursor-pointer flex items-center justify-center gap-2.5"
          >
            {loading ? 'Connecting Google Account...' : 'Continue with Google'}
          </button>

          <p className="text-[11px] text-[#6C7385] leading-relaxed text-center">
            Authentication secures your private analyses. API credentials stay strictly server-side.
          </p>
        </div>
      </main>
    </div>
  );
}
