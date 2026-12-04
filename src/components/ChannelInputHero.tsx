import React, { useState, useRef } from 'react';
import { Link as LinkIcon, AlertCircle, Key, ArrowRight } from 'lucide-react';
import { LoadingScanner } from './LoadingScanner';

interface Props {
  onAnalyze: (url: string, apiKey?: string) => Promise<void>;
  isLoading: boolean;
  errorMessage: string | null;
}

export const ChannelInputHero: React.FC<Props> = ({ onAnalyze, isLoading, errorMessage }) => {
  const [inputUrl, setInputUrl] = useState('');
  const [apiKey, setApiKey] = useState('');
  const [showApiKey, setShowApiKey] = useState(false);
  const buttonRef = useRef<HTMLButtonElement>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputUrl.trim() || isLoading) return;
    onAnalyze(inputUrl.trim(), apiKey.trim() || undefined);
  };

  return (
    <div className="bg-white rounded-3xl border border-rose-100 p-6 sm:p-8 shadow-sm font-sans relative overflow-hidden">
      {/* Subtle crimson accent line on top */}
      <div className="absolute top-0 left-0 right-0 h-1 bg-[#dc143c]" />

      <div className="max-w-3xl mx-auto text-center space-y-3">
        <h2 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
          Enter YouTube Channel URL or Handle
        </h2>
        <p className="text-xs sm:text-sm text-slate-500 max-w-xl mx-auto font-normal">
          Enter any YouTube channel link or handle to analyze upload performance and engagement statistics.
        </p>

        {/* Input Form */}
        <form onSubmit={handleSubmit} className="mt-6 space-y-3">
          <div className="flex flex-col sm:flex-row items-stretch gap-2.5 max-w-2xl mx-auto">
            <div className="relative flex-1">
              <LinkIcon className="w-4 h-4 text-slate-400 absolute left-4 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={inputUrl}
                onChange={(e) => setInputUrl(e.target.value)}
                placeholder="https://www.youtube.com/@channel or @handle or channel URL"
                className="w-full pl-11 pr-4 py-3.5 bg-slate-50 border border-slate-200 rounded-2xl text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:border-[#dc143c] focus:bg-white transition-all shadow-inner"
                disabled={isLoading}
              />
            </div>

            <button
              ref={buttonRef}
              type="submit"
              disabled={isLoading || !inputUrl.trim()}
              className="px-6 py-3.5 rounded-2xl bg-[#dc143c] hover:bg-[#b91234] text-white text-sm font-bold shadow-md shadow-rose-200 disabled:opacity-50 disabled:pointer-events-none transition-all flex items-center justify-center gap-2 shrink-0 cursor-pointer"
            >
              <span>{isLoading ? 'Analyzing...' : 'Analyze Channel'}</span>
              {!isLoading && <ArrowRight className="w-4 h-4" />}
            </button>
          </div>

          {/* Quick API Key toggle */}
          <div className="flex items-center justify-center gap-3 pt-1 text-xs">
            <button
              type="button"
              onClick={() => setShowApiKey(!showApiKey)}
              className="text-slate-500 hover:text-[#dc143c] transition-colors flex items-center gap-1 font-medium"
            >
              <Key className="w-3.5 h-3.5" />
              <span>{showApiKey ? 'Hide' : 'Add'} YouTube Data API Key (Optional)</span>
            </button>
          </div>

          {showApiKey && (
            <div className="max-w-md mx-auto pt-2">
              <input
                type="password"
                value={apiKey}
                onChange={(e) => setApiKey(e.target.value)}
                placeholder="YouTube Data API v3 Key (AIzaSy...)"
                className="w-full px-4 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:border-[#dc143c]"
              />
            </div>
          )}

          {/* Error notification */}
          {errorMessage && (
            <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-xs text-[#dc143c] font-medium flex items-center justify-center gap-2 max-w-lg mx-auto">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{errorMessage}</span>
            </div>
          )}

          {/* Loading animation with Trig.js harmonic wave & Anime.js */}
          {isLoading && <LoadingScanner />}
        </form>
      </div>
    </div>
  );
};
