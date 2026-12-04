import React, { useState, useEffect, useRef } from 'react';
import { YouTubeVideo } from '../../types/youtube';
import { formatCompactNumber, formatNumber } from '../../utils/analyzer';
import { animate, stagger } from '../../utils/animation';

interface Props {
  videos: YouTubeVideo[];
  channelTitle: string;
}

export const ScatterPlot: React.FC<Props> = ({ videos, channelTitle }) => {
  const [hoveredVideo, setHoveredVideo] = useState<YouTubeVideo | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);

  const validVideos = videos.filter((v) => v.viewCount > 0);

  // Layout bounds
  const width = 640;
  const height = 350;
  const padding = { top: 25, right: 30, bottom: 50, left: 65 };
  const plotWidth = width - padding.left - padding.right;
  const plotHeight = height - padding.top - padding.bottom;

  // Log10 scale for Views
  const views = validVideos.map((v) => v.viewCount);
  const minViews = Math.min(...views, 1);
  const maxViews = Math.max(...views, 100);

  const logMinViews = Math.floor(Math.log10(Math.max(1, minViews)));
  const logMaxViews = Math.ceil(Math.log10(maxViews));
  const logViewRange = Math.max(1, logMaxViews - logMinViews);

  // Linear scale for Engagement Ratio
  const ratios = validVideos.map((v) => v.engagement_ratio);
  const maxRatio = Math.max(...ratios, 0.01) * 1.15;
  const minRatio = 0;

  const getX = (viewCount: number) => {
    const logVal = Math.log10(Math.max(1, viewCount));
    const normalized = (logVal - logMinViews) / logViewRange;
    return padding.left + normalized * plotWidth;
  };

  const getY = (ratio: number) => {
    const normalized = (ratio - minRatio) / (maxRatio - minRatio);
    return padding.top + plotHeight - normalized * plotHeight;
  };

  // Crimson & White inspired color coding for video types
  const getColor = (category: string) => {
    switch (category) {
      case 'Shorts':
        return '#dc143c'; // Pure Crimson
      case 'Standard':
        return '#e11d48'; // Rose crimson
      case 'Long-form':
        return '#990024'; // Deep dark crimson
      default:
        return '#dc143c';
    }
  };

  // Trendline calculation
  let trendlinePath = '';
  if (validVideos.length >= 2) {
    const n = validVideos.length;
    let sumX = 0;
    let sumY = 0;
    let sumXY = 0;
    let sumXX = 0;

    validVideos.forEach((v) => {
      const x = Math.log10(v.viewCount);
      const y = v.engagement_ratio;
      sumX += x;
      sumY += y;
      sumXY += x * y;
      sumXX += x * x;
    });

    const slope = (n * sumXY - sumX * sumY) / Math.max(1e-9, n * sumXX - sumX * sumX);
    const intercept = (sumY - slope * sumX) / n;

    const startXVal = Math.pow(10, logMinViews);
    const endXVal = Math.pow(10, logMaxViews);

    const startYVal = slope * logMinViews + intercept;
    const endYVal = slope * logMaxViews + intercept;

    const x1 = getX(startXVal);
    const y1 = Math.max(padding.top, Math.min(padding.top + plotHeight, getY(startYVal)));
    const x2 = getX(endXVal);
    const y2 = Math.max(padding.top, Math.min(padding.top + plotHeight, getY(endYVal)));

    trendlinePath = `M ${x1} ${y1} L ${x2} ${y2}`;
  }

  // Animate dots entrance using Anime.js
  useEffect(() => {
    if (svgRef.current) {
      const dots = svgRef.current.querySelectorAll('.scatter-dot');
      if (dots.length > 0) {
        animate(dots, {
          scale: [0, 1],
          opacity: [0, 0.9],
          delay: stagger(25),
          ease: 'outElastic(1, .8)',
          duration: 800,
        });
      }

      const trendline = svgRef.current.querySelector('.scatter-trendline');
      if (trendline) {
        animate(trendline, {
          opacity: [0, 0.8],
          ease: 'inOutSine',
          duration: 1000,
        });
      }
    }
  }, [videos]);

  const xTicks = [];
  for (let i = logMinViews; i <= logMaxViews; i++) {
    const val = Math.pow(10, i);
    xTicks.push({
      val,
      label: formatCompactNumber(val),
      x: getX(val),
    });
  }

  const yTicks = [0, maxRatio * 0.25, maxRatio * 0.5, maxRatio * 0.75, maxRatio];

  if (validVideos.length === 0) {
    return (
      <div className="h-72 flex items-center justify-center bg-white rounded-2xl border border-rose-100 text-slate-400 font-sans shadow-sm">
        No video data available to render scatter plot
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      className="relative bg-white rounded-2xl border border-rose-100 p-6 shadow-sm hover:shadow-md transition-shadow font-sans"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-[#dc143c]" />
            <h3 className="text-base font-bold text-slate-900 tracking-tight">
              Views vs. Engagement Ratio
            </h3>
            <span className="text-[11px] px-2 py-0.5 rounded-full bg-rose-50 text-[#dc143c] font-semibold border border-rose-200">
              Log10 Scale
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Correlation between reach volume and engagement quotient (likes + comments) / views
          </p>
        </div>

        {/* Legend */}
        <div className="flex items-center gap-3 text-xs">
          <div className="flex items-center gap-1.5 text-slate-700">
            <span className="w-2.5 h-2.5 rounded-full bg-[#dc143c] inline-block" />
            <span>Shorts (≤1m)</span>
          </div>
          <div className="flex items-center gap-1.5 text-slate-700">
            <span className="w-2.5 h-2.5 rounded-full bg-[#e11d48] inline-block" />
            <span>Standard (1-10m)</span>
          </div>
          <div className="flex items-center gap-1.5 text-slate-700">
            <span className="w-2.5 h-2.5 rounded-full bg-[#990024] inline-block" />
            <span>Long-form (&gt;10m)</span>
          </div>
        </div>
      </div>

      <div className="w-full overflow-x-auto">
        <svg
          ref={svgRef}
          viewBox={`0 0 ${width} ${height}`}
          className="w-full h-auto max-h-[350px] select-none"
        >
          {/* Grid lines */}
          {xTicks.map((tick, i) => (
            <g key={`x-grid-${i}`}>
              <line
                x1={tick.x}
                y1={padding.top}
                x2={tick.x}
                y2={padding.top + plotHeight}
                stroke="#ffe4e6"
                strokeDasharray="4 4"
                strokeWidth={1}
              />
              <text
                x={tick.x}
                y={padding.top + plotHeight + 18}
                textAnchor="middle"
                fontSize={11}
                fill="#64748b"
                fontWeight="500"
              >
                {tick.label}
              </text>
            </g>
          ))}

          {yTicks.map((val, i) => {
            const y = getY(val);
            return (
              <g key={`y-grid-${i}`}>
                <line
                  x1={padding.left}
                  y1={y}
                  x2={padding.left + plotWidth}
                  y2={y}
                  stroke="#ffe4e6"
                  strokeDasharray="4 4"
                  strokeWidth={1}
                />
                <text
                  x={padding.left - 8}
                  y={y + 4}
                  textAnchor="end"
                  fontSize={11}
                  fill="#64748b"
                  fontWeight="500"
                >
                  {(val * 100).toFixed(1)}%
                </text>
              </g>
            );
          })}

          {/* Axes labels */}
          <text
            x={padding.left + plotWidth / 2}
            y={height - 10}
            textAnchor="middle"
            fontSize={12}
            fill="#334155"
            fontWeight="700"
          >
            Video Views (Logarithmic Scale)
          </text>
          <text
            transform={`rotate(-90 ${18} ${padding.top + plotHeight / 2})`}
            x={18}
            y={padding.top + plotHeight / 2}
            textAnchor="middle"
            fontSize={12}
            fill="#334155"
            fontWeight="700"
          >
            Engagement Rate (%)
          </text>

          {/* Trendline */}
          {trendlinePath && (
            <path
              className="scatter-trendline"
              d={trendlinePath}
              fill="none"
              stroke="#dc143c"
              strokeWidth={2}
              strokeDasharray="6 4"
              opacity={0.8}
            />
          )}

          {/* Data Points */}
          {validVideos.map((video) => {
            const cx = getX(video.viewCount);
            const cy = getY(video.engagement_ratio);
            const isHovered = hoveredVideo?.videoId === video.videoId;

            return (
              <circle
                key={video.videoId}
                cx={cx}
                cy={cy}
                r={isHovered ? 8 : 5.5}
                fill={getColor(video.formatCategory)}
                stroke="#ffffff"
                strokeWidth={isHovered ? 2.5 : 1.5}
                className="scatter-dot cursor-pointer transition-all duration-150"
                style={{ filter: isHovered ? 'drop-shadow(0 2px 4px rgba(220, 20, 60, 0.4))' : 'none' }}
                onMouseEnter={() => setHoveredVideo(video)}
                onMouseLeave={() => setHoveredVideo(null)}
              />
            );
          })}
        </svg>
      </div>

      {/* Floating Detail Card */}
      {hoveredVideo && (
        <div className="absolute z-20 top-4 right-6 bg-white border border-rose-200 shadow-xl rounded-xl p-3.5 w-64 text-xs animate-in fade-in duration-150">
          <div className="font-bold text-slate-900 line-clamp-2 mb-2 leading-snug">
            {hoveredVideo.title}
          </div>
          <div className="grid grid-cols-2 gap-y-1 text-slate-600">
            <span className="text-slate-400">Duration:</span>
            <span className="font-semibold text-right text-[#dc143c]">
              {hoveredVideo.formatCategory} ({hoveredVideo.duration_parsed})
            </span>
            <span className="text-slate-400">Views:</span>
            <span className="font-bold text-right text-slate-900">
              {formatNumber(hoveredVideo.viewCount)}
            </span>
            <span className="text-slate-400">Likes:</span>
            <span className="font-medium text-right text-slate-700">
              {formatNumber(hoveredVideo.likeCount)}
            </span>
            <span className="text-slate-400">Comments:</span>
            <span className="font-medium text-right text-slate-700">
              {formatNumber(hoveredVideo.commentCount)}
            </span>
            <span className="text-slate-400">Engagement:</span>
            <span className="font-black text-right text-[#dc143c]">
              {(hoveredVideo.engagement_ratio * 100).toFixed(2)}%
            </span>
          </div>
        </div>
      )}
    </div>
  );
};
