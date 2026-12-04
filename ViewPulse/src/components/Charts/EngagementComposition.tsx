import React from 'react';
import { SummaryStatistics } from '../../types/youtube';
import { formatCompactNumber, formatNumber } from '../../utils/analyzer';

interface Props {
  stats: SummaryStatistics;
}

export const EngagementComposition: React.FC<Props> = ({ stats }) => {
  const { totalLikes, totalComments, totalViews } = stats;
  const totalEngagement = totalLikes + totalComments;

  const likesPct = totalEngagement > 0 ? (totalLikes / totalEngagement) * 100 : 0;
  const commentsPct = totalEngagement > 0 ? (totalComments / totalEngagement) * 100 : 0;

  return (
    <div className="bg-white rounded-2xl border border-rose-100 p-6 shadow-sm hover:shadow-md transition-shadow font-sans h-full flex flex-col justify-between">
      {/* Header */}
      <div>
        <div className="flex items-center gap-2 mb-1">
          <span className="w-2.5 h-2.5 rounded-full bg-[#dc143c]" />
          <h3 className="text-base font-bold text-slate-900 tracking-tight">
            Engagement Ratio Split
          </h3>
        </div>
        <p className="text-xs text-slate-500">
          Cumulative ratio of Likes vs Comments across analyzed videos
        </p>
      </div>

      {totalEngagement === 0 ? (
        <div className="text-xs text-slate-400 py-6 text-center my-auto">No engagement recorded</div>
      ) : (
        <div className="my-auto space-y-3.5 py-2">
          {/* Stacked Ratio Bar */}
          <div className="w-full h-7 rounded-xl bg-slate-100 overflow-hidden flex shadow-inner p-1">
            <div
              className="h-full bg-[#dc143c] rounded-l-lg transition-all duration-700 flex items-center justify-center text-[11px] font-bold text-white overflow-hidden"
              style={{ width: `${likesPct}%` }}
              title={`Likes: ${formatNumber(totalLikes)} (${likesPct.toFixed(1)}%)`}
            >
              {likesPct > 15 && `${likesPct.toFixed(1)}%`}
            </div>
            <div
              className="h-full bg-[#fb7185] rounded-r-lg transition-all duration-700 flex items-center justify-center text-[11px] font-bold text-white overflow-hidden"
              style={{ width: `${commentsPct}%` }}
              title={`Comments: ${formatNumber(totalComments)} (${commentsPct.toFixed(1)}%)`}
            >
              {commentsPct > 15 && `${commentsPct.toFixed(1)}%`}
            </div>
          </div>

          {/* Metric Cards Grid */}
          <div className="grid grid-cols-2 gap-3">
            <div className="p-3 rounded-xl bg-rose-50/80 border border-rose-200">
              <div className="flex items-center justify-between text-xs text-[#dc143c] font-bold mb-1">
                <span className="flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-[#dc143c] inline-block" />
                  Likes
                </span>
                <span>{likesPct.toFixed(1)}%</span>
              </div>
              <div className="text-lg font-black text-slate-900 font-mono">
                {formatCompactNumber(totalLikes)}
              </div>
              <div className="text-[10px] text-slate-500">
                {formatNumber(totalLikes)} likes
              </div>
            </div>

            <div className="p-3 rounded-xl bg-rose-50/40 border border-rose-200">
              <div className="flex items-center justify-between text-xs text-[#e11d48] font-bold mb-1">
                <span className="flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-[#fb7185] inline-block" />
                  Comments
                </span>
                <span>{commentsPct.toFixed(1)}%</span>
              </div>
              <div className="text-lg font-black text-slate-900 font-mono">
                {formatCompactNumber(totalComments)}
              </div>
              <div className="text-[10px] text-slate-500">
                {formatNumber(totalComments)} comments
              </div>
            </div>
          </div>

          {/* Engagement per View stat */}
          <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-100 text-xs flex items-center justify-between text-slate-600">
            <span>Engagement Rate:</span>
            <span className="font-bold text-[#dc143c] font-mono">
              {(stats.avgEngagementRatio * 100).toFixed(2)}%
            </span>
          </div>
        </div>
      )}

      {/* Bottom Summary Takeaway */}
      <div className="mt-3 pt-2.5 border-t border-rose-100/70 text-[11px] text-slate-500 flex items-center justify-between">
        <span>Combined Interactions:</span>
        <strong className="text-slate-900 font-bold font-mono">
          {formatNumber(totalEngagement)}
        </strong>
      </div>
    </div>
  );
};
