import React, { useState, useEffect, useRef } from 'react';
import { YouTubeVideo } from '../../types/youtube';
import { formatCompactNumber, formatNumber } from '../../utils/analyzer';
import { animate, stagger } from '../../utils/animation';

interface Props {
  videos: YouTubeVideo[];
}

export const HistogramChart: React.FC<Props> = ({ videos }) => {
  const [hoveredBin, setHoveredBin] = useState<number | null>(null);
  const svgRef = useRef<SVGSVGElement>(null);

  const validVideos = videos.filter((v) => v.viewCount > 0);
  if (validVideos.length === 0) {
    return (
      <div className="h-full flex items-center justify-center bg-white rounded-2xl border border-rose-100 p-6 text-slate-400 font-sans shadow-sm">
        No video data available to render distribution histogram
      </div>
    );
  }

  const logValues = validVideos.map((v) => Math.log10(v.viewCount));
  const minLog = Math.floor(Math.min(...logValues));
  const maxLog = Math.ceil(Math.max(...logValues));
  const numBins = Math.max(5, Math.min(8, maxLog - minLog + 3));

  const binStep = (maxLog - minLog) / numBins;
  const bins: { minVal: number; maxVal: number; count: number; videos: YouTubeVideo[] }[] = [];

  for (let i = 0; i < numBins; i++) {
    const minVal = minLog + i * binStep;
    const maxVal = minLog + (i + 1) * binStep;
    bins.push({ minVal, maxVal, count: 0, videos: [] });
  }

  validVideos.forEach((v) => {
    const val = Math.log10(v.viewCount);
    let binIdx = Math.floor((val - minLog) / binStep);
    if (binIdx >= numBins) binIdx = numBins - 1;
    if (binIdx < 0) binIdx = 0;
    bins[binIdx].count += 1;
    bins[binIdx].videos.push(v);
  });

  const maxCount = Math.max(...bins.map((b) => b.count), 1);
  const peakBin = bins.reduce((prev, curr) => (curr.count > prev.count ? curr : prev), bins[0]);

  // Median view count
  const sortedViews = [...validVideos.map((v) => v.viewCount)].sort((a, b) => a - b);
  const medianViews = sortedViews[Math.floor(sortedViews.length / 2)] || 0;

  const width = 640;
  const height = 280;
  const padding = { top: 35, right: 25, bottom: 45, left: 55 };
  const plotWidth = width - padding.left - padding.right;
  const plotHeight = height - padding.top - padding.bottom;
  const binWidth = plotWidth / numBins;

  useEffect(() => {
    if (svgRef.current) {
      const bars = svgRef.current.querySelectorAll('.hist-bar');
      const labels = svgRef.current.querySelectorAll('.hist-count');
      if (bars.length > 0) {
        animate(bars, {
          scaleY: [0, 1],
          transformOrigin: 'bottom',
          ease: 'outCubic',
          duration: 900,
          delay: stagger(45),
        });
      }
      if (labels.length > 0) {
        animate(labels, {
          opacity: [0, 1],
          translateY: [8, 0],
          ease: 'outQuad',
          duration: 600,
          delay: stagger(45, { start: 200 }),
        });
      }
    }
  }, [videos]);

  const activeBin = hoveredBin !== null ? bins[hoveredBin] : peakBin;
  const activeIsHovered = hoveredBin !== null;

  return (
    <div className="bg-white rounded-2xl border border-rose-100 p-6 shadow-sm hover:shadow-md transition-shadow font-sans h-full flex flex-col justify-between">
      {/* Header */}
      <div>
        <div className="flex items-center gap-2 mb-1">
          <span className="w-2.5 h-2.5 rounded-full bg-[#dc143c]" />
          <h3 className="text-base font-bold text-slate-900 tracking-tight">
            View Count Distribution (Log10 Scale)
          </h3>
        </div>
        <p className="text-xs text-slate-500">
          Frequency distribution binned across logarithmic view tiers
        </p>
      </div>

      {/* SVG Histogram */}
      <div className="w-full overflow-x-auto my-auto py-1">
        <svg ref={svgRef} viewBox={`0 0 ${width} ${height}`} className="w-full h-auto max-h-[290px] select-none">
          {/* Grid lines */}
          {[0, 0.5, 1].map((pct, i) => {
            const val = Math.round(maxCount * pct);
            const y = padding.top + plotHeight - (val / maxCount) * plotHeight;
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
                  {val}
                </text>
              </g>
            );
          })}

          {/* Histogram Bars */}
          {bins.map((bin, i) => {
            const barH = (bin.count / maxCount) * plotHeight;
            const x = padding.left + i * binWidth + 4;
            const y = padding.top + plotHeight - barH;
            const isHovered = hoveredBin === i;
            const isPeak = bin === peakBin && hoveredBin === null;
            const actualWidth = Math.max(4, binWidth - 8);
            const minViewActual = Math.pow(10, bin.minVal);

            return (
              <g
                key={`bin-${i}`}
                className="cursor-pointer"
                onMouseEnter={() => setHoveredBin(i)}
                onMouseLeave={() => setHoveredBin(null)}
              >
                <rect
                  className="hist-bar transition-all duration-150"
                  x={x}
                  y={y}
                  width={actualWidth}
                  height={barH}
                  rx={4}
                  fill={isHovered ? '#990024' : isPeak ? '#dc143c' : '#f43f5e'}
                  stroke="#ffffff"
                  strokeWidth={1}
                  opacity={isHovered ? 1 : isPeak ? 0.95 : 0.8}
                />

                {bin.count > 0 && (
                  <text
                    className="hist-count"
                    x={x + actualWidth / 2}
                    y={y - 6}
                    textAnchor="middle"
                    fontSize={11}
                    fontWeight="700"
                    fill="#dc143c"
                  >
                    {bin.count}
                  </text>
                )}

                <text
                  x={x + actualWidth / 2}
                  y={padding.top + plotHeight + 16}
                  textAnchor="middle"
                  fontSize={10}
                  fill="#64748b"
                  fontWeight="500"
                >
                  {formatCompactNumber(minViewActual)}
                </text>
              </g>
            );
          })}

          <text
            x={padding.left + plotWidth / 2}
            y={height - 6}
            textAnchor="middle"
            fontSize={11}
            fill="#334155"
            fontWeight="700"
          >
            Video Views Range (Logarithmic)
          </text>
          <text
            transform={`rotate(-90 ${16} ${padding.top + plotHeight / 2})`}
            x={16}
            y={padding.top + plotHeight / 2}
            textAnchor="middle"
            fontSize={11}
            fill="#334155"
            fontWeight="700"
          >
            Videos Count
          </text>
        </svg>
      </div>

      {/* Permanent Tier Details Banner (eliminates empty bottom gap) */}
      <div className="mt-2 p-3 rounded-xl bg-rose-50/70 border border-rose-200 text-xs flex flex-wrap items-center justify-between gap-3 text-slate-700">
        <div>
          <span className="text-slate-500 font-medium">{activeIsHovered ? 'Selected Tier:' : 'Peak Concentration:'} </span>
          <strong className="text-slate-900 font-bold font-mono">
            {formatCompactNumber(Math.pow(10, activeBin.minVal))} – {formatCompactNumber(Math.pow(10, activeBin.maxVal))} views
          </strong>
        </div>
        <div className="flex items-center gap-3">
          <span className="font-bold text-[#dc143c]">
            {activeBin.count} videos ({((activeBin.count / validVideos.length) * 100).toFixed(1)}%)
          </span>
          <span className="text-slate-300">|</span>
          <span className="text-slate-600 font-medium">
            Median: <strong className="text-slate-900 font-mono">{formatCompactNumber(medianViews)}</strong>
          </span>
        </div>
      </div>
    </div>
  );
};
