import React, { useState, useEffect, useRef } from 'react';
import { YouTubeVideo } from '../../types/youtube';
import { formatCompactNumber, formatNumber } from '../../utils/analyzer';
import { trigSmoothSpline, Point2D } from '../../utils/trig';
import { animate, stagger } from '../../utils/animation';

interface Props {
  videos: YouTubeVideo[];
  channelTitle: string;
}

export const HourlyViewsChart: React.FC<Props> = ({ videos, channelTitle }) => {
  const [hoveredHour, setHoveredHour] = useState<number | null>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const pathRef = useRef<SVGPathElement>(null);
  const areaRef = useRef<SVGPathElement>(null);
  const peakPinRef = useRef<SVGGElement>(null);

  const hourlyData: { hour: number; totalViews: number; videoCount: number }[] = [];
  for (let h = 0; h < 24; h++) {
    hourlyData.push({ hour: h, totalViews: 0, videoCount: 0 });
  }

  videos.forEach((v) => {
    if (v.publish_hour >= 0 && v.publish_hour < 24) {
      hourlyData[v.publish_hour].totalViews += v.viewCount;
      hourlyData[v.publish_hour].videoCount += 1;
    }
  });

  const maxViews = Math.max(...hourlyData.map((d) => d.totalViews), 1);
  const peakItem = hourlyData.reduce((prev, curr) => (curr.totalViews > prev.totalViews ? curr : prev), hourlyData[0]);

  const width = 640;
  const height = 350;
  const padding = { top: 40, right: 30, bottom: 50, left: 65 };
  const plotWidth = width - padding.left - padding.right;
  const plotHeight = height - padding.top - padding.bottom;

  const getX = (hour: number) => padding.left + (hour / 23) * plotWidth;
  const getY = (views: number) => padding.top + plotHeight - (views / maxViews) * plotHeight;

  // Compute smooth curve points using Trigonometric Spline
  const splinePoints: Point2D[] = hourlyData.map((d) => ({
    x: getX(d.hour),
    y: getY(d.totalViews),
  }));

  const smoothCurvePath = trigSmoothSpline(splinePoints);
  const areaPath = `${smoothCurvePath} L ${getX(23)} ${padding.top + plotHeight} L ${getX(0)} ${padding.top + plotHeight} Z`;

  // Animate curve drawing, area reveal, dot pops, and peak pin bounce with Anime.js
  useEffect(() => {
    if (pathRef.current) {
      // Calculate real SVG stroke length
      const length = pathRef.current.getTotalLength ? pathRef.current.getTotalLength() : 1200;
      pathRef.current.style.strokeDasharray = `${length}`;
      pathRef.current.style.strokeDashoffset = `${length}`;

      animate(pathRef.current, {
        strokeDashoffset: [length, 0],
        ease: 'inOutCubic',
        duration: 1400,
      });
    }

    if (areaRef.current) {
      animate(areaRef.current, {
        opacity: [0, 0.9],
        ease: 'outQuad',
        duration: 900,
        delay: 500,
      });
    }

    if (svgRef.current) {
      const dots = svgRef.current.querySelectorAll('.hour-dot');
      if (dots.length > 0) {
        animate(dots, {
          scale: [0, 1],
          opacity: [0, 1],
          ease: 'outElastic(1, .75)',
          duration: 700,
          delay: stagger(30, { start: 400 }),
        });
      }
    }

    if (peakPinRef.current) {
      animate(peakPinRef.current, {
        translateY: [-20, 0],
        scale: [0.7, 1],
        opacity: [0, 1],
        ease: 'outBounce',
        duration: 900,
        delay: 1100,
      });
    }
  }, [videos]);

  const formatHourLabel = (h: number) => {
    const ampm = h >= 12 ? 'PM' : 'AM';
    const displayH = h % 12 === 0 ? 12 : h % 12;
    return `${displayH}${ampm}`;
  };

  return (
    <div className="relative bg-white rounded-2xl border border-rose-100 p-6 shadow-sm hover:shadow-md transition-shadow font-sans">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-[#dc143c]" />
            <h3 className="text-base font-bold text-slate-900 tracking-tight">
              Publish Hour Activity & Reach
            </h3>
            <span className="text-[11px] px-2.5 py-0.5 rounded-full bg-rose-50 text-[#dc143c] font-bold border border-rose-200">
              Peak: {formatHourLabel(peakItem.hour)} UTC
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Harmonic trigonometric curve mapping total video reach against release timing
          </p>
        </div>
      </div>

      <div className="w-full overflow-x-auto">
        <svg ref={svgRef} viewBox={`0 0 ${width} ${height}`} className="w-full h-auto max-h-[350px] select-none">
          <defs>
            <linearGradient id="crimsonAreaGradient" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#dc143c" stopOpacity="0.25" />
              <stop offset="100%" stopColor="#ffffff" stopOpacity="0.0" />
            </linearGradient>
          </defs>

          {/* Horizontal grid lines */}
          {[0, 0.25, 0.5, 0.75, 1].map((pct, i) => {
            const val = maxViews * pct;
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
                  {formatCompactNumber(val)}
                </text>
              </g>
            );
          })}

          {/* Hour ticks */}
          {[0, 3, 6, 9, 12, 15, 18, 21, 23].map((h) => {
            const x = getX(h);
            return (
              <g key={`x-tick-${h}`}>
                <line
                  x1={x}
                  y1={padding.top}
                  x2={x}
                  y2={padding.top + plotHeight}
                  stroke="#ffe4e6"
                  strokeDasharray="3 3"
                  strokeWidth={0.8}
                />
                <text
                  x={x}
                  y={padding.top + plotHeight + 18}
                  textAnchor="middle"
                  fontSize={11}
                  fill="#64748b"
                  fontWeight="500"
                >
                  {formatHourLabel(h)}
                </text>
              </g>
            );
          })}

          {/* Gradient area */}
          <path ref={areaRef} d={areaPath} fill="url(#crimsonAreaGradient)" />

          {/* Smooth trigonometric spline curve */}
          <path
            ref={pathRef}
            d={smoothCurvePath}
            fill="none"
            stroke="#dc143c"
            strokeWidth={3.5}
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          {/* Hover guideline */}
          {hoveredHour !== null && (
            <line
              x1={getX(hoveredHour)}
              y1={padding.top}
              x2={getX(hoveredHour)}
              y2={padding.top + plotHeight}
              stroke="#dc143c"
              strokeDasharray="3 3"
              strokeWidth={1.5}
              opacity={0.8}
            />
          )}

          {/* Data points */}
          {hourlyData.map((d) => {
            const cx = getX(d.hour);
            const cy = getY(d.totalViews);
            const isPeak = d.hour === peakItem.hour;
            const isHovered = hoveredHour === d.hour;

            return (
              <circle
                key={`dot-${d.hour}`}
                cx={cx}
                cy={cy}
                r={isPeak ? 7 : isHovered ? 6 : 4}
                fill={isPeak ? '#dc143c' : '#ffffff'}
                stroke="#dc143c"
                strokeWidth={isPeak ? 3.5 : 2.5}
                className="hour-dot cursor-pointer transition-all duration-200"
                style={{
                  transformOrigin: `${cx}px ${cy}px`,
                  filter: isHovered || isPeak ? 'drop-shadow(0 2px 4px rgba(220, 20, 60, 0.4))' : 'none',
                }}
                onMouseEnter={() => setHoveredHour(d.hour)}
                onMouseLeave={() => setHoveredHour(null)}
              />
            );
          })}

          {/* Peak callout pin with bounce */}
          {peakItem.totalViews > 0 && (
            <g
              ref={peakPinRef}
              transform={`translate(${getX(peakItem.hour)}, ${getY(peakItem.totalViews) - 18})`}
              className="pointer-events-none"
            >
              <rect
                x="-45"
                y="-22"
                width="90"
                height="22"
                rx="7"
                fill="#dc143c"
                filter="drop-shadow(0 2px 5px rgba(220, 20, 60, 0.4))"
              />
              <text
                x="0"
                y="-7"
                textAnchor="middle"
                fontSize="11"
                fontWeight="800"
                fill="#ffffff"
              >
                Peak: {formatHourLabel(peakItem.hour)}
              </text>
            </g>
          )}

          {/* Axis label */}
          <text
            x={padding.left + plotWidth / 2}
            y={height - 10}
            textAnchor="middle"
            fontSize={12}
            fill="#334155"
            fontWeight="700"
          >
            Publish Time (UTC 24-Hour Cycle)
          </text>
        </svg>
      </div>

      {hoveredHour !== null && (
        <div className="mt-3 p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs flex items-center justify-between text-slate-700 animate-in fade-in duration-150">
          <div className="flex items-center gap-2">
            <span className="font-bold text-slate-900">Hour {hoveredHour}:00 ({formatHourLabel(hoveredHour)})</span>
            <span className="text-slate-400">•</span>
            <span>{hourlyData[hoveredHour].videoCount} videos released</span>
          </div>
          <div className="font-bold text-[#dc143c]">
            {formatNumber(hourlyData[hoveredHour].totalViews)} cumulative views
          </div>
        </div>
      )}
    </div>
  );
};
