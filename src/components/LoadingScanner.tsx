import React, { useState, useEffect, useRef } from 'react';
import { animate } from '../utils/animation';

export const LoadingScanner: React.FC = () => {
  const [percent, setPercent] = useState(12);
  const [stepIndex, setStepIndex] = useState(0);
  const ringRef = useRef<SVGCircleElement>(null);
  const pulseRef = useRef<HTMLDivElement>(null);

  const steps = [
    'Connecting to YouTube Gateway...',
    'Resolving Channel Stream...',
    'Synthesizing Video Metadata...',
    'Calculating Engagement Metrics...',
    'Rendering ViewPulse Analytics...',
  ];

  useEffect(() => {
    // Smooth progress counter simulation
    const interval = setInterval(() => {
      setPercent((prev) => {
        if (prev >= 95) return 95;
        const next = prev + Math.floor(Math.random() * 14 + 6);
        return Math.min(95, next);
      });
    }, 400);

    const stepInterval = setInterval(() => {
      setStepIndex((prev) => (prev + 1) % steps.length);
    }, 900);

    return () => {
      clearInterval(interval);
      clearInterval(stepInterval);
    };
  }, []);

  useEffect(() => {
    if (ringRef.current) {
      animate(ringRef.current, {
        strokeDashoffset: [280, 70],
        rotate: [0, 360],
        ease: 'inOutCubic',
        duration: 1800,
        loop: true,
      });
    }

    if (pulseRef.current) {
      animate(pulseRef.current, {
        scale: [0.95, 1.05, 0.95],
        opacity: [0.7, 1, 0.7],
        ease: 'inOutSine',
        duration: 1200,
        loop: true,
      });
    }
  }, []);

  return (
    <div className="py-7 px-6 bg-white/90 backdrop-blur-md rounded-2xl border border-rose-100 max-w-md mx-auto shadow-sm font-sans flex flex-col items-center justify-center space-y-4 animate-in fade-in zoom-in-95 duration-200">
      {/* Modern Circular Orbital Spinner */}
      <div className="relative w-16 h-16 flex items-center justify-center">
        <svg className="w-full h-full transform -rotate-90" viewBox="0 0 60 60">
          {/* Background track */}
          <circle
            cx="30"
            cy="30"
            r="24"
            stroke="#ffe4e6"
            strokeWidth="3.5"
            fill="none"
          />
          {/* Animated active arc */}
          <circle
            ref={ringRef}
            cx="30"
            cy="30"
            r="24"
            stroke="#dc143c"
            strokeWidth="3.5"
            strokeLinecap="round"
            strokeDasharray="150"
            strokeDashoffset="75"
            fill="none"
            style={{ transformOrigin: '30px 30px' }}
          />
        </svg>

        {/* Center percentage counter */}
        <div ref={pulseRef} className="absolute inset-0 flex items-center justify-center">
          <span className="text-xs font-black text-slate-900 font-mono tracking-tighter">
            {percent}%
          </span>
        </div>
      </div>

      {/* Dynamic Status Text */}
      <div className="text-center space-y-1">
        <div className="text-xs font-bold text-slate-900">
          {steps[stepIndex]}
        </div>
        <div className="text-[11px] text-slate-400 font-medium">
          Crunching channel telemetry & video statistics
        </div>
      </div>

      {/* Sleek Gradient Loading Bar */}
      <div className="w-56 h-1.5 bg-rose-100 rounded-full overflow-hidden relative">
        <div
          className="h-full bg-gradient-to-r from-[#dc143c] via-[#ff2a55] to-[#dc143c] rounded-full transition-all duration-300"
          style={{ width: `${percent}%` }}
        />
      </div>
    </div>
  );
};
