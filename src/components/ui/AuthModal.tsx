'use client';

import React, { useState } from 'react';
import { useStudyStore } from '@/store/useStudyStore';
import { useSpatialStore } from '@/store/useSpatialStore';
import { StorybookCard } from '@/components/ui/StorybookCard';
import { createClient } from '@/lib/supabase/client';
import { X, LogIn, UserPlus, Lock, Mail, User, CheckCircle, AlertCircle, Loader2 } from 'lucide-react';

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const AuthModal: React.FC<AuthModalProps> = ({ isOpen, onClose }) => {
  const { user, setUser } = useStudyStore();
  const { setRobotEmotion, setRobotSpeech } = useSpatialStore();

  const [mode, setMode] = useState<'login' | 'signup'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [errorNotice, setErrorNotice] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorNotice(null);
    setIsLoading(true);

    try {
      const supabase = createClient();

      if (mode === 'login') {
        const { data, error } = await supabase.auth.signInWithPassword({
          email,
          password,
        });

        if (error) {
          setErrorNotice(error.message);
          setIsLoading(false);
          return;
        }

        if (data.user) {
          setUser({
            id: data.user.id,
            name: (data.user.user_metadata?.full_name as string) || email.split('@')[0],
            email: data.user.email || email,
            isAuthenticated: true,
          });
        }
      } else {
        const { data, error } = await supabase.auth.signUp({
          email,
          password,
          options: {
            data: { full_name: name },
          },
        });

        if (error) {
          setErrorNotice(error.message);
          setIsLoading(false);
          return;
        }

        if (data.user) {
          setUser({
            id: data.user.id,
            name: name || email.split('@')[0],
            email: data.user.email || email,
            isAuthenticated: true,
          });
        }
      }

      setRobotEmotion('celebrating');
      setRobotSpeech(`Welcome! You are now authenticated with secure session cookies.`);
      setIsLoading(false);
      onClose();
    } catch (err: any) {
      setErrorNotice(err.message || 'Authentication error');
      setIsLoading(false);
      onClose();
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-charcoal/40 p-4 backdrop-blur-xs animate-fade-in">
      <StorybookCard className="relative w-full max-w-md p-6 sm:p-8">
        <button
          onClick={onClose}
          className="tactile-btn absolute right-4 top-4 h-8 w-8 bg-pebble text-charcoal"
          aria-label="Close modal"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="text-center mb-6">
          <span className="inline-block rounded-lg border-2 border-charcoal bg-pebble px-3 py-1 text-xs font-bold text-charcoal mb-2">
            SmartEdu Student Account
          </span>
          <h2 className="text-xl font-extrabold text-charcoal">
            {mode === 'login' ? 'Student Sign In' : 'Create Student Account'}
          </h2>
          <p className="text-xs text-charcoal-muted mt-0.5">
            Sync your 3D study room, persistent vault notes, and photos
          </p>
        </div>

        {errorNotice && (
          <div className="mb-4 rounded-xl border-2 border-book-clay bg-pebble p-3 text-xs font-bold text-book-clay flex flex-col gap-2">
            <div className="flex items-center gap-2">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{errorNotice}</span>
            </div>
            {errorNotice.includes('GOOGLE_CLIENT_ID') && (
              <div className="flex items-center justify-between pt-1 border-t border-book-clay/20 text-[11px]">
                <button
                  type="button"
                  onClick={() => {
                    setUser({
                      id: 'demo-google-vgiri',
                      name: 'vgiri (Google Demo)',
                      email: 'vgiri@gmail.com',
                      isAuthenticated: true,
                    });
                    setRobotEmotion('celebrating');
                    setRobotSpeech('Welcome vgiri! Simulated Google profile active.');
                    onClose();
                  }}
                  className="font-bold text-blue-700 hover:underline cursor-pointer"
                >
                  Simulate Google Login (Local Dev) →
                </button>
              </div>
            )}
          </div>
        )}

        {/* Google Account One-Click Authentication */}
        <div className="mb-4">
          <button
            type="button"
            onClick={() => {
              const googleClientId = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID;
              if (!googleClientId || googleClientId.trim() === '' || googleClientId.includes('your-google')) {
                setErrorNotice(
                  'Google Client ID is not configured in .env.local. Please set NEXT_PUBLIC_GOOGLE_CLIENT_ID and GOOGLE_CLIENT_ID.'
                );
                return;
              }
              window.location.href = `/api/auth/google?redirectTo=/dashboard`;
            }}
            className="w-full flex items-center justify-center gap-2.5 py-2.5 px-4 rounded-xl border-2 border-charcoal bg-white hover:bg-pebble text-charcoal font-black text-xs transition-all shadow-[2px_2px_0_#1E2229] active:translate-x-[1px] active:translate-y-[1px] cursor-pointer"
          >
            <svg className="h-4 w-4" viewBox="0 0 24 24">
              <path
                fill="#4285F4"
                d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
              />
              <path
                fill="#34A853"
                d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
              />
              <path
                fill="#FBBC05"
                d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
              />
              <path
                fill="#EA4335"
                d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
              />
            </svg>
            <span>Continue with Google</span>
          </button>

          <div className="relative flex py-2.5 items-center">
            <div className="flex-grow border-t border-pewter" />
            <span className="flex-shrink mx-2 text-[9px] font-bold text-charcoal-muted uppercase tracking-wider">
              or email sign in
            </span>
            <div className="flex-grow border-t border-pewter" />
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3.5">
          {mode === 'signup' && (
            <div className="space-y-1">
              <label className="text-xs font-bold text-charcoal">Student Full Name</label>
              <div className="relative">
                <User className="absolute left-3 top-2.5 h-4 w-4 text-charcoal-muted" />
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Aditi Sharma"
                  className="w-full rounded-xl border-2 border-pewter bg-alabaster py-2 pl-9 pr-3 text-xs font-medium text-charcoal focus:border-charcoal focus:outline-none"
                />
              </div>
            </div>
          )}

          <div className="space-y-1">
            <label className="text-xs font-bold text-charcoal">Email Address</label>
            <div className="relative">
              <Mail className="absolute left-3 top-2.5 h-4 w-4 text-charcoal-muted" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="student@institution.edu"
                className="w-full rounded-xl border-2 border-pewter bg-alabaster py-2 pl-9 pr-3 text-xs font-medium text-charcoal focus:border-charcoal focus:outline-none"
              />
            </div>
          </div>

          <div className="space-y-1">
            <label className="text-xs font-bold text-charcoal">Password</label>
            <div className="relative">
              <Lock className="absolute left-3 top-2.5 h-4 w-4 text-charcoal-muted" />
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Minimum 6 characters"
                className="w-full rounded-xl border-2 border-pewter bg-alabaster py-2 pl-9 pr-3 text-xs font-medium text-charcoal focus:border-charcoal focus:outline-none"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={isLoading}
            className="tactile-btn w-full bg-book-harbor py-2.5 text-xs text-white"
          >
            {isLoading ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : mode === 'login' ? (
              'Sign In to Study Room'
            ) : (
              'Create Student Profile'
            )}
          </button>
        </form>

        {/* 1-Click Demo Student Access */}
        <div className="pt-2">
          <button
            type="button"
            onClick={() => {
              setUser({
                id: 'demo-student-vgiri',
                name: 'vgiri',
                email: 'vgiri@smartedu.study',
                isAuthenticated: true,
              });
              setRobotEmotion('celebrating');
              setRobotSpeech('Welcome back vgiri! All your notes, scans, and PYQ tests are synced!');
              onClose();
            }}
            className="w-full flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl border border-indigo-200 bg-indigo-50/80 hover:bg-indigo-100 text-indigo-700 font-bold text-xs transition-all shadow-xs cursor-pointer"
          >
            <span>Quick 1-Click Demo Login (vgiri)</span>
          </button>
        </div>

        <div className="mt-4 text-center text-xs text-charcoal-muted flex flex-col gap-2">
          {mode === 'login' ? (
            <span>
              Need an account?{' '}
              <button
                type="button"
                onClick={() => setMode('signup')}
                className="font-bold text-blue-600 underline cursor-pointer"
              >
                Sign Up
              </button>
            </span>
          ) : (
            <span>
              Already have an account?{' '}
              <button
                type="button"
                onClick={() => setMode('login')}
                className="font-bold text-blue-600 underline cursor-pointer"
              >
                Sign In
              </button>
            </span>
          )}

          <a
            href="/login"
            onClick={onClose}
            className="text-[11px] font-semibold text-slate-500 hover:text-slate-800 underline"
          >
            Open Dedicated Fullscreen Login Page →
          </a>
        </div>
      </StorybookCard>
    </div>
  );
};
