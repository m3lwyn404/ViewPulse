export interface YouTubeVideo {
  videoId: string;
  title: string;
  publishedAt: string;
  viewCount: number;
  likeCount: number;
  commentCount: number;
  duration: string;          // ISO 8601 (e.g., PT12M34S)
  duration_parsed: string;   // Human readable (e.g., 12m 34s)
  duration_seconds: number;  // Total seconds
  definition: 'hd' | 'sd';
  caption: boolean;
  madeForKids: boolean;
  engagement_ratio: number;  // (likes + comments) / views
  publish_hour: number;      // 0-23
  formatCategory: 'Shorts' | 'Standard' | 'Long-form';
  thumbnailUrl?: string;
}

export interface ChannelInfo {
  id: string;
  title: string;
  customUrl: string;
  subscriberCount: number;
  viewCount: number;
  videoCount: number;
  description: string;
  avatarUrl: string;
  bannerUrl?: string;
  joinedDate?: string;
  country?: string;
}

export interface ChannelAnalysisData {
  channelInfo: ChannelInfo;
  videos: YouTubeVideo[];
  source: 'sample' | 'live' | 'imported';
  fetchedAt: string;
  pagesFetched: number;
  quotaUsed: number;
  quotaSource?: 'gateway' | 'api';
  totalVideosFound: number;
}

export interface SummaryStatistics {
  totalVideos: number;
  totalViews: number;
  totalLikes: number;
  totalComments: number;
  avgEngagementRatio: number;
  avgViews: number;
  avgLikes: number;
  avgComments: number;
  peakPublishHour: number;
  peakHourViews: number;
  durationBreakdown: {
    shorts: number;
    standard: number;
    longForm: number;
  };
  engagementComposition: {
    likesPct: number;
    commentsPct: number;
    totalEngagement: number;
  };
}
