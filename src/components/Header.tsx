import React from 'react';
import { ViewPulseLogo } from './ViewPulseLogo';

export const Header: React.FC = () => {
  return (
    <header className="border-b border-rose-100 bg-white/95 backdrop-blur-md sticky top-0 z-40 font-sans">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-3.5">
        <div className="flex items-center justify-between gap-4">
          {/* Logo & Title: ViewPulse */}
          <div className="flex items-center gap-3">
            <ViewPulseLogo size={38} />
            <div className="flex items-center gap-2">
              <h1 className="text-xl font-black text-slate-900 tracking-tight">
                ViewPulse
              </h1>
              <span className="text-[10px] uppercase tracking-wider px-2 py-0.5 rounded-full bg-rose-50 text-[#dc143c] font-bold border border-rose-200">
                v3
              </span>
            </div>
          </div>
        </div>
      </div>
    </header>
  );
};
