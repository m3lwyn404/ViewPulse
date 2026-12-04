import React, { useState, useMemo } from 'react';
import { YouTubeVideo } from '../types/youtube';
import { formatCompactNumber, formatNumber, exportVideosToCsv } from '../utils/analyzer';
import { Search, Download, ArrowUpDown, ExternalLink } from 'lucide-react';

interface Props {
  videos: YouTubeVideo[];
  channelTitle: string;
}

type SortField = 'viewCount' | 'likeCount' | 'commentCount' | 'engagement_ratio' | 'duration_seconds' | 'publishedAt';
type SortOrder = 'asc' | 'desc';

export const VideoTable: React.FC<Props> = ({ videos, channelTitle }) => {
  const [search, setSearch] = useState('');
  const [formatFilter, setFormatFilter] = useState<'All' | 'Shorts' | 'Standard' | 'Long-form'>('All');
  const [sortField, setSortField] = useState<SortField>('viewCount');
  const [sortOrder, setSortOrder] = useState<SortOrder>('desc');
  const [page, setPage] = useState(1);
  const pageSize = 10;

  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc');
    } else {
      setSortField(field);
      setSortOrder('desc');
    }
  };

  const filteredVideos = useMemo(() => {
    return videos.filter((v) => {
      const matchesSearch = v.title.toLowerCase().includes(search.toLowerCase());
      const matchesFormat = formatFilter === 'All' || v.formatCategory === formatFilter;
      return matchesSearch && matchesFormat;
    });
  }, [videos, search, formatFilter]);

  const sortedVideos = useMemo(() => {
    return [...filteredVideos].sort((a, b) => {
      let aVal: number | string = a[sortField];
      let bVal: number | string = b[sortField];

      if (sortField === 'publishedAt') {
        aVal = new Date(a.publishedAt).getTime();
        bVal = new Date(b.publishedAt).getTime();
      }

      if (sortOrder === 'asc') {
        return aVal > bVal ? 1 : -1;
      } else {
        return aVal < bVal ? 1 : -1;
      }
    });
  }, [filteredVideos, sortField, sortOrder]);

  const totalPages = Math.ceil(sortedVideos.length / pageSize) || 1;
  const paginatedVideos = sortedVideos.slice((page - 1) * pageSize, page * pageSize);

  return (
    <div className="bg-white rounded-2xl border border-rose-100 p-6 shadow-sm hover:shadow-md transition-shadow font-sans">
      <div className="flex flex-wrap items-center justify-between gap-4 mb-5">
        <div>
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-[#dc143c]" />
            <h3 className="text-base font-bold text-slate-900 tracking-tight">
              Analyzed Video Records
            </h3>
            <span className="text-[11px] px-2.5 py-0.5 rounded-full bg-rose-50 text-[#dc143c] font-bold border border-rose-200">
              {filteredVideos.length} of {videos.length} videos
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Exact view counts, duration timestamps, and calculated engagement metrics
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {/* Search box */}
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Filter by title..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              className="pl-8 pr-3 py-1.5 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:border-[#dc143c] focus:bg-white w-44 sm:w-56"
            />
          </div>

          {/* Format filter */}
          <div className="flex items-center bg-slate-100 p-0.5 rounded-xl text-xs">
            {(['All', 'Shorts', 'Standard', 'Long-form'] as const).map((fmt) => (
              <button
                key={fmt}
                onClick={() => {
                  setFormatFilter(fmt);
                  setPage(1);
                }}
                className={`px-3 py-1 rounded-lg transition-all font-semibold ${
                  formatFilter === fmt
                    ? 'bg-[#dc143c] text-white shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {fmt}
              </button>
            ))}
          </div>

          {/* Export CSV Button */}
          <button
            onClick={() => exportVideosToCsv(filteredVideos, channelTitle)}
            className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-white hover:bg-rose-50 text-xs font-bold text-[#dc143c] border border-rose-200 transition-colors shadow-sm"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export CSV</span>
          </button>
        </div>
      </div>

      {/* Table */}
      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead>
            <tr className="border-b border-rose-100 text-slate-500 font-bold uppercase tracking-wider text-[11px]">
              <th className="pb-3 pl-2">Title</th>
              <th
                className="pb-3 cursor-pointer hover:text-slate-900"
                onClick={() => handleSort('duration_seconds')}
              >
                <div className="flex items-center gap-1">
                  Duration <ArrowUpDown className="w-3 h-3 text-slate-400" />
                </div>
              </th>
              <th
                className="pb-3 cursor-pointer hover:text-slate-900 text-right"
                onClick={() => handleSort('viewCount')}
              >
                <div className="flex items-center justify-end gap-1">
                  Views <ArrowUpDown className="w-3 h-3 text-slate-400" />
                </div>
              </th>
              <th
                className="pb-3 cursor-pointer hover:text-slate-900 text-right"
                onClick={() => handleSort('likeCount')}
              >
                <div className="flex items-center justify-end gap-1">
                  Likes <ArrowUpDown className="w-3 h-3 text-slate-400" />
                </div>
              </th>
              <th
                className="pb-3 cursor-pointer hover:text-slate-900 text-right"
                onClick={() => handleSort('commentCount')}
              >
                <div className="flex items-center justify-end gap-1">
                  Comments <ArrowUpDown className="w-3 h-3 text-slate-400" />
                </div>
              </th>
              <th
                className="pb-3 cursor-pointer hover:text-slate-900 text-right"
                onClick={() => handleSort('engagement_ratio')}
              >
                <div className="flex items-center justify-end gap-1">
                  Engagement <ArrowUpDown className="w-3 h-3 text-slate-400" />
                </div>
              </th>
              <th
                className="pb-3 cursor-pointer hover:text-slate-900 text-right pr-2"
                onClick={() => handleSort('publishedAt')}
              >
                <div className="flex items-center justify-end gap-1">
                  Published <ArrowUpDown className="w-3 h-3 text-slate-400" />
                </div>
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-rose-50">
            {paginatedVideos.length === 0 ? (
              <tr>
                <td colSpan={7} className="py-8 text-center text-slate-400">
                  No videos match your criteria
                </td>
              </tr>
            ) : (
              paginatedVideos.map((video) => (
                <tr key={video.videoId} className="hover:bg-rose-50/40 transition-colors group">
                  <td className="py-3 pl-2 pr-4">
                    <div className="flex items-center gap-2.5">
                      <div className="font-semibold text-slate-900 group-hover:text-[#dc143c] transition-colors line-clamp-1 max-w-xs sm:max-w-md">
                        {video.title}
                      </div>
                      <a
                        href={`https://www.youtube.com/watch?v=${video.videoId}`}
                        target="_blank"
                        rel="noreferrer"
                        className="text-slate-400 hover:text-[#dc143c] opacity-0 group-hover:opacity-100 transition-opacity"
                        title="View on YouTube"
                      >
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    </div>
                  </td>
                  <td className="py-3 whitespace-nowrap">
                    <span
                      className={`text-[10px] px-2 py-0.5 rounded-full font-bold ${
                        video.formatCategory === 'Shorts'
                          ? 'bg-rose-100 text-[#dc143c]'
                          : video.formatCategory === 'Standard'
                          ? 'bg-rose-50 text-[#e11d48] border border-rose-200'
                          : 'bg-slate-100 text-slate-700'
                      }`}
                    >
                      {video.duration_parsed}
                    </span>
                  </td>
                  <td className="py-3 text-right font-mono font-bold text-slate-900">
                    {formatNumber(video.viewCount)}
                  </td>
                  <td className="py-3 text-right font-mono font-medium text-slate-700">
                    {formatNumber(video.likeCount)}
                  </td>
                  <td className="py-3 text-right font-mono font-medium text-slate-700">
                    {formatNumber(video.commentCount)}
                  </td>
                  <td className="py-3 text-right font-mono font-black text-[#dc143c]">
                    {(video.engagement_ratio * 100).toFixed(2)}%
                  </td>
                  <td className="py-3 text-right text-slate-500 pr-2 whitespace-nowrap">
                    {video.publishedAt.split('T')[0]}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between pt-4 mt-2 border-t border-rose-100 text-xs text-slate-500">
          <div>
            Showing {(page - 1) * pageSize + 1} to{' '}
            {Math.min(page * pageSize, sortedVideos.length)} of {sortedVideos.length} entries
          </div>
          <div className="flex items-center gap-1.5">
            <button
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={page === 1}
              className="px-3 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 disabled:opacity-40 disabled:pointer-events-none font-bold text-slate-700"
            >
              Prev
            </button>
            <span className="px-2 font-mono font-bold text-slate-900">
              {page} / {totalPages}
            </span>
            <button
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              disabled={page === totalPages}
              className="px-3 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 disabled:opacity-40 disabled:pointer-events-none font-bold text-slate-700"
            >
              Next
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
