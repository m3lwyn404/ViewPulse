import React, { useRef, useEffect } from 'react';
import { animate, stagger } from '../utils/animation';

interface Props {
  className?: string;
  size?: number;
}

export const ViewPulseLogo: React.FC<Props> = ({ className = '', size = 40 }) => {
  const logoRef = useRef<SVGSVGElement>(null);

  useEffect(() => {
    if (logoRef.current) {
      // Subtle entrance breath on logo
      animate(logoRef.current.querySelectorAll('.pulse-node'), {
        scale: [0.85, 1.15, 1],
        opacity: [0.7, 1],
        delay: stagger(150),
        ease: 'outElastic(1, .6)',
        duration: 1200,
      });
    }
  }, []);

  return (
    <div
      className={`relative flex items-center justify-center shrink-0 cursor-pointer group ${className}`}
      style={{ width: size, height: size }}
    >
      <svg
        ref={logoRef}
        viewBox="0 0 48 48"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="w-full h-full drop-shadow-sm transition-transform duration-300 group-hover:scale-105"
      >
        <defs>
          {/* Crimson Master Gradients */}
          <linearGradient id="vpMainGradient" x1="4" y1="4" x2="44" y2="44" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#ff2a55" />
            <stop offset="50%" stopColor="#dc143c" />
            <stop offset="100%" stopColor="#88001a" />
          </linearGradient>

          <linearGradient id="vpWingGrad" x1="8" y1="8" x2="36" y2="40" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#ffffff" stopOpacity="0.95" />
            <stop offset="100%" stopColor="#ffe4e8" stopOpacity="0.8" />
          </linearGradient>

          <linearGradient id="vpPulseGrad" x1="14" y1="12" x2="38" y2="34" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#ff4d6d" />
            <stop offset="100%" stopColor="#c9002b" />
          </linearGradient>

          <filter id="vpGlow" x="-20%" y="-20%" width="140%" height="140%">
            <feDropShadow dx="0" dy="2" stdDeviation="3" floodColor="#dc143c" floodOpacity="0.35" />
          </filter>
        </defs>

        {/* Outer Sculpted Hex-Squircle Shield */}
        <rect
          x="3"
          y="3"
          width="42"
          height="42"
          rx="12"
          fill="url(#vpMainGradient)"
          filter="url(#vpGlow)"
        />

        {/* Subtle internal bevel border */}
        <rect
          x="3.75"
          y="3.75"
          width="40.5"
          height="40.5"
          rx="11.25"
          stroke="#ffffff"
          strokeOpacity="0.2"
          strokeWidth="1.5"
        />

        {/* Geometric Monogram: Intersecting 'V' + Dynamic Cardiographic Frequency Vector */}
        {/* Left Wing of 'V' - Clean sharp aerodynamic chevron */}
        <path
          d="M12 14L22 35C22.6 36.3 24.4 36.3 25 35L30 25.5"
          stroke="url(#vpWingGrad)"
          strokeWidth="3.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        {/* Right Dynamic Pulse Waveform emerging through the 'V' apex */}
        <path
          d="M21 27L24 13L29 28L33 19L36 23"
          stroke="#ffffff"
          strokeWidth="3.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        {/* Focal Pulse Core Star/Diamond */}
        <circle
          cx="24"
          cy="13"
          r="2.2"
          fill="#ffffff"
          className="pulse-node"
        />

        {/* Accent rhythmic dot at pulse tail */}
        <circle
          cx="36"
          cy="23"
          r="1.8"
          fill="#ffe4e8"
          className="pulse-node"
        />

        {/* Corner micro accent dot */}
        <circle
          cx="12"
          cy="14"
          r="1.8"
          fill="#ffffff"
          fillOpacity="0.9"
        />
      </svg>
    </div>
  );
};
