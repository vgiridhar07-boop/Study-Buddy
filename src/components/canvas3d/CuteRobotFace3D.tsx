'use client';

import React, { useRef, useState, useEffect } from 'react';
import { useFrame } from '@react-three/fiber';
import { RoundedBox } from '@react-three/drei';
import * as THREE from 'three';
import { useSpatialStore, RobotEmotion } from '@/store/useSpatialStore';
import { useStudyStore } from '@/store/useStudyStore';

interface CuteRobotFace3DProps {
  position?: [number, number, number];
  scale?: number;
  onInteract?: (type: 'head_tap' | 'antenna_boop') => void;
}

// Multi-mode Web Audio synthesizer for tactile, friendly robot sound effects
export const playRobotSound = (
  mode: 'happy_arpeggio' | 'antenna_wiggle' | 'giggle_chord' | 'cheer' = 'happy_arpeggio'
) => {
  if (typeof window === 'undefined') return;
  try {
    const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    if (ctx.state === 'suspended') {
      ctx.resume();
    }
    const now = ctx.currentTime;

    if (mode === 'happy_arpeggio') {
      const notes = [523.25, 659.25, 783.99, 1046.5]; // C5, E5, G5, C6
      notes.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now + idx * 0.055);
        gain.gain.setValueAtTime(0.12, now + idx * 0.055);
        gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.055 + 0.22);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + idx * 0.055);
        osc.stop(now + idx * 0.055 + 0.22);
      });
    } else if (mode === 'antenna_wiggle') {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(620, now);
      osc.frequency.exponentialRampToValueAtTime(1180, now + 0.08);
      osc.frequency.exponentialRampToValueAtTime(840, now + 0.16);
      osc.frequency.exponentialRampToValueAtTime(1320, now + 0.24);
      gain.gain.setValueAtTime(0.1, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.28);
    } else if (mode === 'giggle_chord') {
      const chords = [784, 988, 1175];
      chords.forEach((freq) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now);
        osc.frequency.linearRampToValueAtTime(freq + 40, now + 0.08);
        osc.frequency.linearRampToValueAtTime(freq, now + 0.16);
        gain.gain.setValueAtTime(0.08, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 0.24);
      });
    } else {
      const notes = [659.25, 830.61, 987.77, 1318.51];
      notes.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now + idx * 0.05);
        gain.gain.setValueAtTime(0.11, now + idx * 0.05);
        gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.05 + 0.28);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + idx * 0.05);
        osc.stop(now + idx * 0.05 + 0.28);
      });
    }
  } catch (err) {
    // Non-blocking fallback
  }
};

export const CuteRobotFace3D: React.FC<CuteRobotFace3DProps> = ({
  position = [0, 0, 0],
  scale = 1.0,
  onInteract,
}) => {
  const groupRef = useRef<THREE.Group>(null);
  const headGroupRef = useRef<THREE.Group>(null);
  const leftAntennaRef = useRef<THREE.Group>(null);
  const rightAntennaRef = useRef<THREE.Group>(null);
  const leftAntennaOrbRef = useRef<THREE.Mesh>(null);
  const rightAntennaOrbRef = useRef<THREE.Mesh>(null);
  const leftArmRef = useRef<THREE.Group>(null);
  const rightArmRef = useRef<THREE.Group>(null);
  const leftEyeRef = useRef<THREE.Mesh>(null);
  const rightEyeRef = useRef<THREE.Mesh>(null);
  const mouthRef = useRef<THREE.Mesh>(null);
  const bellyBadgeRef = useRef<THREE.Mesh>(null);

  const {
    robotEmotion,
    hoveredBook,
    setRobotSpeech,
    setRobotEmotion,
  } = useSpatialStore();

  const {
    user,
    selectedState,
    boardCategory,
    classGrade,
    intermediateGroup,
    studyTrack,
    studentAge,
    activeSubject,
  } = useStudyStore();

  const [blinkProgress, setBlinkProgress] = useState(0);
  const [bounceSpring, setBounceSpring] = useState(0);
  const [antennaWiggleVal, setAntennaWiggleVal] = useState(0);
  const [interactionCount, setInteractionCount] = useState(0);

  // Natural Blinking loop (every ~3.2 seconds)
  useEffect(() => {
    let timeoutId: NodeJS.Timeout;
    const triggerBlink = () => {
      setBlinkProgress(1);
      setTimeout(() => setBlinkProgress(0), 120);
      timeoutId = setTimeout(triggerBlink, 2800 + Math.random() * 900);
    };
    timeoutId = setTimeout(triggerBlink, 2400);
    return () => clearTimeout(timeoutId);
  }, []);

  useFrame((state) => {
    const t = state.clock.getElapsedTime();

    if (groupRef.current) {
      const isShy = robotEmotion === 'LOGIN_PASSWORD_SHY';
      const isWaving = robotEmotion === 'LOGIN_WAVING_HELLO';
      const isTickled = robotEmotion === 'ANTENNA_BOOP_TICKLE';
      const isSpinning = robotEmotion === 'HEAD_TAP_HAPPY_SPIN';
      const isCurious = robotEmotion === 'HOVER_CURIOUS_PEEK' || robotEmotion === 'curious';
      const isBookWatch = robotEmotion === 'BOOK_PAGE_WATCH';
      const isThinking = robotEmotion === 'THINKING_GENERATING' || robotEmotion === 'searching';
      const isSpeaking = robotEmotion === 'SPEAKING_STREAMING' || robotEmotion === 'speaking';
      const isDancing = robotEmotion === 'CELEBRATE_DANCE' || robotEmotion === 'celebrating';

      // 1. Root Vertical Float & Hop Physics
      let floatY = Math.sin(t * 1.8) * 0.04;
      let floatX = Math.cos(t * 0.9) * 0.02; // Figure-8 drift
      let floatZ = 0;

      if (isDancing) {
        floatY = Math.abs(Math.sin(t * 6)) * 0.12;
        floatX = Math.sin(t * 5) * 0.12;
      } else if (isSpinning) {
        floatY = Math.abs(Math.sin(t * 8)) * 0.18;
      } else if (isCurious) {
        floatZ = 0.15;
      }

      groupRef.current.position.y = position[1] + floatY + bounceSpring;
      groupRef.current.position.x = position[0] + floatX;
      groupRef.current.position.z = position[2] + floatZ;

      // Elastic squash & stretch during bounces
      const stretchY = 1 + bounceSpring * 0.45;
      const squashXZ = 1 - bounceSpring * 0.22;
      groupRef.current.scale.set(scale * squashXZ, scale * stretchY, scale * squashXZ);

      // 2. Head Rotation & Multi-State Gaze
      let targetRotY = (state.pointer.x * Math.PI) / 9;
      let targetRotX = (-state.pointer.y * Math.PI) / 14;
      let targetRotZ = Math.sin(t * 1.4) * 0.04;

      if (hoveredBook === 'vault' || hoveredBook === 'syllabus') {
        targetRotY = -0.32;
        targetRotX = 0.08;
        targetRotZ = -0.06;
      } else if (hoveredBook === 'textbooks') {
        targetRotY = -0.12;
        targetRotX = -0.15;
      } else if (hoveredBook === 'roadmap') {
        targetRotY = 0.12;
        targetRotX = -0.15;
      } else if (hoveredBook === 'exams' || hoveredBook === 'voice') {
        targetRotY = 0.32;
        targetRotX = 0.08;
        targetRotZ = 0.06;
      }

      if (isShy) {
        targetRotX = 0.18; // Shy head down
        targetRotY = 0;
        targetRotZ = 0;
      } else if (isThinking) {
        targetRotX = -0.18; // Pondering upward
        targetRotY = -0.12;
      } else if (isWaving) {
        targetRotZ = Math.sin(t * 4) * 0.08;
      } else if (isTickled) {
        targetRotZ = Math.sin(t * 16) * 0.14; // Giggly shake
      } else if (isDancing) {
        targetRotZ = Math.sin(t * 8) * 0.12;
        targetRotX += Math.sin(t * 12) * 0.08;
      }

      if (headGroupRef.current) {
        headGroupRef.current.rotation.y = THREE.MathUtils.lerp(
          headGroupRef.current.rotation.y,
          targetRotY,
          0.1
        );
        headGroupRef.current.rotation.x = THREE.MathUtils.lerp(
          headGroupRef.current.rotation.x,
          targetRotX,
          0.1
        );
        headGroupRef.current.rotation.z = THREE.MathUtils.lerp(
          headGroupRef.current.rotation.z,
          targetRotZ,
          0.08
        );
      }

      // 3. Cute Twin Antennas Multi-State Motion
      if (leftAntennaRef.current && rightAntennaRef.current) {
        if (isShy) {
          // Antennas droop inward shyly over forehead
          leftAntennaRef.current.rotation.z = THREE.MathUtils.lerp(
            leftAntennaRef.current.rotation.z,
            0.32,
            0.12
          );
          rightAntennaRef.current.rotation.z = THREE.MathUtils.lerp(
            rightAntennaRef.current.rotation.z,
            -0.32,
            0.12
          );
        } else if (isTickled || antennaWiggleVal > 0) {
          // Rapid high-frequency vibration
          leftAntennaRef.current.rotation.z = -0.16 + Math.sin(t * 32) * 0.3;
          leftAntennaRef.current.rotation.x = Math.sin(t * 24) * 0.16;
          rightAntennaRef.current.rotation.z = 0.16 + Math.cos(t * 32 + 0.4) * 0.3;
          rightAntennaRef.current.rotation.x = Math.cos(t * 24) * 0.16;
        } else if (isWaving) {
          // Waving in unison left to right
          const waveZ = Math.sin(t * 7) * 0.22;
          leftAntennaRef.current.rotation.z = waveZ - 0.1;
          rightAntennaRef.current.rotation.z = waveZ + 0.1;
        } else if (isCurious) {
          // Left perks up, right tilts
          leftAntennaRef.current.rotation.z = THREE.MathUtils.lerp(
            leftAntennaRef.current.rotation.z,
            0,
            0.1
          );
          rightAntennaRef.current.rotation.z = THREE.MathUtils.lerp(
            rightAntennaRef.current.rotation.z,
            0.35,
            0.1
          );
        } else if (isThinking) {
          // Alternating radar pulses
          leftAntennaRef.current.rotation.z = -0.16 + Math.sin(t * 12) * 0.15;
          rightAntennaRef.current.rotation.z = 0.16 + Math.cos(t * 12) * 0.15;
        } else {
          // Asynchronous counter-phase gentle sway
          const idleSwayL = Math.sin(t * 2.4) * 0.08;
          const idleSwayR = Math.cos(t * 2.4) * 0.08;
          leftAntennaRef.current.rotation.z = -0.16 + idleSwayL;
          rightAntennaRef.current.rotation.z = 0.16 + idleSwayR;
          leftAntennaRef.current.rotation.x = 0;
          rightAntennaRef.current.rotation.x = 0;
        }
      }

      // Antenna Tips Emissive Pulsing
      if (leftAntennaOrbRef.current && rightAntennaOrbRef.current) {
        const glow =
          antennaWiggleVal > 0 || isTickled || isDancing
            ? 1.5 + Math.sin(t * 18) * 0.4
            : 0.95 + Math.sin(t * 2.4) * 0.18;
        const matL = leftAntennaOrbRef.current.material as THREE.MeshStandardMaterial;
        const matR = rightAntennaOrbRef.current.material as THREE.MeshStandardMaterial;
        if (matL) matL.emissiveIntensity = glow;
        if (matR) matR.emissiveIntensity = glow;
      }

      // 4. Stubby Arms Clapping, Waving & Idle Sways
      if (leftArmRef.current && rightArmRef.current) {
        if (isDancing || isSpinning) {
          // Joyful clapping & double-waving
          leftArmRef.current.rotation.z = 0.85 + Math.sin(t * 16) * 0.4;
          rightArmRef.current.rotation.z = -0.85 - Math.sin(t * 16) * 0.4;
          leftArmRef.current.rotation.x = Math.sin(t * 16) * 0.25;
          rightArmRef.current.rotation.x = Math.sin(t * 16) * 0.25;
        } else if (isWaving) {
          // Cheerful welcoming wave with right arm
          rightArmRef.current.rotation.z = -0.9 - Math.sin(t * 12) * 0.35;
          leftArmRef.current.rotation.z = 0.2 + Math.sin(t * 2) * 0.05;
        } else if (isCurious) {
          leftArmRef.current.rotation.z = 0.45;
          rightArmRef.current.rotation.z = -0.2;
        } else {
          leftArmRef.current.rotation.z = 0.2 + Math.sin(t * 2) * 0.06;
          rightArmRef.current.rotation.z = -0.2 - Math.sin(t * 2) * 0.06;
          leftArmRef.current.rotation.x = 0;
          rightArmRef.current.rotation.x = 0;
        }
      }

      // 5. Eye Blinking & Pupil Tracking
      const pupilShiftX = state.pointer.x * 0.035;
      const pupilShiftY = state.pointer.y * 0.03;
      let eyeScaleY = blinkProgress === 1 ? 0.06 : 1;

      if (isShy) {
        eyeScaleY = 0.08; // Closed shutters in password shy mode
      }

      if (leftEyeRef.current && rightEyeRef.current) {
        leftEyeRef.current.position.x = -0.28 + pupilShiftX;
        leftEyeRef.current.position.y = 0.02 + pupilShiftY;
        leftEyeRef.current.scale.y = eyeScaleY;

        rightEyeRef.current.position.x = 0.28 + pupilShiftX;
        rightEyeRef.current.position.y = 0.02 + pupilShiftY;
        rightEyeRef.current.scale.y = eyeScaleY;
      }

      // 6. Smooth U-Shaped Smile & Syllable Cadence
      if (mouthRef.current) {
        if (isSpeaking) {
          const speakPulse = 1 + Math.abs(Math.sin(t * 12)) * 0.3;
          mouthRef.current.scale.set(speakPulse, speakPulse, 1);
        } else if (isDancing || isSpinning) {
          mouthRef.current.scale.set(1.35, 1.35, 1);
        } else {
          mouthRef.current.scale.set(1, 1, 1);
        }
      }

      // 7. Belly Heartbeat Pulse
      if (bellyBadgeRef.current) {
        const beatScale = 1 + Math.sin(t * 3.5) * 0.06;
        bellyBadgeRef.current.scale.set(beatScale, beatScale, 1);
      }
    }
  });

  const handleAntennaClick = (e: any) => {
    e?.stopPropagation();
    playRobotSound('antenna_wiggle');
    setAntennaWiggleVal(1);
    setRobotEmotion('ANTENNA_BOOP_TICKLE');
    setRobotSpeech(
      `Boop! Antenna frequency high! Wiggling my twin antennas because ${
        user?.name || 'vgiri'
      } is studying hard!`
    );

    if (onInteract) onInteract('antenna_boop');

    setTimeout(() => {
      setAntennaWiggleVal(0);
      setRobotEmotion('IDLE_ALIVE');
    }, 2200);
  };

  const handleHeadClick = async (e: any) => {
    e?.stopPropagation();
    const nextCount = interactionCount + 1;
    setInteractionCount(nextCount);

    playRobotSound('happy_arpeggio');
    setBounceSpring(0.24);
    setRobotEmotion('HEAD_TAP_HAPPY_SPIN');

    if (onInteract) onInteract('head_tap');

    // Call interactive AI dialogue endpoint
    try {
      const res = await fetch('/api/study-buddy/interact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: user?.name || 'Student',
          studentAge,
          selectedState,
          boardCategory,
          classGrade,
          intermediateGroup,
          studyTrack,
          activeSubject,
          action: 'tap',
        }),
      });
      const data = await res.json();
      if (data.speech) {
        setRobotSpeech(data.speech);
        if (data.sound) playRobotSound(data.sound);
        if (data.emotion) setRobotEmotion(data.emotion as RobotEmotion);
      }
    } catch {
      setRobotSpeech(
        `High five! Powering through ${selectedState} (${boardCategory}) ${classGrade} - ${activeSubject}! You are doing awesome!`
      );
    }

    setTimeout(() => setBounceSpring(0), 450);
    setTimeout(() => setRobotEmotion('IDLE_ALIVE'), 2600);
  };

  return (
    <group ref={groupRef} position={position} scale={scale} onClick={handleHeadClick}>
      {/* 1. CHUBBY BABY CLAY BODY: Pastel Sky-Blue (#93C5FD) */}
      <group position={[0, -0.65, 0]}>
        <RoundedBox
          args={[1.15, 0.72, 0.85]}
          radius={0.36}
          smoothness={12}
          castShadow
          receiveShadow
        >
          <meshStandardMaterial
            color="#93C5FD"
            roughness={0.85}
            metalness={0.05}
          />
        </RoundedBox>

        {/* Belly Badge: Soft Marshmallow Heart/Star Emblem with Heartbeat Pulse */}
        <mesh ref={bellyBadgeRef} position={[0, 0.02, 0.44]}>
          <cylinderGeometry args={[0.18, 0.18, 0.04, 24]} />
          <meshStandardMaterial color="#F9F8F6" roughness={0.8} />
          {/* Inner Badge Star/Dot Accent */}
          <mesh position={[0, 0.025, 0]}>
            <sphereGeometry args={[0.07, 16, 16]} />
            <meshStandardMaterial
              color="#38BDF8"
              emissive="#38BDF8"
              emissiveIntensity={0.6}
              roughness={0.3}
            />
          </mesh>
        </mesh>
      </group>

      {/* 2. STUBBY WAVING & CLAPPING CLAY ARMS */}
      <group ref={leftArmRef} position={[-0.72, -0.62, 0]}>
        <mesh rotation={[0, 0, 0.2]} castShadow>
          <capsuleGeometry args={[0.12, 0.26, 8, 16]} />
          <meshStandardMaterial color="#F9F8F6" roughness={0.85} />
        </mesh>
      </group>

      <group ref={rightArmRef} position={[0.72, -0.62, 0]}>
        <mesh rotation={[0, 0, -0.2]} castShadow>
          <capsuleGeometry args={[0.12, 0.26, 8, 16]} />
          <meshStandardMaterial color="#F9F8F6" roughness={0.85} />
        </mesh>
      </group>

      {/* 3. HEAD & COCOMELON FACE ASSEMBLY (STRICTLY NO CAP, CUTE TWIN ANTENNAS) */}
      <group ref={headGroupRef}>
        {/* Outer Head Shell: Solid Matte Ceramic Milk (#F9F8F6) - STRICT ZERO PINK, ZERO CAP */}
        <RoundedBox
          args={[1.55, 1.25, 0.95]}
          radius={0.42}
          smoothness={12}
          castShadow
          receiveShadow
        >
          <meshStandardMaterial
            color="#F9F8F6"
            roughness={0.85}
            metalness={0.05}
          />
        </RoundedBox>

        {/* CUTE LITTLE TWIN ANTENNAS (CAP REMOVED AS REQUESTED) */}
        {/* Left Antenna */}
        <group
          ref={leftAntennaRef}
          position={[-0.36, 0.62, 0.05]}
          onClick={handleAntennaClick}
        >
          {/* Socket Mount Ring (#DDD9CE) */}
          <mesh position={[0, 0.02, 0]}>
            <cylinderGeometry args={[0.065, 0.08, 0.04, 16]} />
            <meshStandardMaterial color="#DDD9CE" roughness={0.7} />
          </mesh>
          {/* Flexible Tapered Stem (#4A7C9B) */}
          <mesh position={[0, 0.16, 0]} rotation={[0, 0, -0.06]}>
            <cylinderGeometry args={[0.022, 0.026, 0.26, 16]} />
            <meshStandardMaterial color="#4A7C9B" roughness={0.4} metalness={0.2} />
          </mesh>
          {/* Left Bobble Tip Sphere: Warm Ochre Glow (#D99B26) */}
          <mesh ref={leftAntennaOrbRef} position={[-0.015, 0.32, 0]}>
            <sphereGeometry args={[0.105, 24, 24]} />
            <meshStandardMaterial
              color="#D99B26"
              emissive="#D99B26"
              emissiveIntensity={1.0}
              roughness={0.3}
            />
          </mesh>
        </group>

        {/* Right Antenna */}
        <group
          ref={rightAntennaRef}
          position={[0.36, 0.62, 0.05]}
          onClick={handleAntennaClick}
        >
          {/* Socket Mount Ring (#DDD9CE) */}
          <mesh position={[0, 0.02, 0]}>
            <cylinderGeometry args={[0.065, 0.08, 0.04, 16]} />
            <meshStandardMaterial color="#DDD9CE" roughness={0.7} />
          </mesh>
          {/* Flexible Tapered Stem (#4A7C9B) */}
          <mesh position={[0, 0.16, 0]} rotation={[0, 0, 0.06]}>
            <cylinderGeometry args={[0.022, 0.026, 0.26, 16]} />
            <meshStandardMaterial color="#4A7C9B" roughness={0.4} metalness={0.2} />
          </mesh>
          {/* Right Bobble Tip Sphere: Warm Ochre Glow (#D99B26) */}
          <mesh ref={rightAntennaOrbRef} position={[0.015, 0.32, 0]}>
            <sphereGeometry args={[0.105, 24, 24]} />
            <meshStandardMaterial
              color="#D99B26"
              emissive="#D99B26"
              emissiveIntensity={1.0}
              roughness={0.3}
            />
          </mesh>
        </group>

        {/* Soft Sky Cobalt Ear-Pods (#4A7C9B) */}
        <mesh position={[-0.82, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.2, 0.2, 0.15, 24]} />
          <meshStandardMaterial color="#4A7C9B" roughness={0.5} />
        </mesh>
        <mesh position={[0.82, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.2, 0.2, 0.15, 24]} />
          <meshStandardMaterial color="#4A7C9B" roughness={0.5} />
        </mesh>

        {/* Recessed Visor Screen Frame (#E2DFD7) */}
        <RoundedBox
          args={[1.32, 0.92, 0.08]}
          radius={0.32}
          smoothness={10}
          position={[0, -0.04, 0.42]}
        >
          <meshStandardMaterial color="#E2DFD7" roughness={0.6} />
        </RoundedBox>

        {/* Inner Visor Screen (Deep Midnight Slate #1B2028) */}
        <RoundedBox
          args={[1.24, 0.84, 0.08]}
          radius={0.28}
          smoothness={10}
          position={[0, -0.04, 0.45]}
        >
          <meshStandardMaterial color="#1B2028" roughness={0.3} metalness={0.1} />
        </RoundedBox>

        {/* Expressive 3D Pill Eyes (Soft Mint Cyan #64C5B1) */}
        {/* Left Eye */}
        <mesh ref={leftEyeRef} position={[-0.28, 0.02, 0.5]}>
          <cylinderGeometry args={[0.12, 0.12, 0.1, 24]} />
          <meshStandardMaterial
            color="#64C5B1"
            emissive="#64C5B1"
            emissiveIntensity={0.85}
            roughness={0.25}
          />
          {/* Main Big Specular Catchlight (Upper-Right) */}
          <mesh position={[0.042, 0.045, 0.052]}>
            <sphereGeometry args={[0.042, 16, 16]} />
            <meshBasicMaterial color="#FFFFFF" />
          </mesh>
          {/* Secondary Tiny Twinkle Highlight (Lower-Left) */}
          <mesh position={[-0.035, -0.035, 0.052]}>
            <sphereGeometry args={[0.022, 12, 12]} />
            <meshBasicMaterial color="#FFFFFF" />
          </mesh>
        </mesh>

        {/* Right Eye */}
        <mesh ref={rightEyeRef} position={[0.28, 0.02, 0.5]}>
          <cylinderGeometry args={[0.12, 0.12, 0.1, 24]} />
          <meshStandardMaterial
            color="#64C5B1"
            emissive="#64C5B1"
            emissiveIntensity={0.85}
            roughness={0.25}
          />
          {/* Main Big Specular Catchlight (Upper-Right) */}
          <mesh position={[0.042, 0.045, 0.052]}>
            <sphereGeometry args={[0.042, 16, 16]} />
            <meshBasicMaterial color="#FFFFFF" />
          </mesh>
          {/* Secondary Tiny Twinkle Highlight (Lower-Left) */}
          <mesh position={[-0.035, -0.035, 0.052]}>
            <sphereGeometry args={[0.022, 12, 12]} />
            <meshBasicMaterial color="#FFFFFF" />
          </mesh>
        </mesh>

        {/* Cheek Blush Ovals: Warm Coral Blush (#E88D7D) */}
        <mesh position={[-0.42, -0.16, 0.49]}>
          <boxGeometry args={[0.13, 0.055, 0.01]} />
          <meshStandardMaterial
            color="#E88D7D"
            emissive="#E88D7D"
            emissiveIntensity={0.55}
            roughness={0.5}
          />
        </mesh>
        <mesh position={[0.42, -0.16, 0.49]}>
          <boxGeometry args={[0.13, 0.055, 0.01]} />
          <meshStandardMaterial
            color="#E88D7D"
            emissive="#E88D7D"
            emissiveIntensity={0.55}
            roughness={0.5}
          />
        </mesh>

        {/* Smooth Continuous U-Shaped Smile Arc (Soft Mint Cyan #64C5B1) */}
        <mesh
          ref={mouthRef}
          position={[0, -0.18, 0.5]}
          rotation={[0, 0, Math.PI]}
        >
          <torusGeometry args={[0.12, 0.022, 16, 32, Math.PI]} />
          <meshStandardMaterial
            color="#64C5B1"
            emissive="#64C5B1"
            emissiveIntensity={0.85}
            roughness={0.25}
          />
        </mesh>
      </group>
    </group>
  );
};
