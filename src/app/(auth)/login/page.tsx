'use client';

import React, { useState, useEffect, useRef, Suspense } from 'react';
import Script from 'next/script';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Canvas } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import { CuteRobotFace3D, playRobotSound } from '@/components/canvas3d/CuteRobotFace3D';
import { useStudyStore } from '@/store/useStudyStore';
import { useSpatialStore } from '@/store/useSpatialStore';
import { createClient } from '@/lib/supabase/client';
import { localCacheSync } from '@/lib/indexedDbSync';
import {
  ALL_INDIAN_STATES_AND_UTS,
  BoardCategory,
  IntermediateGroup,
  StudyTrack,
  STUDY_TRACKS_META,
  getAvailableLevels,
  getStreamOptions,
  getSmartGradeSuggestion,
  isPost10thLevel,
} from '@/config/indianEducationStructure';
import {
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Sparkles,
  ArrowRight,
  Lock,
  Mail,
  User,
  MapPin,
  Calendar,
  GraduationCap,
  Layers,
  Compass,
  CheckCircle2,
  AlertCircle,
  Loader2,
  X,
  Copy,
  Check,
} from 'lucide-react';

function StudyBuddyLoginContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const redirectTo = searchParams.get('redirectTo') || '/';

  const {
    user,
    setUser,
    selectedState,
    setSelectedState,
    boardCategory,
    setBoardCategory,
    classGrade,
    setClassGrade,
    studentAge,
    setStudentAge,
    intermediateGroup,
    setIntermediateGroup,
    studyTrack,
    setStudyTrack,
    academicCalendarType,
    setAcademicCalendarType,
    activeSubject,
    setActiveSubject,
    setAcademicContext,
  } = useStudyStore();

  const { robotEmotion, setRobotEmotion, robotSpeech, setRobotSpeech } = useSpatialStore();

  // Local Form State
  const [studentName, setStudentName] = useState(user?.name || 'vgiri');
  const [academicEmail, setAcademicEmail] = useState(user?.email || 'vgiri@smartedu.study');
  const [password, setPassword] = useState('studybuddy2026');
  const [activeStep, setActiveStep] = useState<1 | 2>(1); // Step 1: Account, Step 2: Academic Profile
  const [isGoogleLoading, setIsGoogleLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(searchParams.get('error') || null);
  const [copiedField, setCopiedField] = useState<string | null>(null);

  const copyToClipboard = (text: string, fieldId: string) => {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(text);
      setCopiedField(fieldId);
      setTimeout(() => setCopiedField(null), 2500);
    }
  };

  const availableLevels = getAvailableLevels(selectedState, boardCategory);
  const streamOptions = getStreamOptions(selectedState, boardCategory, classGrade);
  const isPost10 = isPost10thLevel(classGrade);

  // Age to Grade auto-suggestion
  const ageSuggestion = getSmartGradeSuggestion(studentAge, selectedState, boardCategory);

  // Initial Welcome Animation
  useEffect(() => {
    setRobotEmotion('LOGIN_WAVING_HELLO');
    setRobotSpeech(
      `Hello ${studentName}! Welcome to your Study Buddy login! Pick your state and board to start!`
    );
  }, []);

  // Handle State Change
  const handleStateChange = (newState: string) => {
    setSelectedState(newState);
    const newLevels = getAvailableLevels(newState, boardCategory);
    const newLevel = newLevels.includes(classGrade) ? classGrade : newLevels[newLevels.length - 1];
    setClassGrade(newLevel);

    setRobotEmotion('LOGIN_WAVING_HELLO');
    setRobotSpeech(
      `Awesome! Studying in ${newState}! In State Board post-10th, let's configure your exact stream!`
    );
    playRobotSound('antenna_wiggle');
  };

  // Handle Board Change
  const handleBoardChange = (newBoard: BoardCategory) => {
    setBoardCategory(newBoard);
    const newLevels = getAvailableLevels(selectedState, newBoard);
    const newLevel = newLevels.includes(classGrade) ? classGrade : newLevels[newLevels.length - 1];
    setClassGrade(newLevel);

    const calType =
      newBoard === 'CBSE'
        ? 'APRIL_TO_MARCH'
        : newBoard === 'ICSE'
          ? 'MARCH_TO_FEB'
          : 'JUNE_TO_APRIL';
    setAcademicCalendarType(calType);

    setRobotEmotion('HOVER_CURIOUS_PEEK');
    setRobotSpeech(`Switched to ${newBoard} curriculum! Updated academic calendar cycle.`);
    playRobotSound('happy_arpeggio');
  };

  // Handle Level Change
  const handleLevelChange = (newLevel: string) => {
    setClassGrade(newLevel);
    const newStreams = getStreamOptions(selectedState, boardCategory, newLevel);
    if (newStreams.length > 0) {
      setIntermediateGroup(newStreams[0].id);
      setActiveSubject(newStreams[0].subjects[0]);
    }

    setRobotEmotion('HEAD_TAP_HAPPY_SPIN');
    setRobotSpeech(`Great! Level set to ${newLevel}. Let's tune your subjects and study track!`);
    playRobotSound('giggle_chord');
  };

  // Handle Stream Selection (MPC, BiPC, etc.)
  const handleStreamChange = (stream: IntermediateGroup) => {
    setIntermediateGroup(stream);
    const matchedStream = streamOptions.find((s) => s.id === stream);
    if (matchedStream && matchedStream.subjects.length > 0) {
      setActiveSubject(matchedStream.subjects[0]);
    }

    setRobotEmotion('CELEBRATE_DANCE');
    setRobotSpeech(
      `Unlocked ${stream} stream! Your textbooks, past question banks, and notes are aligned!`
    );
    playRobotSound('cheer');
  };

  const googleBtnContainerRef = useRef<HTMLDivElement>(null);

  // Initialize Google Identity Services (GIS) when SDK loads
  const initGoogleIdentity = () => {
    const clientId = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID;
    if (typeof window !== 'undefined' && (window as any).google?.accounts?.id && clientId && !clientId.includes('your-google')) {
      try {
        (window as any).google.accounts.id.initialize({
          client_id: clientId.trim(),
          callback: handleGoogleCredentialResponse,
          auto_select: false,
          cancel_on_tap_outside: true,
        });

        if (googleBtnContainerRef.current) {
          (window as any).google.accounts.id.renderButton(googleBtnContainerRef.current, {
            theme: 'outline',
            size: 'large',
            width: '100%',
            text: 'continue_with',
            shape: 'rectangular',
          });
        }
      } catch (gisInitErr) {
        console.warn('[Login] GIS initialization notice:', gisInitErr);
      }
    }
  };

  useEffect(() => {
    initGoogleIdentity();
  }, [activeStep]);

  // Handle Google ID Token returned by Google Identity Services
  const handleGoogleCredentialResponse = async (response: { credential?: string }) => {
    if (!response?.credential) {
      setAuthError('Google sign-in did not return a valid credential token.');
      setIsGoogleLoading(false);
      return;
    }

    setIsGoogleLoading(true);
    setAuthError(null);
    setRobotEmotion('HOVER_CURIOUS_PEEK');
    setRobotSpeech('Verifying Google credentials with backend...');

    try {
      const res = await fetch('/api/auth/google', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken: response.credential }),
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.details || data.error || 'Google authentication failed');
      }

      const verifiedUser = data.user;
      setUser({
        id: verifiedUser.id,
        name: verifiedUser.name,
        email: verifiedUser.email,
        avatarUrl: verifiedUser.picture,
        googleLinked: true,
        isAuthenticated: true,
      });

      localCacheSync.setItem('profile', 'active_user', {
        name: verifiedUser.name,
        email: verifiedUser.email,
        state: selectedState,
        board: boardCategory,
        classGrade,
        intermediateGroup,
        studyTrack,
        studentAge,
      });

      setRobotEmotion('CELEBRATE_DANCE');
      setRobotSpeech(`Welcome ${verifiedUser.name}! Google account linked successfully!`);
      playRobotSound('cheer');

      router.push(redirectTo);
    } catch (err: any) {
      setAuthError(err.message || 'Google account connection failed.');
      setRobotEmotion('IDLE_ALIVE');
      playRobotSound('antenna_wiggle');
    } finally {
      setIsGoogleLoading(false);
    }
  };

  // Google Account One-Click Authentication Button
  const handleGoogleSignIn = () => {
    if (isGoogleLoading) return;
    setIsGoogleLoading(true);
    setAuthError(null);

    const googleClientId = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID;
    if (!googleClientId || googleClientId.trim() === '' || googleClientId.includes('your-google')) {
      setIsGoogleLoading(false);
      // Automatically fallback to simulated Google Sign-In so local dev flows never break
      handleSimulatedGoogleSignIn();
      return;
    }

    setRobotEmotion('HOVER_CURIOUS_PEEK');
    setRobotSpeech('Connecting to Google authentication service...');
    playRobotSound('antenna_wiggle');

    // If Google One-Tap / GIS is ready in browser
    if (typeof window !== 'undefined' && (window as any).google?.accounts?.id) {
      try {
        (window as any).google.accounts.id.prompt((notification: any) => {
          if (notification.isNotDisplayed() || notification.isSkippedMoment()) {
            window.location.href = `/api/auth/google?redirectTo=${encodeURIComponent(redirectTo)}`;
          }
        });
        return;
      } catch {
        // Fallback to redirect
      }
    }

    // Direct redirect flow
    window.location.href = `/api/auth/google?redirectTo=${encodeURIComponent(redirectTo)}`;
  };

  // Simulated Google Sign-In for offline / local testing without active Google Cloud Console credentials
  const handleSimulatedGoogleSignIn = async () => {
    const demoUser = {
      id: 'google-student-vgiri-dev',
      name: 'vgiri (Google Demo)',
      email: 'vgiri@gmail.com',
      avatarUrl: 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&w=120&h=120&q=80',
    };
    await fetch('/api/auth/session', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(demoUser),
    }).catch(() => { });
    setUser({
      ...demoUser,
      googleLinked: true,
      isAuthenticated: true,
    });
    setRobotEmotion('CELEBRATE_DANCE');
    setRobotSpeech('Simulated Google Account linked for local testing!');
    playRobotSound('cheer');
    setAuthError(null);
    router.push(redirectTo);
  };

  // 1-Click Demo Login for quick offline development
  const handleQuickDemoSignIn = async () => {
    const demoUser = {
      id: 'student-vgiri-demo',
      name: 'vgiri',
      email: 'vgiri@smartedu.study',
    };
    await fetch('/api/auth/session', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(demoUser),
    }).catch(() => { });
    setUser({
      ...demoUser,
      isAuthenticated: true,
    });
    setRobotEmotion('CELEBRATE_DANCE');
    setRobotSpeech('Welcome back vgiri! Entering 3D Floating Books Arena!');
    playRobotSound('cheer');
    router.push(redirectTo);
  };

  // Submit Final Academic Profile & Enter 3D Books World
  const handleFinalSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    setAcademicContext({
      state: selectedState,
      board: boardCategory,
      classGrade: classGrade,
      studentAge: studentAge,
      intermediateGroup: intermediateGroup,
      studyTrack: studyTrack,
      academicCalendarType: academicCalendarType,
    });

    const cleanGradeNum = parseInt(classGrade.replace(/\D/g, '') || '10', 10);
    const resolvedBoard = boardCategory === 'STATE_BOARD' ? 'State Board' : boardCategory;

    // 1. Authenticate with Supabase Auth
    try {
      const supabase = createClient();
      const { error: authError } = await supabase.auth.signInWithPassword({
        email: academicEmail,
        password,
      });

      if (authError && authError.message.includes('Invalid login credentials')) {
        await supabase.auth.signUp({
          email: academicEmail,
          password,
          options: {
            data: { full_name: studentName },
          },
        });
      }
    } catch (err) {
      console.warn('[Login] Auth step note:', err);
    }

    // 2. Persist student profile to backend database API
    try {
      await fetch('/api/profile', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fullName: studentName,
          classGrade: cleanGradeNum >= 1 && cleanGradeNum <= 12 ? cleanGradeNum : 10,
          board: resolvedBoard,
          state: selectedState,
          targetSubjects: [activeSubject || 'Physics'],
          preferredLanguage: 'English',
          studyHorizonDays: 60,
          academicYear: '2026-2027',
          gradeOrInterYear: classGrade,
          intermediateGroup: intermediateGroup,
          studyTrack: studyTrack,
          studentAge: studentAge,
        }),
      });
    } catch (profErr) {
      console.warn('[Login] Profile persistence note:', profErr);
    }

    // 3. Cache profile in IndexedDB for offline-first hydration
    localCacheSync.setItem('profile', 'active_user', {
      name: studentName,
      email: academicEmail,
      state: selectedState,
      board: boardCategory,
      classGrade,
      intermediateGroup,
      studyTrack,
      studentAge,
    });

    // 4. Automatically populate the PDF Vault with verified official educational materials
    try {
      fetch('/api/pdf-vault/auto-populate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          board: resolvedBoard,
          state: selectedState,
          classGrade: classGrade,
          subjects: [activeSubject || 'Physics', 'Science', 'Mathematics', 'English'],
        }),
      }).catch((e) => console.warn('[Login] PDF Vault auto-populate background notice:', e));
    } catch {
      // Background auto-population
    }

    setUser({
      id: user?.id || 'student-' + Date.now(),
      name: studentName,
      email: academicEmail,
      isAuthenticated: true,
    });

    setRobotEmotion('CELEBRATE_DANCE');
    setRobotSpeech(
      `Hooray ${studentName}! Entering 3D Floating Books Arena for ${selectedState} (${boardCategory}) ${classGrade} [${intermediateGroup}]!`
    );
    playRobotSound('cheer');

    router.push(redirectTo);
  };

  return (
    <div
      className="min-h-screen w-full flex flex-col items-center justify-between p-4 sm:p-6 lg:p-8 select-none"
      style={{
        backgroundColor: '#F6F5F0',
      }}
    >
      {/* 1. TOP MINIMAL NAVIGATION BAR */}
      <div className="w-full max-w-[1280px] flex items-center justify-between mb-4">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-bold text-[#1E2229] bg-[#FFFFFF] hover:bg-[#EAE8E1] transition-all border-2 border-[#1E2229] shadow-[2px_2px_0_#1E2229]"
        >
          <ChevronLeft className="h-4 w-4 text-blue-600" />
          <span>Return to 3D Books Arena</span>
        </Link>

        <div className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full text-xs font-extrabold text-[#1E2229] bg-[#FFFFFF] border-2 border-[#1E2229] shadow-[2px_2px_0_#1E2229]">
          <BookOpen className="h-3.5 w-3.5 text-blue-600" />
          <span>SmartEdu 3D • Study Buddy Portal</span>
        </div>
      </div>

      {/* 2. MAIN TWO-COLUMN BALANCED ONBOARDING CONTAINER */}
      <div className="w-full max-w-[1280px] grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch my-auto">
        {/* LEFT COLUMN (42% Width on Desktop): 3D Cute AI Robot Kid Canvas & Speech Bubble */}
        <div
          className="lg:col-span-5 flex flex-col items-center justify-between rounded-[24px] p-5 sm:p-6"
          style={{
            backgroundColor: '#FFFFFF',
            border: '2px solid #1E2229',
            boxShadow: '0 6px 0 #1E2229, 0 16px 32px -8px rgba(30, 34, 41, 0.1)',
          }}
        >
          {/* Top Robot Badge */}
          <div className="w-full flex items-center justify-between mb-2">
            <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#525866]">
              Your 3D AI Study Companion
            </span>
            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#EAE8E1] text-[#1E2229]">
              Cap-Free • Twin Antennas
            </span>
          </div>

          {/* Dynamic Dialogue Speech Bubble */}
          <div className="relative w-full max-w-[380px] my-2">
            <div
              className="relative rounded-[18px] p-3.5 text-center flex flex-col items-center gap-1.5 transition-all"
              style={{
                backgroundColor: '#FFFFFF',
                border: '2px solid #1E2229',
                boxShadow: '0 3px 0 #1E2229',
              }}
            >
              <div className="text-[13px] font-extrabold text-[#1E2229] leading-snug">
                {robotSpeech}
              </div>
              <div className="text-[10.5px] font-bold text-[#525866]">
                {selectedState} • {boardCategory === 'STATE_BOARD' ? 'State Board' : boardCategory} •{' '}
                {classGrade} {isPost10 && `• ${intermediateGroup}`}
              </div>

              {/* Triangle Pointer down to mascot */}
              <div
                className="absolute -bottom-2 left-1/2 -translate-x-1/2 w-0 h-0 border-x-[7px] border-x-transparent border-t-[8px]"
                style={{ borderTopColor: '#1E2229' }}
              />
            </div>
          </div>

          {/* 3D Robot Mascot Canvas */}
          <div className="w-full h-[280px] sm:h-[320px] flex items-center justify-center my-2 cursor-pointer">
            <Canvas
              camera={{ position: [0, 0, 4.3], fov: 42 }}
              gl={{ alpha: true, antialias: true }}
              className="w-full h-full"
            >
              <Suspense fallback={null}>
                <ambientLight intensity={1.35} />
                <directionalLight position={[4, 6, 5]} intensity={1.1} />
                <directionalLight position={[-4, 3, -2]} intensity={0.4} color="#EAE8E1" />

                <CuteRobotFace3D position={[0, -0.05, 0]} scale={0.98} />

                <OrbitControls
                  enablePan={false}
                  enableZoom={false}
                  maxPolarAngle={Math.PI / 2 + 0.1}
                  minPolarAngle={Math.PI / 2 - 0.25}
                  maxAzimuthAngle={Math.PI / 8}
                  minAzimuthAngle={-Math.PI / 8}
                  dampingFactor={0.06}
                />
              </Suspense>
            </Canvas>
          </div>

          {/* Bottom Hint Pill */}
          <div className="text-[11px] font-bold text-[#525866] text-center bg-[#EAE8E1] px-3 py-1 rounded-full border border-[#C8C4B8] w-full">
            Tap the robot's face or click its twin antennas to see custom reactions!
          </div>
        </div>

        {/* RIGHT COLUMN (58% Width on Desktop): Complete Academic Login & Onboarding Form */}
        <div
          className="lg:col-span-7 flex flex-col justify-between rounded-[24px] p-6 sm:p-8"
          style={{
            backgroundColor: '#FFFFFF',
            border: '2px solid #1E2229',
            boxShadow: '0 6px 0 #1E2229, 0 16px 32px -8px rgba(30, 34, 41, 0.1)',
          }}
        >
          {/* Header & Step Toggle */}
          <div className="flex items-center justify-between mb-5">
            <div>
              <h1 className="text-xl sm:text-2xl font-black text-[#1E2229] tracking-tight">
                {activeStep === 1 ? 'Step 1: Student Account' : 'Step 2: Academic Profile & Tracks'}
              </h1>
              <p className="text-xs font-semibold text-[#525866] mt-0.5">
                {activeStep === 1
                  ? 'Connect your Google account or academic login credentials'
                  : 'Configure State, Board, Class vs. Intermediate Streams & Goals'}
              </p>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setActiveStep(1)}
                className={`px-3 py-1 rounded-full text-xs font-black transition-all ${activeStep === 1
                  ? 'bg-[#1E2229] text-white shadow-[2px_2px_0_#525866]'
                  : 'bg-[#EAE8E1] text-[#1E2229] hover:bg-[#DDD9CE]'
                  }`}
              >
                1. Account
              </button>
              <button
                type="button"
                onClick={() => setActiveStep(2)}
                className={`px-3 py-1 rounded-full text-xs font-black transition-all ${activeStep === 2
                  ? 'bg-[#1E2229] text-white shadow-[2px_2px_0_#525866]'
                  : 'bg-[#EAE8E1] text-[#1E2229] hover:bg-[#DDD9CE]'
                  }`}
              >
                2. Academic
              </button>
            </div>
          </div>

          <form onSubmit={handleFinalSubmit} className="space-y-4">
            {activeStep === 1 ? (
              /* ================= STEP 1: ACCOUNT & GOOGLE AUTH ================= */
              <div className="space-y-4 animate-fade-in">
                {/* Google Identity Services Client Script */}
                <Script
                  src="https://accounts.google.com/gsi/client"
                  strategy="afterInteractive"
                  onLoad={initGoogleIdentity}
                />

                {/* Error Banner with Actionable Diagnostics & Setup Checklist */}
                {authError && (
                  <div className="rounded-xl border-2 border-amber-600 bg-amber-50 p-4 text-xs text-amber-950 flex flex-col gap-2.5 animate-fade-in shadow-[2px_2px_0_#D97706]">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <AlertCircle className="h-4 w-4 text-amber-700 shrink-0" />
                        <span className="font-extrabold text-amber-950 text-xs sm:text-[13px]">
                          {authError.includes('GOOGLE_CLIENT_ID') || authError.includes('Google Client ID')
                            ? 'Google OAuth 2.0 Configuration Required'
                            : 'Authentication Notice'}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => setAuthError(null)}
                        className="text-amber-800 hover:text-amber-950 p-0.5 rounded cursor-pointer"
                        title="Dismiss notice"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </div>

                    <p className="text-[11.5px] font-semibold text-amber-900 leading-snug">
                      {authError}
                    </p>

                    {(authError.includes('GOOGLE_CLIENT_ID') || authError.includes('Google Client ID')) && (
                      <div className="rounded-lg bg-white/95 border border-amber-300 p-3 space-y-2.5 text-[11px] text-amber-950">
                        <div className="font-black text-amber-900 uppercase tracking-wider text-[10px] flex items-center justify-between">
                          <span>Google Cloud Console Local Setup Checklist</span>
                          <span className="text-[9px] font-mono text-amber-700 bg-amber-100 px-1.5 py-0.5 rounded font-bold">Web Application</span>
                        </div>
                        <div className="space-y-2 pl-0.5">
                          {/* Item 1 */}
                          <div className="flex items-start gap-1.5">
                            <span className="font-bold text-amber-800 shrink-0">1.</span>
                            <div className="space-y-1 w-full">
                              <div>Set <strong>Authorized JavaScript origins</strong>:</div>
                              <div className="flex flex-wrap items-center gap-1.5">
                                <div className="flex items-center bg-amber-100/90 rounded border border-amber-200 pl-1.5 pr-0.5 py-0.5">
                                  <code className="text-amber-950 font-mono font-bold text-[10.5px]">
                                    http://localhost:3000
                                  </code>
                                  <button
                                    type="button"
                                    onClick={() => copyToClipboard('http://localhost:3000', 'origin-localhost')}
                                    className="ml-1 px-1.5 py-0.5 text-[9.5px] font-bold text-amber-800 hover:text-amber-950 hover:bg-amber-200/60 rounded flex items-center gap-0.5 cursor-pointer"
                                    title="Copy origin"
                                  >
                                    {copiedField === 'origin-localhost' ? (
                                      <Check className="h-3 w-3 text-emerald-700" />
                                    ) : (
                                      <Copy className="h-3 w-3" />
                                    )}
                                    <span>{copiedField === 'origin-localhost' ? 'Copied' : 'Copy'}</span>
                                  </button>
                                </div>

                                <div className="flex items-center bg-amber-100/90 rounded border border-amber-200 pl-1.5 pr-0.5 py-0.5">
                                  <code className="text-amber-950 font-mono font-bold text-[10.5px]">
                                    http://127.0.0.1:3000
                                  </code>
                                  <button
                                    type="button"
                                    onClick={() => copyToClipboard('http://127.0.0.1:3000', 'origin-127')}
                                    className="ml-1 px-1.5 py-0.5 text-[9.5px] font-bold text-amber-800 hover:text-amber-950 hover:bg-amber-200/60 rounded flex items-center gap-0.5 cursor-pointer"
                                    title="Copy origin"
                                  >
                                    {copiedField === 'origin-127' ? (
                                      <Check className="h-3 w-3 text-emerald-700" />
                                    ) : (
                                      <Copy className="h-3 w-3" />
                                    )}
                                    <span>{copiedField === 'origin-127' ? 'Copied' : 'Copy'}</span>
                                  </button>
                                </div>
                              </div>
                            </div>
                          </div>

                          {/* Item 2 */}
                          <div className="flex items-start gap-1.5">
                            <span className="font-bold text-amber-800 shrink-0">2.</span>
                            <div className="space-y-1 w-full">
                              <div>Set <strong>Authorized redirect URIs</strong>:</div>
                              <div className="flex flex-wrap items-center gap-1.5">
                                <div className="flex items-center bg-amber-100/90 rounded border border-amber-200 pl-1.5 pr-0.5 py-0.5">
                                  <code className="text-amber-950 font-mono font-bold text-[10.5px]">
                                    http://localhost:3000/auth/callback
                                  </code>
                                  <button
                                    type="button"
                                    onClick={() => copyToClipboard('http://localhost:3000/auth/callback', 'redirect-localhost')}
                                    className="ml-1 px-1.5 py-0.5 text-[9.5px] font-bold text-amber-800 hover:text-amber-950 hover:bg-amber-200/60 rounded flex items-center gap-0.5 cursor-pointer"
                                    title="Copy redirect URI"
                                  >
                                    {copiedField === 'redirect-localhost' ? (
                                      <Check className="h-3 w-3 text-emerald-700" />
                                    ) : (
                                      <Copy className="h-3 w-3" />
                                    )}
                                    <span>{copiedField === 'redirect-localhost' ? 'Copied' : 'Copy'}</span>
                                  </button>
                                </div>

                                <div className="flex items-center bg-amber-100/90 rounded border border-amber-200 pl-1.5 pr-0.5 py-0.5">
                                  <code className="text-amber-950 font-mono font-bold text-[10.5px]">
                                    http://127.0.0.1:3000/auth/callback
                                  </code>
                                  <button
                                    type="button"
                                    onClick={() => copyToClipboard('http://127.0.0.1:3000/auth/callback', 'redirect-127')}
                                    className="ml-1 px-1.5 py-0.5 text-[9.5px] font-bold text-amber-800 hover:text-amber-950 hover:bg-amber-200/60 rounded flex items-center gap-0.5 cursor-pointer"
                                    title="Copy redirect URI"
                                  >
                                    {copiedField === 'redirect-127' ? (
                                      <Check className="h-3 w-3 text-emerald-700" />
                                    ) : (
                                      <Copy className="h-3 w-3" />
                                    )}
                                    <span>{copiedField === 'redirect-127' ? 'Copied' : 'Copy'}</span>
                                  </button>
                                </div>
                              </div>
                            </div>
                          </div>

                          {/* Item 3 */}
                          <div className="flex items-start gap-1.5">
                            <span className="font-bold text-amber-800 shrink-0">3.</span>
                            <div className="space-y-1 w-full">
                              <div className="flex items-center justify-between">
                                <span>Paste credentials into <code className="bg-amber-100/90 font-mono font-bold px-1 py-0.5 rounded">.env.local</code>:</span>
                                <button
                                  type="button"
                                  onClick={() => copyToClipboard('GOOGLE_CLIENT_ID=your-google-client-id.apps.googleusercontent.com\nNEXT_PUBLIC_GOOGLE_CLIENT_ID=your-google-client-id.apps.googleusercontent.com\nGOOGLE_CLIENT_SECRET=your-google-client-secret', 'env-snippet')}
                                  className="px-1.5 py-0.5 text-[9.5px] font-bold text-amber-800 hover:text-amber-950 hover:bg-amber-200/60 rounded flex items-center gap-0.5 cursor-pointer"
                                  title="Copy snippet"
                                >
                                  {copiedField === 'env-snippet' ? (
                                    <Check className="h-3 w-3 text-emerald-700" />
                                  ) : (
                                    <Copy className="h-3 w-3" />
                                  )}
                                  <span>{copiedField === 'env-snippet' ? 'Copied' : 'Copy Template'}</span>
                                </button>
                              </div>
                              <div className="font-mono text-[10px] bg-amber-50 p-2 rounded border border-amber-200 text-amber-950 overflow-x-auto space-y-0.5">
                                <div>GOOGLE_CLIENT_ID=your-google-client-id.apps.googleusercontent.com</div>
                                <div>NEXT_PUBLIC_GOOGLE_CLIENT_ID=your-google-client-id.apps.googleusercontent.com</div>
                                <div>GOOGLE_CLIENT_SECRET=your-client-secret</div>
                              </div>
                            </div>
                          </div>

                          <div className="text-[10px] text-amber-800 italic pt-0.5">
                            Complete documentation with screenshots is in <strong>GOOGLE_AUTH_SETUP.md</strong>.
                          </div>
                        </div>

                        {/* Local Dev Fast Actions */}
                        <div className="pt-2 border-t border-amber-200/80 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-1.5">
                          <span className="text-[10px] font-bold text-amber-900">
                            Testing locally without GCP credentials?
                          </span>
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={handleSimulatedGoogleSignIn}
                              className="px-2.5 py-1 rounded-md bg-emerald-700 hover:bg-emerald-800 text-white font-extrabold text-[10px] transition-all cursor-pointer shadow-xs"
                            >
                              Simulate Google Login (vgiri)
                            </button>
                            <button
                              type="button"
                              onClick={handleQuickDemoSignIn}
                              className="px-2.5 py-1 rounded-md bg-amber-700 hover:bg-amber-800 text-white font-extrabold text-[10px] transition-all cursor-pointer shadow-xs"
                            >
                              1-Click Demo →
                            </button>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* 1. Official Google Identity Services Container & Custom Button */}
                <div className="space-y-2">
                  <div ref={googleBtnContainerRef} className="w-full empty:hidden" />

                  <button
                    type="button"
                    onClick={handleGoogleSignIn}
                    disabled={isGoogleLoading}
                    className="w-full flex items-center justify-center gap-3 py-3 px-4 rounded-xl border-2 border-[#1E2229] bg-[#FFFFFF] hover:bg-[#F6F5F0] text-[#1E2229] font-black text-xs sm:text-sm transition-all shadow-[3px_3px_0_#1E2229] active:translate-x-[2px] active:translate-y-[2px] cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
                  >
                    {isGoogleLoading ? (
                      <Loader2 className="h-4 w-4 animate-spin text-blue-600" />
                    ) : (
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
                    )}
                    <span>{isGoogleLoading ? 'Connecting to Google...' : 'Continue with Google Account'}</span>
                  </button>

                  {/* 1-Click Instant Demo Login (vgiri) */}
                  <button
                    type="button"
                    onClick={handleQuickDemoSignIn}
                    className="w-full flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl border border-indigo-200 bg-indigo-50/80 hover:bg-indigo-100 text-indigo-700 font-bold text-xs transition-all shadow-xs cursor-pointer"
                  >
                    <span>Instant 1-Click Access (vgiri • Local Demo)</span>
                  </button>

                  <div className="flex items-center justify-between px-1 text-[10.5px] text-slate-500">
                    <span className="font-semibold text-slate-600">
                      {process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID && !process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID.includes('your-google')
                        ? 'Google OAuth: Production Ready'
                        : 'Google OAuth: Local Dev Mode (Simulated)'}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setAuthError(
                          'Google Client ID is not configured in .env.local. Please set NEXT_PUBLIC_GOOGLE_CLIENT_ID and GOOGLE_CLIENT_ID.'
                        )
                      }
                      className="text-amber-800 hover:text-amber-950 font-bold underline cursor-pointer"
                    >
                      GCP Setup Checklist
                    </button>
                  </div>
                </div>

                <div className="relative flex py-1 items-center">
                  <div className="flex-grow border-t-2 border-[#EAE8E1]" />
                  <span className="flex-shrink mx-3 text-[10px] font-black text-[#525866] uppercase tracking-wider">
                    or enter academic credentials
                  </span>
                  <div className="flex-grow border-t-2 border-[#EAE8E1]" />
                </div>

                {/* Student Full Name */}
                <div className="space-y-1">
                  <label className="text-xs font-black text-[#1E2229]">Student Full Name</label>
                  <div className="relative">
                    <User className="absolute left-3.5 top-3 h-4 w-4 text-[#525866]" />
                    <input
                      type="text"
                      value={studentName}
                      onChange={(e) => setStudentName(e.target.value)}
                      placeholder="e.g. vgiri or Aditi Sharma"
                      required
                      className="w-full rounded-xl border-2 border-[#1E2229] bg-[#FFFFFF] py-2.5 pl-10 pr-4 text-xs font-bold text-[#1E2229] placeholder-[#525866] focus:outline-none"
                    />
                  </div>
                </div>

                {/* Academic Email */}
                <div className="space-y-1">
                  <label className="text-xs font-black text-[#1E2229]">Academic Email</label>
                  <div className="relative">
                    <Mail className="absolute left-3.5 top-3 h-4 w-4 text-[#525866]" />
                    <input
                      type="email"
                      value={academicEmail}
                      onChange={(e) => setAcademicEmail(e.target.value)}
                      placeholder="student@institution.edu"
                      required
                      className="w-full rounded-xl border-2 border-[#1E2229] bg-[#FFFFFF] py-2.5 pl-10 pr-4 text-xs font-bold text-[#1E2229] placeholder-[#525866] focus:outline-none"
                    />
                  </div>
                </div>

                {/* Password Input with Shy Robot Reaction */}
                <div className="space-y-1">
                  <label className="text-xs font-black text-[#1E2229]">
                    Password / Student PIN
                  </label>
                  <div className="relative">
                    <Lock className="absolute left-3.5 top-3 h-4 w-4 text-[#525866]" />
                    <input
                      type="password"
                      value={password}
                      onFocus={() => {
                        setRobotEmotion('LOGIN_PASSWORD_SHY');
                        setRobotSpeech('No peeking! Eyelids shut while you enter your secret password!');
                        playRobotSound('antenna_wiggle');
                      }}
                      onBlur={() => {
                        setRobotEmotion('IDLE_ALIVE');
                        setRobotSpeech('Password saved safely! Ready for step 2!');
                      }}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Enter security password"
                      required
                      className="w-full rounded-xl border-2 border-[#1E2229] bg-[#FFFFFF] py-2.5 pl-10 pr-4 text-xs font-bold text-[#1E2229] placeholder-[#525866] focus:outline-none"
                    />
                  </div>
                </div>

                {/* Step 1 Next Button */}
                <button
                  type="button"
                  onClick={() => setActiveStep(2)}
                  className="w-full flex items-center justify-center gap-2 py-3 px-4 rounded-xl border-2 border-[#1E2229] bg-blue-600 hover:bg-blue-700 text-white font-black text-xs sm:text-sm transition-all shadow-[3px_3px_0_#1E2229] active:translate-x-[2px] active:translate-y-[2px] cursor-pointer"
                >
                  <span>Continue to Academic Profile</span>
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            ) : (
              /* ================= STEP 2: COMPLETE ACADEMIC PROFILE ================= */
              <div className="space-y-4 animate-fade-in max-h-[520px] overflow-y-auto pr-1">
                {/* 1. State / UT Selection */}
                <div className="space-y-1">
                  <label className="text-xs font-black text-[#1E2229] flex items-center gap-1.5">
                    <MapPin className="h-3.5 w-3.5 text-blue-600" />
                    <span>State / Union Territory</span>
                  </label>
                  <select
                    value={selectedState}
                    onChange={(e) => handleStateChange(e.target.value)}
                    className="w-full rounded-xl border-2 border-[#1E2229] bg-[#FFFFFF] py-2 px-3 text-xs font-bold text-[#1E2229] focus:outline-none cursor-pointer"
                  >
                    {ALL_INDIAN_STATES_AND_UTS.map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                </div>

                {/* 2. Board Category & Academic Calendar */}
                <div className="space-y-1">
                  <label className="text-xs font-black text-[#1E2229] flex items-center gap-1.5">
                    <GraduationCap className="h-3.5 w-3.5 text-blue-600" />
                    <span>Academic Board & Calendar Type</span>
                  </label>
                  <div className="grid grid-cols-3 gap-2">
                    {(['CBSE', 'ICSE', 'STATE_BOARD'] as BoardCategory[]).map((board) => (
                      <button
                        key={board}
                        type="button"
                        onClick={() => handleBoardChange(board)}
                        className={`py-2 px-2 text-center rounded-xl border-2 border-[#1E2229] text-xs font-black transition-all cursor-pointer ${boardCategory === board
                          ? 'bg-blue-600 text-white shadow-[2px_2px_0_#1E2229]'
                          : 'bg-[#FFFFFF] text-[#1E2229] hover:bg-[#EAE8E1]'
                          }`}
                      >
                        {board === 'STATE_BOARD' ? 'State Board' : board}
                      </button>
                    ))}
                  </div>
                </div>

                {/* 3. Student Age Stepper with Auto-Suggestion */}
                <div className="space-y-1">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-black text-[#1E2229] flex items-center gap-1.5">
                      <Calendar className="h-3.5 w-3.5 text-blue-600" />
                      <span>Student Age: {studentAge} Years</span>
                    </label>
                    <span className="text-[10px] font-bold text-blue-700 bg-blue-50 px-2 py-0.5 rounded-full border border-blue-200">
                      Suggested: {ageSuggestion.suggestedLevel}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={5}
                    max={22}
                    value={studentAge}
                    onChange={(e) => setStudentAge(parseInt(e.target.value, 10))}
                    className="w-full accent-blue-600 cursor-pointer"
                  />
                </div>

                {/* 4. Grade / Level Selector (Classes 1–10 vs. Intermediate / PUC) */}
                <div className="space-y-1">
                  <label className="text-xs font-black text-[#1E2229] flex items-center gap-1.5">
                    <Layers className="h-3.5 w-3.5 text-blue-600" />
                    <span>Class Grade / College Year</span>
                  </label>
                  <select
                    value={classGrade}
                    onChange={(e) => handleLevelChange(e.target.value)}
                    className="w-full rounded-xl border-2 border-[#1E2229] bg-[#FFFFFF] py-2 px-3 text-xs font-bold text-[#1E2229] focus:outline-none cursor-pointer"
                  >
                    {availableLevels.map((lvl) => (
                      <option key={lvl} value={lvl}>
                        {lvl}
                      </option>
                    ))}
                  </select>
                </div>

                {/* 5. Post-10th Intermediate Stream Selector (MPC, BiPC, MEC, CEC, HEC) */}
                {isPost10 && streamOptions.length > 0 && (
                  <div className="space-y-1.5 p-3 rounded-xl bg-[#F6F5F0] border-2 border-[#1E2229]">
                    <label className="text-xs font-black text-[#1E2229]">
                      Select Stream / Major Subject Group:
                    </label>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                      {streamOptions.map((st) => (
                        <button
                          key={st.id}
                          type="button"
                          onClick={() => handleStreamChange(st.id)}
                          className={`p-2 rounded-lg border-2 border-[#1E2229] text-left text-xs transition-all cursor-pointer ${intermediateGroup === st.id
                            ? 'bg-blue-600 text-white shadow-[2px_2px_0_#1E2229]'
                            : 'bg-white text-[#1E2229] hover:bg-[#EAE8E1]'
                            }`}
                        >
                          <div className="font-black text-xs leading-tight">{st.id}</div>
                          <div className="text-[9.5px] opacity-80 truncate">{st.title}</div>
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* 6. Study Track Selector ("What kind of study are you doing?") */}
                <div className="space-y-1.5">
                  <label className="text-xs font-black text-[#1E2229] flex items-center gap-1.5">
                    <Compass className="h-3.5 w-3.5 text-blue-600" />
                    <span>What kind of study are you doing right now?</span>
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {Object.values(STUDY_TRACKS_META).map((track) => (
                      <button
                        key={track.id}
                        type="button"
                        onClick={() => {
                          setStudyTrack(track.id);
                          setRobotEmotion('CELEBRATE_DANCE');
                          setRobotSpeech(`Goal set to ${track.title}! Customized daily roadmap.`);
                          playRobotSound('happy_arpeggio');
                        }}
                        className={`p-2.5 rounded-xl border-2 border-[#1E2229] text-left text-xs transition-all cursor-pointer ${studyTrack === track.id
                          ? 'bg-[#1E2229] text-white shadow-[2px_2px_0_#525866]'
                          : 'bg-white text-[#1E2229] hover:bg-[#EAE8E1]'
                          }`}
                      >
                        <div className="flex items-center justify-between mb-0.5">
                          <span className="font-black text-xs">{track.title}</span>
                          <span
                            className={`text-[8.5px] font-black px-1.5 py-0.2 rounded-full ${studyTrack === track.id ? 'bg-blue-600 text-white' : 'bg-[#EAE8E1] text-[#1E2229]'
                              }`}
                          >
                            {track.badge}
                          </span>
                        </div>
                        <p className="text-[10px] opacity-80 leading-snug">{track.tagline}</p>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Launch Button */}
                <button
                  type="submit"
                  className="w-full flex items-center justify-center gap-2 py-3.5 px-4 rounded-xl border-2 border-[#1E2229] bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs sm:text-sm transition-all shadow-[3px_3px_0_#1E2229] active:translate-x-[2px] active:translate-y-[2px] cursor-pointer mt-2"
                >
                  <Sparkles className="h-4 w-4" />
                  <span>Launch My 3D Study World →</span>
                </button>
              </div>
            )}
          </form>
        </div>
      </div>

      {/* 3. FOOTER */}
      <div className="text-[11px] font-bold text-[#525866] mt-4">
        SmartEdu 3D Studio • Complete State Board & National Curriculum Intelligence Engine
      </div>
    </div>
  );
}

export default function StudyBuddyLoginPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen w-full flex items-center justify-center bg-[#F6F5F0]">
          <div className="flex items-center gap-3 p-4 rounded-2xl bg-white border-2 border-[#1E2229] shadow-[3px_3px_0_#1E2229]">
            <BookOpen className="h-5 w-5 animate-pulse text-blue-600" />
            <span className="text-xs font-black text-[#1E2229]">Loading Study Buddy Login...</span>
          </div>
        </div>
      }
    >
      <StudyBuddyLoginContent />
    </Suspense>
  );
}
