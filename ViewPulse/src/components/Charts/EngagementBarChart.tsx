import React, { useEffect, useRef } from 'react';
import { YouTubeVideo } from '../../types/youtube';
import { formatCompactNumber } from '../../utils/analyzer';
import { animate, stagger } from '../../utils/animation';

interface Props {
  videos: YouTubeVideo[];
}

export const EngagementBarChart: React.FC<Props> = ({ videos }) => {
  const topVideos = [...videos].sort((a, b) => b.viewCount - a.viewCount).slice(0, 4);
  const containerRef = useRef<HTMLDivElement>(null);

  const maxLikes = Math.max(...topVideos.map((v) => v.likeCount), 1);
  const maxComments = Math.max(...topVideos.map((v) => v.commentCount), 1);
  const maxEngage = Math.max(maxLikes, maxComments);

  useEffect(() => {
    if (containerRef.current) {
      const rows = containerRef.current.querySelectorAll('.engage-row');
      const bars = containerRef.current.querySelectorAll('.engage-bar');

      if (rows.length > 0) {
        animate(rows, {
          opacity: [0, 1],
          translateY: [10, 0],
          ease: 'outCubic',
          duration: 600,
          delay: stagger(50),
        });
      }

      if (bars.length > 0) {
        animate(bars, {
          scaleX: [0, 1],
          transformOrigin: 'left',
          ease: 'outExpo',
          duration: 900,
          delay: stagger(50, { start: 100 }),
        });
      }
    }
  }, [videos]);

  return (
    <div
      ref={containerRef}
      className="bg-white rounded-2xl border border-rose-100 p-6 shadow-sm hover:shadow-md transition-shadow font-sans h-full flex flex-col justify-between"
    >
      {/* Header */}
      <div>
        <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-[#dc143c]" />
            <h3 className="text-base font-bold text-slate-900 tracking-tight">
              Top Videos: Likes vs. Comments
            </h3>
          </div>

          {/* Legend */}
          <div className="flex items-center gap-3 text-xs font-semibold">
            <div className="flex items-center gap-1.5 text-slate-700">
              <span className="w-2.5 h-2.5 rounded-sm bg-[#dc143c] inline-block" />
              <span>Likes</span>
            </div>
            <div className="flex items-center gap-1.5 text-slate-700">
              <span className="w-2.5 h-2.5 rounded-sm bg-[#fb7185] inline-block" />
              <span>Comments</span>
            </div>
          </div>
        </div>
        <p className="text-xs text-slate-500">
          Comparative interaction volume across flagship uploads
        </p>
      </div>

      {/* Videos List */}
      <div className="my-auto space-y-3 py-2">
        {topVideos.map((video, idx) => {
          const likePct = Math.max(3, (video.likeCount / maxEngage) * 100);
          const commentPct = Math.max(3, (video.commentCount / maxEngage) * 100);

          return (
            <div key={video.videoId} className="engage-row space-y-1">
              <div className="flex items-center justify-between text-xs text-slate-700">
                <span className="font-semibold truncate max-w-[70%] text-slate-900">
                  #{idx + 1} {video.title}
                </span>
                <span className="text-[11px] text-slate-400 font-mono">
                  {formatCompactNumber(video.viewCount)} views
                </span>
              </div>

              {/* Likes Bar */}
              <div className="flex items-center gap-2">
                <span className="text-[10px] text-[#dc143c] w-12 shrink-0 font-bold uppercase tracking-wider">Likes</span>
                <div className="flex-1 bg-slate-100 h-2 rounded-full overflow-hidden">
                  <div
                    className="engage-bar h-full bg-[#dc143c] rounded-full transition-all"
                    style={{ width: `${likePct}%` }}
                  />
                </div>
                <span className="text-[11px] text-slate-800 w-14 text-right font-mono font-bold">
                  {formatCompactNumber(video.likeCount)}
                </span>
              </div>

              {/* Comments Bar */}
              <div className="flex items-center gap-2">
                <span className="text-[10px] text-[#e11d48] w-12 shrink-0 font-bold uppercase tracking-wider">Comments</span>
                <div className="flex-1 bg-slate-100 h-2 rounded-full overflow-hidden">
                  <div
                    className="engage-bar h-full bg-[#fb7185] rounded-full transition-all"
                    style={{ width: `${commentPct}%` }}
                  />
                </div>
                <span className="text-[11px] text-slate-800 w-14 text-right font-mono font-bold">
                  {formatCompactNumber(video.commentCount)}
                </span>
              </div>
            </div>
          );
        })}
      </div>

      {/* Bottom Summary Takeaway */}
      <div className="mt-3 pt-2.5 border-t border-rose-100/70 text-[11px] text-slate-500 flex items-center justify-between">
        <span>Lead Video Ratio:</span>
        <strong className="text-slate-900 font-bold font-mono">
          {topVideos[0] ? `${(topVideos[0].engagement_ratio * 100).toFixed(2)}%` : '0%'}
        </strong>
      </div>
    </div>
  );
};
