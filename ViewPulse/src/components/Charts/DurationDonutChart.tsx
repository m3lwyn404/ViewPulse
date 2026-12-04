import React, { useState, useEffect, useRef } from 'react';
import { SummaryStatistics } from '../../types/youtube';
import { polarToCartesian } from '../../utils/trig';
import { animate, stagger } from '../../utils/animation';

interface Props {
  stats: SummaryStatistics;
}

export const DurationDonutChart: React.FC<Props> = ({ stats }) => {
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const legendRef = useRef<HTMLDivElement>(null);

  const { shorts, standard, longForm } = stats.durationBreakdown;
  const total = shorts + standard + longForm;

  const data = [
    { label: 'Shorts (≤1m)', category: 'Shorts', count: shorts, color: '#dc143c', bg: 'bg-[#dc143c]', text: 'text-[#dc143c]' },
    { label: 'Standard (1-10m)', category: 'Standard', count: standard, color: '#e11d48', bg: 'bg-[#e11d48]', text: 'text-[#e11d48]' },
    { label: 'Long-form (>10m)', category: 'Long-form', count: longForm, color: '#990024', bg: 'bg-[#990024]', text: 'text-[#990024]' },
  ];

  // Find dominant category
  const dominant = data.reduce((prev, curr) => (curr.count > prev.count ? curr : prev), data[0]);

  const size = 150;
  const strokeWidth = 22;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;

  // Smooth entrance animation using Anime.js
  useEffect(() => {
    if (svgRef.current) {
      const circles = svgRef.current.querySelectorAll('.donut-segment');
      if (circles.length > 0) {
        circles.forEach((circle, idx) => {
          const targetOffset = parseFloat(circle.getAttribute('data-target-offset') || '0');
          animate(circle, {
            strokeDashoffset: [circumference, targetOffset],
            ease: 'outQuart',
            duration: 1200,
            delay: idx * 120,
          });
        });
      }
    }

    if (legendRef.current) {
      const items = legendRef.current.querySelectorAll('.legend-row');
      if (items.length > 0) {
        animate(items, {
          opacity: [0, 1],
          translateY: [8, 0],
          ease: 'outCubic',
          duration: 600,
          delay: stagger(60),
        });
      }
    }
  }, [stats]);

  if (total === 0) {
    return (
      <div className="bg-white rounded-2xl border border-rose-100 p-6 shadow-sm font-sans h-full flex flex-col justify-center items-center">
        <h3 className="text-base font-bold text-slate-900">Duration Breakdown</h3>
        <p className="text-xs text-slate-400 py-6 text-center">No duration data available</p>
      </div>
    );
  }

  let accumulatedPercent = 0;

  return (
    <div className="bg-white rounded-2xl border border-rose-100 p-6 shadow-sm hover:shadow-md transition-shadow font-sans h-full flex flex-col justify-between">
      {/* Header */}
      <div>
        <div className="flex items-center gap-2 mb-1">
          <span className="w-2.5 h-2.5 rounded-full bg-[#dc143c]" />
          <h3 className="text-base font-bold text-slate-900 tracking-tight">
            Duration Distribution
          </h3>
        </div>
        <p className="text-xs text-slate-500">
          Proportion of uploads across video duration categories
        </p>
      </div>

      {/* Donut Visual Centerpiece */}
      <div className="my-3 flex items-center justify-center">
        <div className="relative flex items-center justify-center">
          <svg
            ref={svgRef}
            width={size}
            height={size}
            className="transform -rotate-90 select-none overflow-visible"
          >
            {data.map((item, i) => {
              const pct = item.count / total;
              const strokeDasharray = `${pct * circumference} ${circumference}`;
              const targetOffset = -accumulatedPercent * circumference;
              const midAngle = (accumulatedPercent + pct / 2) * 360;
              accumulatedPercent += pct;

              const isHovered = hoveredIndex === i;
              const offsetPt = polarToCartesian(0, 0, isHovered ? 4 : 0, midAngle);

              return (
                <circle
                  key={item.label}
                  cx={size / 2}
                  cy={size / 2}
                  r={radius}
                  fill="transparent"
                  stroke={item.color}
                  strokeWidth={isHovered ? strokeWidth + 4 : strokeWidth}
                  strokeDasharray={strokeDasharray}
                  data-target-offset={targetOffset}
                  strokeDashoffset={targetOffset}
                  transform={`translate(${offsetPt.x}, ${offsetPt.y})`}
                  className="donut-segment transition-all duration-300 cursor-pointer"
                  style={{
                    filter: isHovered ? 'drop-shadow(0 2px 6px rgba(220, 20, 60, 0.35))' : 'none',
                  }}
                  onMouseEnter={() => setHoveredIndex(i)}
                  onMouseLeave={() => setHoveredIndex(null)}
                />
              );
            })}
          </svg>

          {/* Center text with animated counter */}
          <div className="absolute flex flex-col items-center justify-center text-center pointer-events-none">
            <span className="text-2xl font-black text-slate-900 transition-all duration-200">
              {hoveredIndex !== null ? data[hoveredIndex].count : total}
            </span>
            <span className="text-[10px] font-bold uppercase tracking-wider text-[#dc143c]">
              {hoveredIndex !== null ? data[hoveredIndex].category : 'Total Videos'}
            </span>
          </div>
        </div>
      </div>

      {/* Structured Category List */}
      <div ref={legendRef} className="space-y-2">
        {data.map((item, i) => {
          const pct = total > 0 ? (item.count / total) * 100 : 0;
          const isHovered = hoveredIndex === i;

          return (
            <div
              key={item.label}
              className={`legend-row p-2 rounded-xl border transition-all duration-200 cursor-pointer ${
                isHovered
                  ? 'bg-rose-50 border-rose-300 shadow-sm'
                  : 'bg-slate-50/70 border-slate-100 hover:border-rose-200'
              }`}
              onMouseEnter={() => setHoveredIndex(i)}
              onMouseLeave={() => setHoveredIndex(null)}
            >
              <div className="flex items-center justify-between text-xs">
                <div className="flex items-center gap-2">
                  <span className={`w-2.5 h-2.5 rounded-full ${item.bg}`} />
                  <span className="font-semibold text-slate-800">{item.label}</span>
                </div>
                <div className="flex items-center gap-2 font-mono">
                  <span className="font-bold text-slate-900">{item.count}</span>
                  <span className={`text-[11px] font-bold ${item.text}`}>
                    ({pct.toFixed(1)}%)
                  </span>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Bottom Summary Takeaway */}
      <div className="mt-3 pt-2.5 border-t border-rose-100/70 text-[11px] text-slate-500 flex items-center justify-between">
        <span>Dominant Content:</span>
        <strong className="text-slate-900 font-bold">
          {dominant.category} ({((dominant.count / total) * 100).toFixed(0)}%)
        </strong>
      </div>
    </div>
  );
};
