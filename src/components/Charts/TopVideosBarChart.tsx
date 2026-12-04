import React, { useState, useEffect, useRef } from 'react';
import { YouTubeVideo } from '../../types/youtube';
import { formatCompactNumber, formatNumber } from '../../utils/analyzer';
import { animate, stagger } from '../../utils/animation';
import { ThumbsUp, MessageSquare } from 'lucide-react';

interface Props {
  videos: YouTubeVideo[];
  topN?: number;
}

export const TopVideosBarChart: React.FC<Props> = ({ videos, topN = 8 }) => {
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  const sorted = [...videos].sort((a, b) => b.viewCount - a.viewCount).slice(0, topN);
  const maxViews = Math.max(...sorted.map((v) => v.viewCount), 1);

  useEffect(() => {
    if (containerRef.current) {
      const rows = containerRef.current.querySelectorAll('.video-bar-row');
      const bars = containerRef.current.querySelectorAll('.bar-fill');

      if (rows.length > 0) {
        animate(rows, {
          opacity: [0, 1],
          translateY: [15, 0],
          ease: 'outCubic',
          duration: 700,
          delay: stagger(60),
        });
      }

      if (bars.length > 0) {
        animate(bars, {
          scaleX: [0, 1],
          transformOrigin: 'left',
          ease: 'outExpo',
          duration: 1100,
          delay: stagger(70, { start: 100 }),
        });
      }
    }
  }, [videos]);

  return (
    <div
      ref={containerRef}
      className="bg-white rounded-2xl border border-rose-100 p-6 shadow-sm hover:shadow-md transition-shadow font-sans h-full flex flex-col justify-between"
    >
      <div className="flex items-center justify-between mb-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-[#dc143c]" />
            <h3 className="text-base font-bold text-slate-900 tracking-tight">
              Top {topN} Videos by Reach
            </h3>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Hierarchical view volume with engagement metrics
          </p>
        </div>
      </div>

      <div className="space-y-3.5">
        {sorted.map((video, idx) => {
          const widthPct = Math.max(3, (video.viewCount / maxViews) * 100);
          const isHovered = hoveredIndex === idx;

          return (
            <div
              key={video.videoId}
              className={`video-bar-row p-3 rounded-xl border transition-all duration-200 ${
                isHovered
                  ? 'bg-rose-50/70 border-rose-300 shadow-sm translate-x-1'
                  : 'bg-slate-50/70 border-slate-100 hover:border-rose-200'
              }`}
              onMouseEnter={() => setHoveredIndex(idx)}
              onMouseLeave={() => setHoveredIndex(null)}
            >
              <div className="flex items-center justify-between gap-2 mb-1.5 text-xs">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="w-5 h-5 rounded-md bg-[#dc143c] text-white font-bold flex items-center justify-center text-[10px] shrink-0">
                    {idx + 1}
                  </span>
                  <span className="font-semibold text-slate-900 truncate">
                    {video.title}
                  </span>
                  <span className="text-[10px] px-2 py-0.5 rounded-full font-medium bg-white border border-rose-200 text-[#dc143c] shrink-0">
                    {video.duration_parsed}
                  </span>
                </div>
                <div className="flex items-center gap-2 text-right shrink-0">
                  <span className="font-black text-slate-900 font-mono">
                    {formatCompactNumber(video.viewCount)}
                  </span>
                  <span className="text-[11px] text-slate-400 hidden sm:inline">
                    ({formatNumber(video.viewCount)})
                  </span>
                </div>
              </div>

              {/* Progress bar container */}
              <div className="w-full bg-slate-200/80 h-2.5 rounded-full overflow-hidden flex">
                <div
                  className="bar-fill h-full bg-gradient-to-r from-[#dc143c] to-[#e11d48] rounded-full transition-all"
                  style={{ width: `${widthPct}%` }}
                />
              </div>

              {isHovered && (
                <div className="mt-2.5 pt-2 border-t border-rose-200 flex flex-wrap items-center justify-between text-[11px] text-slate-600 animate-in fade-in duration-150">
                  <div className="flex items-center gap-4">
                    <span className="flex items-center gap-1.5">
                      <ThumbsUp className="w-3.5 h-3.5 text-[#dc143c]" />
                      <strong className="text-slate-900">{formatCompactNumber(video.likeCount)}</strong> likes
                    </span>
                    <span className="flex items-center gap-1.5">
                      <MessageSquare className="w-3.5 h-3.5 text-[#dc143c]" />
                      <strong className="text-slate-900">{formatCompactNumber(video.commentCount)}</strong> comments
                    </span>
                  </div>
                  <div className="text-[#dc143c] font-bold">
                    Engagement: {(video.engagement_ratio * 100).toFixed(2)}%
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
