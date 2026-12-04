'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import { StorybookCard } from '@/components/ui/StorybookCard';
import { logTelemetry } from '@/lib/logger';
import { z } from 'zod';
import { Lock, Mail, User, ArrowRight, AlertCircle, CheckCircle, Loader2, BookOpen } from 'lucide-react';

const SignupSchema = z
  .object({
    fullName: z.string().min(2, 'Full name must be at least 2 characters'),
    email: z.string().email('Please enter a valid academic email address'),
    password: z.string().min(6, 'Password must be at least 6 characters long'),
    confirmPassword: z.string().min(6, 'Confirm your password'),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  });

export default function SignupPage() {
  const router = useRouter();

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successNotice, setSuccessNotice] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setSuccessNotice(null);

    const validation = SignupSchema.safeParse({
      fullName,
      email,
      password,
      confirmPassword,
    });

    if (!validation.success) {
      setErrorMessage(validation.error.errors[0].message);
      return;
    }

    setIsLoading(true);
    try {
      const supabase = createClient();
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: {
            full_name: fullName,
          },
          emailRedirectTo: `${window.location.origin}/auth/callback`,
        },
      });

      if (error) {
        logTelemetry('Auth', 'WARN', 'User registration rejected by Supabase', { email }, error);
        setErrorMessage(error.message);
        setIsLoading(false);
        return;
      }

      if (data.user) {
        logTelemetry('Auth', 'INFO', 'User registration successful', { userId: data.user.id });

        if (data.session) {
          router.push('/onboarding');
          router.refresh();
        } else {
          setSuccessNotice(
            'Account initialized. Check your inbox to verify before signing in.'
          );
          setIsLoading(false);
        }
      }
    } catch (err) {
      logTelemetry('Auth', 'ERROR', 'Unhandled error during registration', { email }, err);
      setErrorMessage('An unexpected error occurred during account registration.');
      setIsLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center p-4 bg-paper">
      <div className="w-full max-w-md">
        <div className="text-center mb-6">
          <div className="inline-flex items-center gap-1.5 rounded-full border-2 border-ink bg-linen px-3 py-1 text-xs font-bold text-ink mb-2">
            <BookOpen className="h-3.5 w-3.5 text-book-sage" />
            <span>Student Registry</span>
          </div>
          <h1 className="text-2xl font-extrabold text-ink tracking-tight">Create SmartEdu Account</h1>
          <p className="text-xs text-ink-muted mt-0.5">Begin your tailored 3D board curriculum path</p>
        </div>

        <StorybookCard className="p-8">
          <form onSubmit={handleSubmit} className="space-y-3.5">
            {errorMessage && (
              <div className="flex items-center gap-2 rounded-xl border-2 border-book-terracotta bg-linen p-3 text-xs font-bold text-book-terracotta">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>{errorMessage}</span>
              </div>
            )}

            {successNotice && (
              <div className="flex items-center gap-2 rounded-xl border-2 border-book-sage bg-linen p-3 text-xs font-bold text-book-sage">
                <CheckCircle className="h-4 w-4 shrink-0" />
                <span>{successNotice}</span>
              </div>
            )}

            <div className="space-y-1">
              <label className="text-xs font-bold text-ink">Student Full Name</label>
              <div className="relative">
                <User className="absolute left-3.5 top-2.5 h-4 w-4 text-ink-muted" />
                <input
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="e.g. Aditi Sharma"
                  required
                  className="w-full rounded-xl border-2 border-kraft bg-paper py-2 pl-10 pr-4 text-xs font-medium text-ink placeholder-ink-muted focus:border-ink focus:outline-none"
                />
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-bold text-ink">Email Address</label>
              <div className="relative">
                <Mail className="absolute left-3.5 top-2.5 h-4 w-4 text-ink-muted" />
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="student@example.com"
                  required
                  className="w-full rounded-xl border-2 border-kraft bg-paper py-2 pl-10 pr-4 text-xs font-medium text-ink placeholder-ink-muted focus:border-ink focus:outline-none"
                />
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-bold text-ink">Password</label>
              <div className="relative">
                <Lock className="absolute left-3.5 top-2.5 h-4 w-4 text-ink-muted" />
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Minimum 6 characters"
                  required
                  className="w-full rounded-xl border-2 border-kraft bg-paper py-2 pl-10 pr-4 text-xs font-medium text-ink placeholder-ink-muted focus:border-ink focus:outline-none"
                />
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-bold text-ink">Confirm Password</label>
              <div className="relative">
                <Lock className="absolute left-3.5 top-2.5 h-4 w-4 text-ink-muted" />
                <input
                  type="password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Repeat your password"
                  required
                  className="w-full rounded-xl border-2 border-kraft bg-paper py-2 pl-10 pr-4 text-xs font-medium text-ink placeholder-ink-muted focus:border-ink focus:outline-none"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={isLoading}
              className="tactile-btn w-full bg-book-sage py-3 text-xs text-white"
            >
              {isLoading ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  <span>Configuring Profile...</span>
                </>
              ) : (
                <>
                  <span>Create Account</span>
                  <ArrowRight className="ml-2 h-4 w-4" />
                </>
              )}
            </button>
          </form>

          <div className="mt-6 text-center text-xs text-ink-muted">
            <span>Already have an account? </span>
            <Link href="/login" className="font-bold text-book-sage underline">
              Sign In
            </Link>
          </div>
        </StorybookCard>
      </div>
    </div>
  );
}
