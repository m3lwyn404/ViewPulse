/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useMemo, useEffect, useRef } from 'react';
import { ChannelAnalysisData } from './types/youtube';
import { summarizeStatistics } from './utils/analyzer';

import { Header } from './components/Header';
import { ChannelInputHero } from './components/ChannelInputHero';
import { ChannelProfileCard } from './components/ChannelProfileCard';
import { StatsOverview } from './components/StatsOverview';
import { ScatterPlot } from './components/Charts/ScatterPlot';
import { HourlyViewsChart } from './components/Charts/HourlyViewsChart';
import { TopVideosBarChart } from './components/Charts/TopVideosBarChart';
import { HistogramChart } from './components/Charts/HistogramChart';
import { EngagementBarChart } from './components/Charts/EngagementBarChart';
import { EngagementComposition } from './components/Charts/EngagementComposition';
import { DurationDonutChart } from './components/Charts/DurationDonutChart';
import { VideoTable } from './components/VideoTable';
import { Youtube } from 'lucide-react';
import gsap from 'gsap';

export default function App() {
  const [channelData, setChannelData] = useState<ChannelAnalysisData | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [sessionQueries, setSessionQueries] = useState<number>(0);
  const dashboardRef = useRef<HTMLDivElement>(null);

  // Analyze channel action: triggers on every user link input
  const handleAnalyzeChannel = async (url: string, apiKey?: string) => {
    setIsLoading(true);
    setErrorMessage(null);
    setChannelData(null); // Instantly reset prior channel data so fresh results take over cleanly

    try {
      const response = await fetch('/api/analyze-channel', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ url, apiKey }),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Failed to retrieve channel data');
      }

      const data: ChannelAnalysisData = await response.json();
      setChannelData(data);
      setSessionQueries((prev) => prev + 1);
    } catch (err: any) {
      console.error('Fetch error:', err);
      setErrorMessage(
        err.message || 'Could not resolve channel. Check the link/handle and try again.'
      );
    } finally {
      setIsLoading(false);
    }
  };

  // Animate dashboard entrance when channelData updates using GSAP
  useEffect(() => {
    if (channelData && dashboardRef.current) {
      gsap.fromTo(
        dashboardRef.current.children,
        { opacity: 0, y: 25 },
        {
          opacity: 1,
          y: 0,
          duration: 0.6,
          stagger: 0.1,
          ease: 'power3.out',
        }
      );
    }
  }, [channelData]);

  // Derived statistics
  const stats = useMemo(() => {
    if (!channelData) return null;
    return summarizeStatistics(channelData.videos, channelData.channelInfo);
  }, [channelData]);

  return (
    <div className="min-h-screen bg-[#fafafa] text-slate-800 flex flex-col font-sans selection:bg-rose-100 selection:text-[#dc143c]">
      {/* Header Navigation */}
      <Header />

      {/* Main Content Dashboard */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
        {/* Hero: Single-focused Link Entry (No Presets) */}
        <ChannelInputHero
          onAnalyze={handleAnalyzeChannel}
          isLoading={isLoading}
          errorMessage={errorMessage}
        />

        {/* When a channel has been analyzed: Display profile card & visualizations */}
        {channelData && stats ? (
          <div ref={dashboardRef} className="space-y-8">
            {/* Real Original Channel Profile Card */}
            <ChannelProfileCard channelInfo={channelData.channelInfo} />

            {/* KPI Metric Cards */}
            <StatsOverview
              stats={stats}
              channelInfo={channelData.channelInfo}
              quotaUsed={channelData.quotaUsed}
              quotaSource={channelData.quotaSource}
              sessionQueries={sessionQueries}
            />

            {/* Primary Visualizations: Scatter & 24h Activity */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <ScatterPlot
                videos={channelData.videos}
                channelTitle={channelData.channelInfo.title}
              />
              <HourlyViewsChart
                videos={channelData.videos}
                channelTitle={channelData.channelInfo.title}
              />
            </div>

            {/* Secondary Visualizations: Top Videos & Log10 Histogram */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch">
              <TopVideosBarChart videos={channelData.videos} topN={6} />
              <HistogramChart videos={channelData.videos} />
            </div>

            {/* Tertiary Visualizations: Duration Donut, Engagement Split, and Likes vs Comments */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-stretch">
              <div className="md:col-span-1 h-full">
                <DurationDonutChart stats={stats} />
              </div>
              <div className="md:col-span-1 h-full">
                <EngagementComposition stats={stats} />
              </div>
              <div className="md:col-span-1 h-full">
                <EngagementBarChart videos={channelData.videos} />
              </div>
            </div>

            {/* Full Searchable, Sortable Dataset Table with CSV Download */}
            <VideoTable
              videos={channelData.videos}
              channelTitle={channelData.channelInfo.title}
            />
          </div>
        ) : (
          !isLoading && (
            <div className="py-16 text-center space-y-4 max-w-lg mx-auto">
              <div className="w-16 h-16 rounded-3xl bg-rose-50 border border-rose-200 text-[#dc143c] flex items-center justify-center mx-auto shadow-sm">
                <Youtube className="w-8 h-8" />
              </div>
              <h3 className="text-lg font-bold text-slate-900 tracking-tight">
                No Channel Loaded Yet
              </h3>
              <p className="text-xs text-slate-500 font-normal leading-relaxed">
                Enter any YouTube channel link or handle above (e.g.{' '}
                <span className="font-semibold text-[#dc143c]">https://www.youtube.com/@mkbhd</span> or{' '}
                <span className="font-semibold text-[#dc143c]">@veritasium</span>) to generate comprehensive performance analytics and statistical visualizations.
              </p>
            </div>
          )
        )}
      </main>

      {/* Clean Modern Footer */}
      <footer className="border-t border-rose-100 bg-white py-6 text-center text-xs text-slate-500 font-sans">
        <div className="max-w-7xl mx-auto px-4 flex flex-col sm:flex-row items-center justify-center gap-3 font-medium">
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-[#dc143c]" />
            <span className="font-bold text-slate-800">ViewPulse</span>
            <span>•</span>
            <span>Precision YouTube Channel & Audience Intelligence</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
