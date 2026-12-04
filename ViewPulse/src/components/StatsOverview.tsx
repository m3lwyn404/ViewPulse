import React, { useEffect, useRef } from 'react';
import { SummaryStatistics, ChannelInfo } from '../types/youtube';
import { formatCompactNumber, formatNumber } from '../utils/analyzer';
import { Eye, ThumbsUp, MessageSquare, BarChart3, Clock, Zap } from 'lucide-react';
import gsap from 'gsap';

interface Props {
  stats: SummaryStatistics;
  channelInfo: ChannelInfo;
  quotaUsed: number;
  quotaSource?: 'gateway' | 'api';
  sessionQueries?: number;
}

export const StatsOverview: React.FC<Props> = ({
  stats,
  channelInfo,
  quotaUsed,
  quotaSource = 'gateway',
  sessionQueries = 1,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (containerRef.current) {
      gsap.fromTo(
        containerRef.current.children,
        { opacity: 0, y: 15 },
        {
          opacity: 1,
          y: 0,
          duration: 0.5,
          stagger: 0.08,
          ease: 'power2.out',
        }
      );
    }
  }, [stats]);

  return (
    <div ref={containerRef} className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4 font-sans">
      {/* Total Views */}
      <div className="bg-white border border-rose-100 rounded-2xl p-4 shadow-sm hover:shadow-md hover:border-rose-200 transition-all">
        <div className="flex items-center justify-between text-slate-500 mb-2">
          <span className="text-xs font-bold uppercase tracking-wider text-slate-500">Total Views</span>
          <div className="p-1.5 rounded-lg bg-rose-50 text-[#dc143c]">
            <Eye className="w-4 h-4" />
          </div>
        </div>
        <div className="text-2xl font-black text-slate-900 font-mono tracking-tight">
          {formatCompactNumber(stats.totalViews)}
        </div>
        <div className="text-[11px] text-slate-400 mt-1 truncate">
          Avg {formatCompactNumber(stats.avgViews)} / video
        </div>
      </div>

      {/* Engagement Ratio */}
      <div className="bg-white border border-rose-100 rounded-2xl p-4 shadow-sm hover:shadow-md hover:border-rose-200 transition-all">
        <div className="flex items-center justify-between text-slate-500 mb-2">
          <span className="text-xs font-bold uppercase tracking-wider text-slate-500">Engagement</span>
          <div className="p-1.5 rounded-lg bg-rose-50 text-[#dc143c]">
            <BarChart3 className="w-4 h-4" />
          </div>
        </div>
        <div className="text-2xl font-black text-[#dc143c] font-mono tracking-tight">
          {(stats.avgEngagementRatio * 100).toFixed(2)}%
        </div>
        <div className="text-[11px] text-slate-400 mt-1">
          (Likes + Comments) / Views
        </div>
      </div>

      {/* Total Likes */}
      <div className="bg-white border border-rose-100 rounded-2xl p-4 shadow-sm hover:shadow-md hover:border-rose-200 transition-all">
        <div className="flex items-center justify-between text-slate-500 mb-2">
          <span className="text-xs font-bold uppercase tracking-wider text-slate-500">Total Likes</span>
          <div className="p-1.5 rounded-lg bg-rose-50 text-[#dc143c]">
            <ThumbsUp className="w-4 h-4" />
          </div>
        </div>
        <div className="text-2xl font-black text-slate-900 font-mono tracking-tight">
          {formatCompactNumber(stats.totalLikes)}
        </div>
        <div className="text-[11px] text-slate-400 mt-1 truncate">
          Avg {formatCompactNumber(stats.avgLikes)} / video
        </div>
      </div>

      {/* Total Comments */}
      <div className="bg-white border border-rose-100 rounded-2xl p-4 shadow-sm hover:shadow-md hover:border-rose-200 transition-all">
        <div className="flex items-center justify-between text-slate-500 mb-2">
          <span className="text-xs font-bold uppercase tracking-wider text-slate-500">Total Comments</span>
          <div className="p-1.5 rounded-lg bg-rose-50 text-[#dc143c]">
            <MessageSquare className="w-4 h-4" />
          </div>
        </div>
        <div className="text-2xl font-black text-slate-900 font-mono tracking-tight">
          {formatCompactNumber(stats.totalComments)}
        </div>
        <div className="text-[11px] text-slate-400 mt-1 truncate">
          Avg {formatCompactNumber(stats.avgComments)} / video
        </div>
      </div>

      {/* Sample Size */}
      <div className="bg-white border border-rose-100 rounded-2xl p-4 shadow-sm hover:shadow-md hover:border-rose-200 transition-all">
        <div className="flex items-center justify-between text-slate-500 mb-2">
          <span className="text-xs font-bold uppercase tracking-wider text-slate-500">Analyzed</span>
          <div className="p-1.5 rounded-lg bg-rose-50 text-[#dc143c]">
            <Clock className="w-4 h-4" />
          </div>
        </div>
        <div className="text-2xl font-black text-[#dc143c] font-mono tracking-tight">
          {stats.totalVideos}
        </div>
        <div className="text-[11px] text-slate-400 mt-1 truncate">
          of {formatNumber(channelInfo.videoCount)} total videos
        </div>
      </div>

      {/* API Quota Used / Live Gateway Status */}
      <div className="bg-white border border-rose-100 rounded-2xl p-4 shadow-sm hover:shadow-md hover:border-rose-200 transition-all flex flex-col justify-between">
        <div>
          <div className="flex items-center justify-between text-slate-500 mb-2">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
              {quotaSource === 'api' ? 'API Quota Spent' : 'Gateway Stream'}
            </span>
            <div
              className={`p-1.5 rounded-lg ${
                quotaSource === 'api' ? 'bg-amber-50 text-amber-600' : 'bg-rose-50 text-[#dc143c]'
              }`}
            >
              <Zap className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-black text-slate-900 font-mono tracking-tight flex items-baseline gap-1.5">
            {quotaUsed}{' '}
            <span className="text-xs font-normal text-slate-400">/ 10K units</span>
          </div>
        </div>

        <div className="mt-2 pt-2 border-t border-slate-100/80">
          <div className="text-[11px] font-semibold flex items-center justify-between">
            <span className={quotaSource === 'api' ? 'text-amber-700' : 'text-[#dc143c]'}>
              {quotaSource === 'api' ? 'API v3 Active' : 'Direct Live Stream'}
            </span>
            <span className="text-[10px] px-1.5 py-0.5 rounded-md bg-slate-100 text-slate-600 font-mono font-bold">
              Query #{sessionQueries}
            </span>
          </div>
          <div className="text-[10px] text-slate-400 mt-0.5">
            {quotaSource === 'api'
              ? `${((quotaUsed / 10000) * 100).toFixed(2)}% daily Google allowance`
              : 'Direct gateway analysis without quota limits'}
          </div>
        </div>
      </div>
    </div>
  );
};
