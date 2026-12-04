import { YouTubeVideo, ChannelInfo, SummaryStatistics } from '../types/youtube';

/**
 * Parse YouTube ISO 8601 duration (PT#H#M#S) to human readable format (matches prototype.py)
 */
export function parseYouTubeDuration(duration: string): string {
  if (!duration || typeof duration !== 'string') return '0s';

  let dur = duration.trim();
  if (dur.startsWith('PT')) {
    dur = dur.slice(2);
  }

  let hours = 0;
  let minutes = 0;
  let seconds = 0;

  const hourMatch = dur.match(/(\d+)H/);
  if (hourMatch) {
    hours = parseInt(hourMatch[1], 10);
    dur = dur.slice(hourMatch[0].length);
  }

  const minMatch = dur.match(/(\d+)M/);
  if (minMatch) {
    minutes = parseInt(minMatch[1], 10);
    dur = dur.slice(minMatch[0].length);
  }

  const secMatch = dur.match(/(\d+)S/);
  if (secMatch) {
    seconds = parseInt(secMatch[1], 10);
  }

  const parts: string[] = [];
  if (hours > 0) parts.push(`${hours}h`);
  if (minutes > 0 || hours > 0) parts.push(`${minutes}m`);
  if (seconds > 0 || (hours === 0 && minutes === 0)) parts.push(`${seconds}s`);

  return parts.length > 0 ? parts.join(' ') : '0s';
}

/**
 * Convert human readable duration (e.g. '12m 30s', '1h 5m') into total seconds
 */
export function durationToSeconds(durStr: string): number {
  if (!durStr) return 0;
  let total = 0;
  const parts = durStr.trim().split(/\s+/);
  for (const part of parts) {
    if (part.endsWith('h')) {
      total += parseInt(part.slice(0, -1), 10) * 3600;
    } else if (part.endsWith('m')) {
      total += parseInt(part.slice(0, -1), 10) * 60;
    } else if (part.endsWith('s')) {
      total += parseInt(part.slice(0, -1), 10);
    }
  }
  return isNaN(total) ? 0 : total;
}

/**
 * Determine duration category (matching prototype.py)
 * Shorts <= 60s, Standard 60s to 600s, Long-form > 600s
 */
export function getDurationCategory(seconds: number): 'Shorts' | 'Standard' | 'Long-form' {
  if (seconds <= 60) return 'Shorts';
  if (seconds <= 600) return 'Standard';
  return 'Long-form';
}

/**
 * Compute summary statistics across all channel videos
 */
export function summarizeStatistics(videos: YouTubeVideo[], channelInfo?: ChannelInfo): SummaryStatistics {
  if (!videos || videos.length === 0) {
    return {
      totalVideos: channelInfo?.videoCount || 0,
      totalViews: channelInfo?.viewCount || 0,
      totalLikes: 0,
      totalComments: 0,
      avgEngagementRatio: 0,
      avgViews: 0,
      avgLikes: 0,
      avgComments: 0,
      peakPublishHour: 0,
      peakHourViews: 0,
      durationBreakdown: { shorts: 0, standard: 0, longForm: 0 },
      engagementComposition: { likesPct: 0, commentsPct: 0, totalEngagement: 0 },
    };
  }

  let totalViews = 0;
  let totalLikes = 0;
  let totalComments = 0;
  let totalEngagementRatio = 0;

  const hourlyViewsMap: Record<number, number> = {};
  for (let i = 0; i < 24; i++) hourlyViewsMap[i] = 0;

  let shorts = 0;
  let standard = 0;
  let longForm = 0;

  for (const v of videos) {
    totalViews += v.viewCount;
    totalLikes += v.likeCount;
    totalComments += v.commentCount;
    totalEngagementRatio += v.engagement_ratio;

    hourlyViewsMap[v.publish_hour] = (hourlyViewsMap[v.publish_hour] || 0) + v.viewCount;

    if (v.formatCategory === 'Shorts') shorts++;
    else if (v.formatCategory === 'Standard') standard++;
    else longForm++;
  }

  // Find peak hour
  let peakHour = 0;
  let peakViews = -1;
  for (let h = 0; h < 24; h++) {
    if (hourlyViewsMap[h] > peakViews) {
      peakViews = hourlyViewsMap[h];
      peakHour = h;
    }
  }

  const totalEngagement = totalLikes + totalComments;
  const likesPct = totalEngagement > 0 ? (totalLikes / totalEngagement) * 100 : 0;
  const commentsPct = totalEngagement > 0 ? (totalComments / totalEngagement) * 100 : 0;

  return {
    totalVideos: videos.length,
    totalViews,
    totalLikes,
    totalComments,
    avgEngagementRatio: totalViews > 0 ? Number((totalEngagementRatio / videos.length).toFixed(4)) : 0,
    avgViews: Math.round(totalViews / videos.length),
    avgLikes: Math.round(totalLikes / videos.length),
    avgComments: Math.round(totalComments / videos.length),
    peakPublishHour: peakHour,
    peakHourViews: peakViews > 0 ? peakViews : 0,
    durationBreakdown: {
      shorts,
      standard,
      longForm,
    },
    engagementComposition: {
      likesPct: Number(likesPct.toFixed(1)),
      commentsPct: Number(commentsPct.toFixed(1)),
      totalEngagement,
    },
  };
}

/**
 * Format numbers with compact notation (e.g. 1.2M, 45.3K)
 */
export function formatCompactNumber(num: number): string {
  if (num === null || num === undefined || isNaN(num)) return '0';
  if (num >= 1_000_000_000) return (num / 1_000_000_000).toFixed(1) + 'B';
  if (num >= 1_000_000) return (num / 1_000_000).toFixed(1) + 'M';
  if (num >= 1_000) return (num / 1_000).toFixed(1) + 'K';
  return num.toLocaleString();
}

/**
 * Format number with commas
 */
export function formatNumber(num: number): string {
  if (num === null || num === undefined || isNaN(num)) return '0';
  return num.toLocaleString();
}

/**
 * Export videos dataset to CSV matching prototype.py output
 */
export function exportVideosToCsv(videos: YouTubeVideo[], channelTitle: string): void {
  const headers = [
    'videoId',
    'title',
    'publishedAt',
    'viewCount',
    'likeCount',
    'commentCount',
    'duration',
    'duration_parsed',
    'duration_seconds',
    'engagement_ratio',
    'publish_hour',
    'formatCategory',
    'definition',
  ];

  const rows = videos.map((v) => [
    v.videoId,
    `"${(v.title || '').replace(/"/g, '""')}"`,
    v.publishedAt,
    v.viewCount,
    v.likeCount,
    v.commentCount,
    v.duration,
    `"${v.duration_parsed}"`,
    v.duration_seconds,
    v.engagement_ratio.toFixed(4),
    v.publish_hour,
    v.formatCategory,
    v.definition,
  ]);

  const csvContent = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.setAttribute('href', url);
  link.setAttribute('download', `${channelTitle.replace(/[^a-z0-9_-]/gi, '_')}_youtube_stats.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
