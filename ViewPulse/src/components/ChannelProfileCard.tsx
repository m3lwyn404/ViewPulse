import React, { useEffect, useRef } from 'react';
import { ChannelInfo } from '../types/youtube';
import { formatCompactNumber, formatNumber } from '../utils/analyzer';
import { CheckCircle2, Users, Eye, Video, ExternalLink } from 'lucide-react';
import gsap from 'gsap';

interface Props {
  channelInfo: ChannelInfo;
}

export const ChannelProfileCard: React.FC<Props> = ({ channelInfo }) => {
  const cardRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (cardRef.current) {
      gsap.fromTo(
        cardRef.current,
        { opacity: 0, y: 20 },
        { opacity: 1, y: 0, duration: 0.6, ease: 'power3.out' }
      );
    }
  }, [channelInfo]);

  const cleanHandle = channelInfo.customUrl?.replace(/^@/, '');
  const youtubeUrl = `https://www.youtube.com/@${cleanHandle}`;

  return (
    <div
      ref={cardRef}
      className="bg-white rounded-3xl border border-rose-100 p-6 sm:p-7 shadow-sm hover:shadow-md transition-shadow font-sans relative overflow-hidden"
    >
      {/* Banner background if available */}
      {channelInfo.bannerUrl && (
        <div className="absolute top-0 left-0 right-0 h-24 sm:h-28 overflow-hidden opacity-30">
          <img
            src={channelInfo.bannerUrl}
            alt="Channel Banner"
            className="w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-b from-transparent to-white" />
        </div>
      )}

      <div className="relative flex flex-col md:flex-row md:items-center justify-between gap-6 pt-2">
        {/* Left: Original Avatar & Title */}
        <div className="flex items-start sm:items-center gap-5">
          <div className="relative group shrink-0">
            <img
              src={channelInfo.avatarUrl}
              alt={channelInfo.title}
              className="w-20 h-20 sm:w-24 sm:h-24 rounded-2xl border-2 border-white shadow-lg object-cover ring-4 ring-rose-100 group-hover:ring-[#dc143c] transition-all bg-white"
              onError={(e) => {
                // Fallback to stylized high-contrast initials if YouTube hotlink has referrer issue
                (e.target as HTMLImageElement).src = `https://ui-avatars.com/api/?name=${encodeURIComponent(
                  channelInfo.title
                )}&background=DC143C&color=fff&size=512&bold=true`;
              }}
            />
          </div>

          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <h2 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">
                {channelInfo.title}
              </h2>
              <CheckCircle2 className="w-5 h-5 text-[#dc143c] fill-rose-50" />
            </div>

            <div className="flex items-center gap-2 text-xs font-semibold text-slate-500">
              <span className="text-[#dc143c] font-bold">{channelInfo.customUrl}</span>
              <span>•</span>
              <a
                href={youtubeUrl}
                target="_blank"
                rel="noreferrer"
                className="text-slate-400 hover:text-[#dc143c] flex items-center gap-1 transition-colors"
              >
                <span>youtube.com/{channelInfo.customUrl}</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            </div>

            <p className="text-xs text-slate-600 line-clamp-2 max-w-xl font-normal pt-1">
              {channelInfo.description}
            </p>
          </div>
        </div>

        {/* Right: Key Channel Aggregates */}
        <div className="flex items-center gap-3 sm:gap-5 border-t md:border-t-0 md:border-l border-rose-100 pt-4 md:pt-0 md:pl-6 shrink-0">
          {/* Subscribers */}
          <div className="text-left sm:text-center">
            <div className="flex items-center gap-1 text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-0.5">
              <Users className="w-3.5 h-3.5 text-[#dc143c]" />
              <span>Subscribers</span>
            </div>
            <div
              className="text-lg sm:text-xl font-black text-slate-900 font-mono"
              title={
                channelInfo.subscriberCount > 0
                  ? `${formatNumber(channelInfo.subscriberCount)} subscribers`
                  : 'Subscriber count is hidden or private on YouTube'
              }
            >
              {channelInfo.subscriberCount > 0
                ? formatCompactNumber(channelInfo.subscriberCount)
                : 'Hidden'}
            </div>
          </div>

          {/* Views */}
          <div className="text-left sm:text-center">
            <div className="flex items-center gap-1 text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-0.5">
              <Eye className="w-3.5 h-3.5 text-[#dc143c]" />
              <span>Lifetime Views</span>
            </div>
            <div className="text-lg sm:text-xl font-black text-slate-900 font-mono">
              {formatCompactNumber(channelInfo.viewCount)}
            </div>
          </div>

          {/* Videos */}
          <div className="text-left sm:text-center">
            <div className="flex items-center gap-1 text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-0.5">
              <Video className="w-3.5 h-3.5 text-[#dc143c]" />
              <span>Uploads</span>
            </div>
            <div className="text-lg sm:text-xl font-black text-slate-900 font-mono">
              {formatNumber(channelInfo.videoCount)}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
