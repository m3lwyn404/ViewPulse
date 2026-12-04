#!/usr/bin/env python3
"""
YouTube Channel Analysis Tool
Fetches channel data via YouTube API, analyzes video statistics, and generates visualizations.
"""

import os
import re
import sys
import time
import json
import gzip
import argparse
import concurrent.futures
from typing import Any, Dict, List, Optional
from functools import lru_cache

import numpy as np
import pandas as pd
import matplotlib.pyplot as plt
from googleapiclient.discovery import build

# ---------------------------------------------------------------------------
# Configuration
# ---------------------------------------------------------------------------
OUTPUT_DIR = "output"
CACHE_DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), "output")
CACHE_MAX_DAYS = 7
CACHE_MAX_ENTRIES = 50
MIN_REQUEST_DELAY = 0.1

MAX_QUOTA = 10000
QUOTA_COST_CHANNEL_DETAILS = 1
QUOTA_COST_PLAYLIST_ITEMS = 1
QUOTA_COST_VIDEOS_LIST = 1
DEFAULT_MAX_PAGES = 10

# ---------------------------------------------------------------------------
# Utility Functions
# ---------------------------------------------------------------------------
def load_api_key() -> None:
    """Load YOUTUBE_API_KEY from .env file into environment."""
    env_path = os.path.join(os.path.dirname(os.path.abspath(__file__)), ".env")
    if not os.path.exists(env_path):
        return

    try:
        from dotenv import load_dotenv
        load_dotenv(env_path)
    except ImportError:
        with open(env_path, "r", encoding="utf-8") as f:
            for line in f:
                line = line.strip()
                if line and not line.startswith("#") and "=" in line:
                    key, value = line.split("=", 1)
                    os.environ.setdefault(key.strip(), value.strip().strip('"').strip("'"))


def _load_cache(channel_id: str) -> Optional[Dict]:
    """Load cached channel data if valid, not expired, and within entry limit."""
    cache_path_gz = os.path.join(CACHE_DIR, f"channel_{channel_id}.json.gz")
    cache_path_json = os.path.join(CACHE_DIR, f"channel_{channel_id}.json")

    # Try compressed version first
    if os.path.exists(cache_path_gz):
        try:
            with open(cache_path_gz, "rb") as f:
                data = json.loads(gzip.decompress(f.read()).decode("utf-8"))
        except (gzip.BadGzipFile, OSError, json.JSONDecodeError):
            data = None
    elif os.path.exists(cache_path_json):
        # Fallback to non-compressed version for backward compatibility
        try:
            with open(cache_path_json, "r", encoding="utf-8") as f:
                data = json.load(f)
        except (json.JSONDecodeError, OSError):
            data = None
    else:
        return None

    if data is None:
        return None

    try:
        timestamp = data.get("_timestamp", 0)
        age_hours = (time.time() - timestamp) / 3600
        if age_hours < CACHE_MAX_DAYS:
            return data

        # Expired - remove
        try:
            os.remove(cache_path_gz if os.path.exists(cache_path_gz) else cache_path_json)
        except OSError:
            pass
    except (AttributeError, TypeError):
        pass
    return None


def _save_cache(channel_id: str, data: Dict) -> None:
    """Save channel data to cache with timestamp and compression."""
    os.makedirs(CACHE_DIR, exist_ok=True)
    data = dict(data)
    data["_timestamp"] = time.time()
    cache_path = os.path.join(CACHE_DIR, f"channel_{channel_id}.json.gz")
    
    # Manage cache entry count - remove oldest if at limit
    all_caches = sorted(
        [f for f in os.listdir(CACHE_DIR) if f.startswith("channel_") and f.endswith(".json.gz")],
        key=lambda f: os.path.getmtime(os.path.join(CACHE_DIR, f))
    )
    if len(all_caches) >= CACHE_MAX_ENTRIES:
        try:
            oldest = all_caches.pop(0)
            os.remove(os.path.join(CACHE_DIR, oldest))
        except OSError:
            pass
    
    try:
        with open(cache_path, "wb") as f:
            f.write(gzip.compress(json.dumps(data, ensure_ascii=False, indent=2).encode("utf-8")))
    except OSError:
        pass


_rate_bucket_tokens = 10
_rate_bucket_refill_seconds = 1
_rate_bucket_last_refill = time.time()
_rate_bucket_lock = __import__("threading").Lock()


def _refill_rate_bucket() -> None:
    global _rate_bucket_tokens, _rate_bucket_last_refill
    now = time.time()
    elapsed = now - _rate_bucket_last_refill
    if elapsed >= 1.0:
        with _rate_bucket_lock:
            _rate_bucket_tokens = 10
            _rate_bucket_last_refill = now
    elif elapsed > 0:
        with _rate_bucket_lock:
            tokens_to_add = int(elapsed * 10)
            _rate_bucket_tokens = min(10, _rate_bucket_tokens + tokens_to_add)
            _rate_bucket_last_refill = now


def _acquire_rate_limit() -> None:
    global _rate_bucket_tokens
    _refill_rate_bucket()
    with _rate_bucket_lock:
        if _rate_bucket_tokens > 0:
            _rate_bucket_tokens -= 1
        else:
            sleep_time = 0.1
            time.sleep(sleep_time)
            _refill_rate_bucket()
            if _rate_bucket_tokens > 0:
                _rate_bucket_tokens -= 1


def _rate_limit() -> None:
    """Enforce minimum delay between API requests."""
    _acquire_rate_limit()


def _strip_emoji(text: str) -> str:
    """Remove emoji characters from text for plot labels."""
    replacements = {
        '\u2764': '', '\u2764\uFE0F': '', '\U0001F90D': '', '\U0001F94A': ''
    }
    for old, new in replacements.items():
        text = text.replace(old, new)

    result = []
    for ch in text:
        code = ord(ch)
        if (
            0x1F600 <= code <= 0x1F64F or  # Emoticons
            0x1F300 <= code <= 0x1F5FF or  # Misc Symbols and Pictographs
            0x1F680 <= code <= 0x1F6FF or  # Transport and Map
            0x1F1E0 <= code <= 0x1F1FF or  # Flags
            0x2500 <= code <= 0x2BEF or    # Box Drawing, Geometric Shapes
            0x2700 <= code <= 0x27BF or    # Dingbats
            0x2600 <= code <= 0x26FF or    # Misc Symbols
            code == 0xFE0F                  # Variation Selector
        ):
            continue
        result.append(ch)
    return ''.join(result)


def _parse_youtube_duration(duration: str) -> str:
    """Parse YouTube ISO 8601 duration (PT#H#M#S) to human readable format."""
    if not duration or not isinstance(duration, str):
        return "0s"

    dur = duration.strip()
    if dur.startswith("PT"):
        dur = dur[2:]

    hours = minutes = seconds = 0

    hour_match = re.match(r"(\d+)H", dur)
    if hour_match:
        hours = int(hour_match.group(1))
        dur = dur[hour_match.end():]

    min_match = re.match(r"(\d+)M", dur)
    if min_match:
        minutes = int(min_match.group(1))
        dur = dur[min_match.end():]

    sec_match = re.match(r"(\d+)S", dur)
    if sec_match:
        seconds = int(sec_match.group(1))

    parts = []
    if hours > 0:
        parts.append(f"{hours}h")
    if minutes > 0 or hours > 0:
        parts.append(f"{minutes}m")
    if seconds > 0 or (hours == 0 and minutes == 0):
        parts.append(f"{seconds}s")

    return " ".join(parts) if parts else "0s"


@lru_cache(maxsize=128)
def _duration_to_seconds_cached(dur_str: str) -> int:
    """Convert human readable duration to seconds with caching."""
    try:
        total = 0
        for part in dur_str.split():
            if part.endswith("h"):
                total += int(part[:-1]) * 3600
            elif part.endswith("m"):
                total += int(part[:-1]) * 60
            elif part.endswith("s"):
                total += int(part[:-1])
        return total
    except (ValueError, IndexError):
        return 0


def _duration_to_seconds(dur_str: str) -> int:
    """Convert human readable duration (e.g., '1h 30m 45s') to seconds."""
    return _duration_to_seconds_cached(dur_str)


# ---------------------------------------------------------------------------
# YouTube API Functions
# ---------------------------------------------------------------------------
def get_youtube_client() -> Any:
    """Create and return YouTube API client."""
    api_key = os.getenv("YOUTUBE_API_KEY")
    if not api_key:
        raise ValueError(
            "YouTube API key not found. Set YOUTUBE_API_KEY environment variable "
            "or create a .env file with YOUTUBE_API_KEY."
        )
    return build("youtube", "v3", developerKey=api_key, cache_discovery=False)


def normalize_channel_id(channel_input: str, youtube: Optional[Any] = None) -> str:
    """Extract channel ID from URL, handle, or return bare ID."""
    channel_input = channel_input.strip()

    # Already a valid channel ID
    if re.match(r"^UC[a-zA-Z0-9_-]{22}$", channel_input):
        return channel_input

    # Extract handle from URL patterns: @handle, /c/name, /channel/ID
    match = re.search(r"(?:@|/c/|/channel/)([^/?&]+)", channel_input)
    if not match:
        raise ValueError(
            f"Could not extract channel ID from: {channel_input}. "
            "Provide a full URL (with /c/ or /channel/UC...) or a bare channel ID."
        )

    handle = match.group(1)

    # Handle might include leading @; strip it for processing
    if handle.startswith("@"):
        handle = handle[1:]

    # Check if the extracted part is already a valid channel ID
    if re.match(r"^UC[a-zA-Z0-9_-]{22}$", handle):
        return handle

    # Need API to resolve handle / custom name to channel ID
    if youtube is None:
        youtube = get_youtube_client()

    # Try handle lookup first (with and without @ prefix)
    for handle_param in ([f"@{handle}", handle] if not handle.startswith("@") else [f"@{handle}"]):
        try:
            resp = youtube.channels().list(part="id", forHandle=handle_param).execute()
            items = resp.get("items", [])
            if items:
                return items[0]["id"]
        except Exception:
            continue

    # Fallback: try username (handle without @)
    try:
        resp = youtube.channels().list(part="id", forUsername=handle).execute()
        items = resp.get("items", [])
        if items:
            return items[0]["id"]
    except Exception:
        pass

    raise ValueError(
        f"Could not resolve channel ID for: {channel_input}. "
        "Ensure the handle/URL is correct and the channel exists."
    )


def _fetch_video_batch(youtube: Any, batch_ids: List[str], total_quota_used: int) -> tuple:
    """Fetch a single batch of video details. Returns (videos, quota_used) tuple."""
    vid_str = ",".join(batch_ids)
    vid_resp = youtube.videos().list(
        part="statistics,snippet,contentDetails,status",
        id=vid_str,
    ).execute()
    batch_quota = QUOTA_COST_VIDEOS_LIST
    total_quota_used += batch_quota

    videos = []
    for item in vid_resp.get("items", []):
        snippet = item.get("snippet", {})
        stats = item.get("statistics", {})
        content = item.get("contentDetails", {})
        status = item.get("status", {})

        duration_raw = content.get("duration", "PT0S")
        duration_parsed = _parse_youtube_duration(duration_raw)

        video_data = {
            "videoId": item["id"],
            "title": snippet.get("title", ""),
            "publishedAt": snippet.get("publishedAt", ""),
            "viewCount": int(stats.get("viewCount", 0)),
            "likeCount": int(stats.get("likeCount", 0)),
            "commentCount": int(stats.get("commentCount", 0)),
            "duration": duration_raw,
            "duration_parsed": duration_parsed,
            "definition": snippet.get("definition", ""),
            "caption": snippet.get("caption", ""),
            "licensedContent": status.get("licensedContent", False),
            "madeForKids": status.get("madeForKids", False),
        }
        videos.append(video_data)

    return videos, total_quota_used


def fetch_youtube_data(
    channel_id: str,
    youtube: Optional[Any] = None,
    use_cache: bool = True,
    max_pages: int = DEFAULT_MAX_PAGES
) -> Dict:
    """Fetch all videos for a channel with caching and quota management."""
    if youtube is None:
        youtube = get_youtube_client()

    total_quota_used = 0

    # Check cache first
    if use_cache:
        cached = _load_cache(channel_id)
        if cached:
            _rate_limit()
            return {
                "cached": True,
                "channel_info": cached.get("channel_info", {}),
                "videos": cached.get("videos", []),
                "quota_used": 0,
                "pages_fetched": cached.get("pages_fetched", 0),
                "total_videos_found": cached.get("total_videos_found", 0),
            }

    # Normalize channel ID
    channel_id = normalize_channel_id(channel_id, youtube=youtube)

    # Get channel statistics and uploads playlist ID
    channel_info = {"title": channel_id, "subscriber_count": 0, "view_count": 0, "video_count": 0, "description": "", "custom_url": "", "thumbnails": {}}
    uploads_playlist_id = None

    try:
        resp = youtube.channels().list(part="contentDetails,statistics,snippet", id=channel_id).execute()
        total_quota_used += QUOTA_COST_CHANNEL_DETAILS
        items = resp.get("items", [])
        if items:
            item = items[0]
            uploads_playlist_id = item.get("contentDetails", {}).get("relatedPlaylists", {}).get("uploads")

            stats = item.get("statistics", {})
            snippet = item.get("snippet", {})

            channel_info = {
                "title": snippet.get("title", channel_id),
                "subscriber_count": int(stats.get("subscriberCount", 0)),
                "view_count": int(stats.get("viewCount", 0)),
                "video_count": int(stats.get("videoCount", 0)),
                "description": snippet.get("description", ""),
                "custom_url": snippet.get("customUrl", ""),
                "thumbnails": snippet.get("thumbnails", {}),
            }
    except Exception:
        pass

    if not uploads_playlist_id:
        return {
            "cached": False,
            "channel_info": channel_info,
            "videos": [],
            "quota_used": total_quota_used,
            "error": "Could not find uploads playlist",
        }

    # Fetch all video IDs from uploads playlist
    all_video_ids = []
    page_token = None
    pages_fetched = 0

    while pages_fetched < max_pages:
        if total_quota_used + QUOTA_COST_PLAYLIST_ITEMS + QUOTA_COST_VIDEOS_LIST > MAX_QUOTA:
            print(f"Warning: Quota limit ({MAX_QUOTA}) near, stopping at {pages_fetched} pages")
            break

        try:
            playlist_kwargs = {
                "part": "contentDetails",
                "playlistId": uploads_playlist_id,
                "maxResults": 50,
            }
            if page_token:
                playlist_kwargs["pageToken"] = page_token

            resp = youtube.playlistItems().list(**playlist_kwargs).execute()
            total_quota_used += QUOTA_COST_PLAYLIST_ITEMS

            for item in resp.get("items", []):
                if "contentDetails" in item and "videoId" in item["contentDetails"]:
                    all_video_ids.append(item["contentDetails"]["videoId"])

            page_token = resp.get("nextPageToken")
            pages_fetched += 1

            if not page_token:
                break

            _rate_limit()

        except Exception as e:
            print(f"Warning: Error fetching playlist page {pages_fetched + 1}: {e}")
            break

    # Fetch video details in parallel batches
    all_videos = []
    batch_size = 50
    video_batches = [
        all_video_ids[i:i + batch_size]
        for i in range(0, len(all_video_ids), batch_size)
    ]

    if video_batches:
        with concurrent.futures.ThreadPoolExecutor(max_workers=1) as executor:
            for batch in video_batches:
                try:
                    videos, _ = executor.submit(_fetch_video_batch, youtube, batch, total_quota_used).result()
                    all_videos.extend(videos)
                except Exception as e:
                    print(f"Warning: Error fetching video batch: {e}")

    # Save to cache
    if use_cache and all_videos:
        cache_info = dict(channel_info)
        cache_info["video_count"] = len(all_videos)
        _save_cache(channel_id, {
            "channel_info": cache_info,
            "videos": all_videos,
            "source": "live",
            "quota_used": total_quota_used,
            "pages_fetched": pages_fetched,
            "total_videos_found": len(all_video_ids),
        })

    return_info = dict(channel_info)
    return_info["video_count"] = len(all_videos)

    return {
        "cached": False,
        "channel_info": return_info,
        "videos": all_videos,
        "quota_used": total_quota_used,
        "pages_fetched": pages_fetched,
        "total_videos_found": len(all_video_ids),
    }


# ---------------------------------------------------------------------------
# Data Processing
# ---------------------------------------------------------------------------
def build_dataframe(response: Dict) -> pd.DataFrame:
    """Build pandas DataFrame from API response (cached or live)."""
    if response.get("cached"):
        videos = response.get("videos", [])
    else:
        videos = response.get("videos", [])

    if not videos:
        return pd.DataFrame(columns=[
            'videoId', 'title', 'publishedAt', 'viewCount', 'likeCount', 'commentCount',
            'duration', 'duration_parsed', 'definition', 'caption', 'madeForKids'
        ]).astype({
            'videoId': 'string',
            'title': 'string',
            'publishedAt': 'datetime64[ns]',
            'viewCount': 'Int64',
            'likeCount': 'Int64',
            'commentCount': 'Int64',
            'duration': 'string',
            'duration_parsed': 'string',
            'definition': 'string',
            'caption': 'string',
            'madeForKids': 'bool',
        })

    records = []
    for item in videos:
        try:
            # Flattened format from fetch_youtube_data
            video_id = item.get("videoId", item.get("id", ""))
            title = item.get("title", item.get("snippet", {}).get("title", ""))
            published_at = pd.to_datetime(item.get("publishedAt"), errors='coerce')

            stats = item.get("statistics", {})
            if not stats:
                stats = item.get("snippet", {}).get("statistics", {})

            view_count = int(item.get("viewCount", stats.get("viewCount", 0)))
            like_count = int(item.get("likeCount", stats.get("likeCount", 0)))
            comment_count = int(item.get("commentCount", stats.get("commentCount", 0)))

            duration = item.get("duration", item.get("contentDetails", {}).get("duration", "PT0S"))
            duration_parsed = item.get("duration_parsed", _parse_youtube_duration(duration))
            definition = item.get("definition", item.get("snippet", {}).get("definition", ""))
            caption = item.get("caption", item.get("snippet", {}).get("caption", ""))
            made_for_kids = item.get("madeForKids", item.get("status", {}).get("madeForKids", False))

            records.append({
                'videoId': video_id,
                'title': title,
                'publishedAt': published_at,
                'viewCount': view_count,
                'likeCount': like_count,
                'commentCount': comment_count,
                'duration': duration,
                'duration_parsed': duration_parsed,
                'definition': definition,
                'caption': caption,
                'madeForKids': made_for_kids,
            })
        except (KeyError, TypeError, ValueError):
            continue

    if not records:
        return pd.DataFrame(columns=[
            'videoId', 'title', 'publishedAt', 'viewCount', 'likeCount', 'commentCount',
            'duration', 'duration_parsed', 'definition', 'caption', 'madeForKids'
        ]).astype({
            'videoId': 'string',
            'title': 'string',
            'publishedAt': 'datetime64[ns]',
            'viewCount': 'Int64',
            'likeCount': 'Int64',
            'commentCount': 'Int64',
            'duration': 'string',
            'duration_parsed': 'string',
            'definition': 'string',
            'caption': 'string',
            'madeForKids': 'bool',
        })

    df = pd.DataFrame(records)
    # Optimize dtypes for memory efficiency
    df = df.astype({
        'videoId': 'string',
        'title': 'string',
        'duration': 'string',
        'duration_parsed': 'string',
        'definition': 'string',
        'caption': 'string',
        'madeForKids': 'bool',
    })
    # Use nullable integer types for counts
    df['viewCount'] = pd.to_numeric(df['viewCount'], errors='coerce').astype('Int64')
    df['likeCount'] = pd.to_numeric(df['likeCount'], errors='coerce').astype('Int64')
    df['commentCount'] = pd.to_numeric(df['commentCount'], errors='coerce').astype('Int64')

    df['publishedAt'] = pd.to_datetime(df['publishedAt'], errors='coerce')
    df['duration_parsed'] = df['duration_parsed'].astype(str)
    return df


def engineer_features(df: pd.DataFrame) -> pd.DataFrame:
    """Add derived features to DataFrame."""
    df = df.copy()

    # Engagement ratio
    view_counts = df["viewCount"].replace(0, np.nan)
    df["engagement_ratio"] = (df["likeCount"] + df["commentCount"]) / view_counts
    df["engagement_ratio"] = df["engagement_ratio"].fillna(0)

    # Publish hour
    if "publish_hour" in df.columns:
        df["publish_hour"] = df["publish_hour"]
    else:
        df["publish_hour"] = df["publishedAt"].dt.hour

    # Duration features - vectorized using cached parser
    if "duration_parsed" in df.columns:
        df["duration_seconds"] = df["duration_parsed"].apply(_duration_to_seconds)
        if df["duration_seconds"].max() > 0:
            median_dur = df["duration_seconds"].median()
            df["is_long_video"] = df["duration_seconds"] > median_dur

    return df


def summarize_statistics(df: pd.DataFrame, channel_info: Optional[Dict] = None) -> Dict:
    """Compute summary statistics for channel."""
    base = {
        "total_videos": 0, "total_views": 0, "total_likes": 0, "total_comments": 0,
        "avg_engagement_ratio": 0, "avg_views": 0, "avg_likes": 0, "avg_comments": 0,
        "channel_title": "",
        "channel_subscribers": 0,
        "channel_views": 0,
        "channel_video_count": 0,
        "videos_with_duration": 0,
        "videos_with_definition": 0,
    }

    if df.empty and not channel_info:
        return base

    if channel_info:
        base["channel_title"] = channel_info.get("title", "")
        base["channel_subscribers"] = channel_info.get("subscriber_count", 0)
        base["channel_views"] = channel_info.get("view_count", 0)
        base["channel_video_count"] = channel_info.get("video_count", 0)

    if df.empty:
        return base

    total_views = int(df["viewCount"].sum())
    total_likes = int(df["likeCount"].sum())
    total_comments = int(df["commentCount"].sum())

    view_sum = df["viewCount"].replace(0, np.nan)
    engagement_ratio = (df["likeCount"] + df["commentCount"]) / view_sum
    engagement_ratio = engagement_ratio.fillna(0)

    base.update({
        "total_videos": len(df),
        "total_views": total_views,
        "total_likes": total_likes,
        "total_comments": total_comments,
        "avg_engagement_ratio": round(float(engagement_ratio.mean()), 4),
        "avg_views": round(float(df["viewCount"].mean()), 2),
        "avg_likes": round(float(df["likeCount"].mean()), 2),
        "avg_comments": round(float(df["commentCount"].mean()), 2),
    })

    if "duration_parsed" in df.columns:
        dur_count = (df["duration_parsed"] != "0s").sum()
        base["videos_with_duration"] = int(dur_count)

    if "definition" in df.columns:
        def_count = df["definition"].notna().sum()
        base["videos_with_definition"] = int(def_count)

    return base


# ---------------------------------------------------------------------------
# Output Functions
# ---------------------------------------------------------------------------
def save_to_csv(df: pd.DataFrame, output_dir: str = "output", filename: str = "youtube_stats.csv") -> str:
    """Save DataFrame to CSV."""
    os.makedirs(output_dir, exist_ok=True)
    filepath = os.path.join(output_dir, filename)
    df.to_csv(filepath, index=False)
    return filepath


def plot_scatter(df: pd.DataFrame, channel_info: Optional[Dict] = None) -> None:
    """Create scatter plot: Views vs Engagement Ratio."""
    plt.figure(figsize=(8, 5))
    plot_df = df[df["viewCount"] > 0]

    if plot_df.empty:
        plt.scatter([0], [0], alpha=0.5, color="coral")
        plt.title("Views vs Engagement Ratio -- YouTube Video Analysis")
        plt.xlabel(_strip_emoji("View Count (total views)"))
        plt.ylabel(_strip_emoji("Engagement Ratio (likes + comments) / views"))
        plt.figtext(0.5, 0.5, "No videos with views > 0\nto display scatter plot",
                    ha='center', va='center', fontsize=12)
        plt.grid(True, alpha=0.3, linestyle='--')
        plt.tight_layout()
        plt.savefig(os.path.join(OUTPUT_DIR, "engagement_scatter.png"))
        plt.close()
        return

    z = np.polyfit(plot_df["viewCount"], plot_df["engagement_ratio"], 1)
    p = np.poly1d(z)
    plt.plot(plot_df["viewCount"], p(plot_df["viewCount"]), "y--", linewidth=1, alpha=0.7, label=f"Trend (slope={z[0]:.4f})")

    if channel_info:
        plt.figtext(0.5, 0.01, f"Channel: {channel_info.get('title', '')[:30]}... "
                  f"({channel_info.get('subscriber_count', 0):,} subs, "
                  f"{channel_info.get('video_count', 0)} videos)",
                  ha='center', va='bottom', fontsize=7,
                  bbox=dict(boxstyle='round,pad=0.3', facecolor='lightgray', edgecolor='gray'))

    plt.title("Views vs Engagement Ratio -- YouTube Video Analysis")
    plt.xlabel(_strip_emoji("View Count (total views)"))
    plt.ylabel(_strip_emoji("Engagement Ratio (likes + comments) / views"))
    plt.grid(True, alpha=0.3, linestyle='--')
    plt.legend(loc="upper right", fontsize=8)
    plt.tight_layout()
    plt.savefig(os.path.join(OUTPUT_DIR, "engagement_scatter.png"))
    plt.close()


def plot_hourly_views(df: pd.DataFrame, channel_info: Optional[Dict] = None) -> None:
    """Create line plot: Total Views by Publish Hour."""
    hourly = df.groupby("publish_hour")["viewCount"].sum().sort_index()
    plt.figure(figsize=(8, 5))
    plt.plot(hourly.index, hourly.values, marker="o", color="seagreen", linewidth=2, markersize=6)

    if channel_info:
        plt.figtext(0.5, 0.01, f"Channel: {channel_info.get('title', '')[:30]}... "
                  f"({channel_info.get('subscriber_count', 0):,} subs)",
                  ha='center', va='bottom', fontsize=7,
                  bbox=dict(boxstyle='round,pad=0.3', facecolor='lightgray', edgecolor='gray'))

    plt.title(_strip_emoji("Total Views by Publish Hour -- YouTube Channel Activity"))
    plt.xlabel(_strip_emoji("Hour of Day (0-23)"))
    plt.ylabel(_strip_emoji("Total Views Across All Videos"))
    plt.xticks(range(0, 24))
    plt.grid(True, alpha=0.3, linestyle='--')

    peak_hour = hourly.idxmax()
    peak_views = hourly.max()
    plt.annotate(f"Peak: Hour {peak_hour} ({peak_views:,} views)",
                 xy=(peak_hour, peak_views),
                 xytext=(peak_hour + 2, peak_views * 0.6),
                 arrowprops=dict(arrowstyle="->", color="red"),
                 fontsize=9, color="red")
    plt.tight_layout()
    plt.savefig(os.path.join(OUTPUT_DIR, "hourly_views.png"))
    plt.close()


def plot_top_videos_bar(df: pd.DataFrame, top_n: int = 10, channel_info: Optional[Dict] = None) -> None:
    """Create horizontal bar chart: Top N Videos by View Count."""
    top_df = df.nlargest(top_n, "viewCount")[["title", "viewCount"]]
    top_df["title_short"] = top_df["title"].apply(
        lambda x: (_strip_emoji(x)[:30] + "...") if len(x) > 30 else _strip_emoji(x)
    )

    plt.figure(figsize=(10, 6))
    plt.barh(range(len(top_df)), top_df["viewCount"], align="center", color="skyblue")
    plt.yticks(range(len(top_df)), top_df["title_short"])
    plt.title(_strip_emoji(f"Top {top_n} Videos by View Count -- YouTube Channel"))
    plt.xlabel(_strip_emoji("View Count"))
    plt.grid(True, alpha=0.3, linestyle='--', axis='x')

    for bar in plt.gca().patches:
        width = bar.get_width()
        plt.text(width + max(top_df["viewCount"]) * 0.02, bar.get_y() + bar.get_height() / 2, f'{int(width):,}', va='center', fontsize=8)

    if channel_info:
        plt.figtext(0.5, 0.01, f"Channel: {channel_info.get('title', '')[:30]}... "
                  f"({channel_info.get('subscriber_count', 0):,} subs, "
                  f"{channel_info.get('video_count', 0)} videos)",
                  ha='center', va='bottom', fontsize=7,
                  bbox=dict(boxstyle='round,pad=0.3', facecolor='lightgray', edgecolor='gray'))

    plt.tight_layout()
    plt.savefig(os.path.join(OUTPUT_DIR, "top_videos_bar.png"))
    plt.close()


def plot_view_distribution_histogram(df: pd.DataFrame, channel_info: Optional[Dict] = None, bins: int = 30) -> None:
    """Create histogram: Distribution of Video View Counts."""
    plt.figure(figsize=(10, 6))
    plot_df = df[df["viewCount"] > 0].copy()

    if plot_df.empty:
        plt.text(0.5, 0.5, "No videos with views > 0\nto display histogram",
                 ha='center', va='center', fontsize=12, transform=plt.gca().transAxes)
        plt.title("Video View Count Distribution")
        plt.xlabel(_strip_emoji("View Count"))
        plt.ylabel(_strip_emoji("Number of Videos"))
        plt.tight_layout()
        plt.savefig(os.path.join(OUTPUT_DIR, "view_distribution_histogram.png"))
        plt.close()
        return

    log_views = np.log10(plot_df["viewCount"])
    n, bins_arr, patches = plt.hist(log_views, bins=bins, color="steelblue", edgecolor="white", alpha=0.8)

    for count, bin_edge, patch in zip(n, bins_arr, patches):
        if count > 0:
            plt.text(bin_edge + (bins_arr[1] - bins_arr[0]) / 2, count, f'{int(count)}',
                     ha='center', va='bottom', fontsize=8)

    if channel_info:
        plt.figtext(0.5, 0.01, f"Channel: {channel_info.get('title', '')[:30]}... "
                  f"({channel_info.get('subscriber_count', 0):,} subs, "
                  f"{channel_info.get('video_count', 0)} videos)",
                  ha='center', va='bottom', fontsize=7,
                  bbox=dict(boxstyle='round,pad=0.3', facecolor='lightgray', edgecolor='gray'))

    plt.title(_strip_emoji("Video View Count Distribution (log10 scale)"))
    plt.xlabel(_strip_emoji("Log10(View Count)"))
    plt.ylabel(_strip_emoji("Number of Videos"))
    plt.grid(True, alpha=0.3, linestyle='--', axis='y')
    plt.tight_layout()
    plt.savefig(os.path.join(OUTPUT_DIR, "view_distribution_histogram.png"))
    plt.close()


def plot_scatter(df: pd.DataFrame, channel_info: Optional[Dict] = None) -> None:
    """Create scatter plot: Views vs Engagement Ratio (per video)."""
    plt.figure(figsize=(8, 5))
    plot_df = df[df["viewCount"] > 0].copy()

    if plot_df.empty:
        plt.scatter([0], [0], alpha=0.5, color="coral")
        plt.title("Views vs Engagement Ratio -- YouTube Video Analysis")
        plt.xlabel(_strip_emoji("View Count (total views)"))
        plt.ylabel(_strip_emoji("Engagement Ratio (likes + comments) / views"))
        plt.figtext(0.5, 0.5, "No videos with views > 0\nto display scatter plot",
                    ha='center', va='center', fontsize=12)
        plt.grid(True, alpha=0.3, linestyle='--')
        plt.tight_layout()
        plt.savefig(os.path.join(OUTPUT_DIR, "engagement_scatter.png"))
        plt.close()
        return

    # Add some jitter for better visibility
    x = plot_df["viewCount"].values
    y = plot_df["engagement_ratio"].values

    # Color by video duration category if available
    if "duration_seconds" in plot_df.columns:
        colors = []
        for dur in plot_df["duration_seconds"]:
            if dur <= 60:
                colors.append('#ff6b6b')  # Shorts - red
            elif dur <= 600:
                colors.append('#4ecdc4')  # Standard - teal
            else:
                colors.append('#ffe66d')  # Long-form - yellow
    else:
        colors = 'steelblue'

    plt.scatter(x, y, alpha=0.6, c=colors, edgecolors='white', linewidth=0.5, s=50)

    # Trend line
    if len(x) > 1:
        z = np.polyfit(x, y, 1)
        p = np.poly1d(z)
        x_sorted = np.sort(x)
        plt.plot(x_sorted, p(x_sorted), "r--", linewidth=2, alpha=0.8, label=f"Trend (slope={z[0]:.2e})")

    if channel_info:
        plt.figtext(0.5, 0.01, f"Channel: {channel_info.get('title', '')[:30]}... "
                  f"({channel_info.get('subscriber_count', 0):,} subs, "
                  f"{channel_info.get('video_count', 0)} videos)",
                  ha='center', va='bottom', fontsize=7,
                  bbox=dict(boxstyle='round,pad=0.3', facecolor='lightgray', edgecolor='gray'))

    plt.title("Views vs Engagement Ratio per Video")
    plt.xlabel(_strip_emoji("View Count (log scale)"))
    plt.ylabel(_strip_emoji("Engagement Ratio (likes + comments) / views"))
    plt.xscale('log')
    plt.grid(True, alpha=0.3, linestyle='--')
    plt.legend(loc="upper right", fontsize=8)
    plt.tight_layout()
    plt.savefig(os.path.join(OUTPUT_DIR, "engagement_scatter.png"))
    plt.close()


def plot_engagement_bar(df: pd.DataFrame, channel_info: Optional[Dict] = None) -> None:
    """Create grouped bar chart: Likes vs Comments for Top 10 Videos."""
    top_df = df.nlargest(10, "viewCount")[["title", "viewCount", "likeCount", "commentCount"]].copy()
    top_df["title_short"] = top_df["title"].apply(
        lambda x: (_strip_emoji(x)[:25] + "...") if len(x) > 25 else _strip_emoji(x)
    )

    fig, ax = plt.subplots(figsize=(12, 6))
    y_pos = np.arange(len(top_df))
    width = 0.35

    bars1 = ax.barh(y_pos + width/2, top_df["likeCount"], width, label='Likes', color='#66b3ff', edgecolor='white')
    bars2 = ax.barh(y_pos - width/2, top_df["commentCount"], width, label='Comments', color='#ff9999', edgecolor='white')

    ax.set_yticks(y_pos)
    ax.set_yticklabels(top_df["title_short"], fontsize=9)
    ax.set_xlabel(_strip_emoji("Count (log scale)"))
    ax.set_title(_strip_emoji("Top 10 Videos: Likes vs Comments"))
    ax.legend(loc='lower right')
    ax.set_xscale('log')
    ax.grid(True, alpha=0.3, linestyle='--', axis='x')

    # Add value labels
    for bar in ax.patches:
        width = bar.get_width()
        if width > 0:
            ax.text(width * 1.02, bar.get_y() + bar.get_height()/2, f'{int(width):,}',
                    ha='left', va='center', fontsize=8)

    if channel_info:
        plt.figtext(0.5, 0.01, f"Channel: {channel_info.get('title', '')[:30]}... "
                  f"({channel_info.get('subscriber_count', 0):,} subs, "
                  f"{channel_info.get('video_count', 0)} videos)",
                  ha='center', va='bottom', fontsize=7,
                  bbox=dict(boxstyle='round,pad=0.3', facecolor='lightgray', edgecolor='gray'))

    plt.tight_layout()
    plt.savefig(os.path.join(OUTPUT_DIR, "engagement_bar.png"))
    plt.close()


def plot_engagement_composition_bar(df: pd.DataFrame, channel_info: Optional[Dict] = None) -> None:
    """Create horizontal bar chart: Total engagement composition (Likes vs Comments)."""
    total_likes = int(df["likeCount"].sum())
    total_comments = int(df["commentCount"].sum())
    total_engagement = total_likes + total_comments

    if total_engagement == 0:
        return

    plt.figure(figsize=(8, 4))
    categories = ['Likes', 'Comments']
    values = [total_likes, total_comments]
    colors = ['#66b3ff', '#ff9999']

    bars = plt.barh(categories, values, color=colors, edgecolor='white', height=0.6)
    plt.xscale('log')
    plt.xlabel(_strip_emoji("Count (log scale)"))
    plt.title(_strip_emoji("Total Engagement: Likes vs Comments"))

    for bar, val in zip(bars, values):
        plt.text(bar.get_width() * 1.02, bar.get_y() + bar.get_height()/2, f'{val:,} ({val/(total_engagement)*100:.1f}%)',
                 ha='left', va='center', fontsize=12, fontweight='bold')

    plt.grid(True, alpha=0.3, linestyle='--', axis='x')
    plt.tight_layout()
    plt.savefig(os.path.join(OUTPUT_DIR, "engagement_composition.png"))
    plt.close()


def plot_duration_pie(df: pd.DataFrame, channel_info: Optional[Dict] = None) -> None:
    """Create pie chart: Video Duration Distribution."""
    if "duration_seconds" not in df.columns or df["duration_seconds"].max() == 0:
        return

    short = len(df[df["duration_seconds"] <= 60])
    medium = len(df[(df["duration_seconds"] > 60) & (df["duration_seconds"] <= 600)])
    long = len(df[df["duration_seconds"] > 600])

    if short + medium + long == 0:
        return

    labels = ['Shorts (≤1 min)', 'Standard (1-10 min)', 'Long-form (>10 min)']
    sizes = [short, medium, long]
    colors = ['#ffcc99', '#99ccff', '#ff99cc']
    explode = (0.05, 0.05, 0.05)

    plt.figure(figsize=(8, 8))
    wedges, texts, autotexts = plt.pie(sizes, labels=labels, colors=colors, explode=explode,
                                        autopct='%1.1f%%', startangle=90,
                                        textprops={'fontsize': 12})
    for autotext in autotexts:
        autotext.set_fontsize(11)
        autotext.set_fontweight('bold')

    if channel_info:
        plt.figtext(0.5, 0.01, f"Channel: {channel_info.get('title', '')[:30]}... "
                  f"({channel_info.get('subscriber_count', 0):,} subs, "
                  f"{channel_info.get('video_count', 0)} videos)",
                  ha='center', va='bottom', fontsize=7,
                  bbox=dict(boxstyle='round,pad=0.3', facecolor='lightgray', edgecolor='gray'))

    plt.title(_strip_emoji("Video Duration Distribution"), fontsize=14, fontweight='bold')
    plt.legend(wedges, [f'{l}: {s}' for l, s in zip(labels, sizes)],
               title=_strip_emoji("Duration Category"),
               loc="center left", bbox_to_anchor=(1, 0, 0.5, 1), fontsize=10)
    plt.tight_layout()
    plt.savefig(os.path.join(OUTPUT_DIR, "duration_pie.png"))
    plt.close()


# ---------------------------------------------------------------------------
# Main Entry Point
# ---------------------------------------------------------------------------
def main() -> int:
    parser = argparse.ArgumentParser(
        description="YouTube Channel Analysis Tool",
        formatter_class=argparse.RawDescriptionHelpFormatter,
    )
    parser.add_argument(
        "--channel",
        type=str,
        default=None,
        help="YouTube channel URL or handle (e.g. https://www.youtube.com/@Username or https://www.youtube.com/c/ChannelName)",
    )
    parser.add_argument(
        "--no-cache",
        action="store_true",
        help="Skip cache and fetch fresh data from API",
    )
    parser.add_argument(
        "--max-pages",
        type=int,
        default=DEFAULT_MAX_PAGES,
        help=f"Maximum pages to fetch from uploads playlist (default: {DEFAULT_MAX_PAGES})",
    )
    parser.add_argument(
        "--plot",
        type=str,
        nargs="+",
        default=None,
        choices=["scatter", "hourly", "top", "histogram", "engagement", "composition", "duration"],
        help="Select which plots to generate (default: all)",
    )
    parser.add_argument(
        "channel_pos",
        nargs="?",
        default=None,
        help="YouTube channel URL or handle (positional alternative to --channel)",
    )
    args = parser.parse_args()

    os.makedirs(OUTPUT_DIR, exist_ok=True)

    user_input = args.channel or args.channel_pos

    if not user_input:
        try:
            user_input = input(
                "Enter a YouTube channel URL or custom handle (e.g. "
                "https://www.youtube.com/@Username or "
                "https://www.youtube.com/c/ChannelName): "
            ).strip()
        except EOFError:
            print("Error: No input provided (use --channel for non-interactive mode)")
            return 1

    if not user_input:
        print("Error: No channel input provided")
        return 1

    load_api_key()
    youtube = get_youtube_client()

    channel_id = normalize_channel_id(user_input, youtube=youtube)

    use_cache = not args.no_cache
    response = fetch_youtube_data(channel_id, youtube=youtube, use_cache=use_cache, max_pages=args.max_pages)

    if response.get("cached"):
        cached_data = response
        channel_info = cached_data.get("channel_info", {})
        print("Using cached data from previous run.")
    else:
        channel_info = response.get("channel_info", {})
        quota_used = response.get("quota_used", 0)
        pages_fetched = response.get("pages_fetched", 0)
        total_videos_found = response.get("total_videos_found", 0)

    df = build_dataframe(response if not response.get("cached") else {"cached": True, "videos": response.get("videos", [])})

    if df.empty:
        print("No videos found or failed to retrieve data for this channel.")
        return 1

    df = engineer_features(df)
    stats = summarize_statistics(df, channel_info)

    # Determine which plots to generate
    plot_types = args.plot or ["scatter", "hourly", "top", "histogram", "engagement", "composition", "duration"]

    if "scatter" in plot_types:
        plot_scatter(df, channel_info)
    if "hourly" in plot_types:
        plot_hourly_views(df, channel_info)
    if "top" in plot_types:
        plot_top_videos_bar(df, channel_info=channel_info)
    if "histogram" in plot_types:
        plot_view_distribution_histogram(df, channel_info)
    if "engagement" in plot_types:
        plot_engagement_bar(df, channel_info)
    if "composition" in plot_types:
        plot_engagement_composition_bar(df, channel_info)
    if "duration" in plot_types:
        plot_duration_pie(df, channel_info)

    # Print detailed session output
    print(f"\n{'='*60}")
    print(f"=== YOUTUBE CHANNEL ANALYSIS SESSION ===")
    print(f"{'='*60}")
    print(f"Channel: {stats.get('channel_title', 'Unknown')}")
    print(f"Channel URL: https://www.youtube.com/@{channel_info.get('custom_url', '').lstrip('@')}")
    print(f"Subscribers: {stats.get('channel_subscribers', 0):,}")
    print(f"Total Videos: {stats.get('channel_video_count', stats.get('total_videos', 0))}")
    print(f"Total Channel Views: {stats.get('channel_views', stats.get('total_views', 0)):,}")
    print(f"Channel Description: {channel_info.get('description', 'N/A')[:200]}...")
    print(f"{'-'*60}")
    print(f"VIDEO STATISTICS")
    print(f"{'-'*60}")
    print(f"  Videos Analyzed:        {stats['total_videos']:,}")
    print(f"  Total Views:            {stats['total_views']:,}")
    print(f"  Total Likes:            {stats['total_likes']:,}")
    print(f"  Total Comments:         {stats['total_comments']:,}")
    print(f"  Avg Views/Video:        {stats['avg_views']:,.0f}")
    print(f"  Avg Likes/Video:        {stats['avg_likes']:,.0f}")
    print(f"  Avg Comments/Video:     {stats['avg_comments']:,.0f}")
    print(f"  Avg Engagement Ratio:   {stats['avg_engagement_ratio']:.4f}")
    print(f"  Videos with Duration:   {stats['videos_with_duration']:,}")
    print(f"  Videos with Definition: {stats['videos_with_definition']:,}")

    # Duration breakdown
    if "duration_seconds" in df.columns and df["duration_seconds"].max() > 0:
        short = len(df[df["duration_seconds"] <= 60])
        medium = len(df[(df["duration_seconds"] > 60) & (df["duration_seconds"] <= 600)])
        long = len(df[df["duration_seconds"] > 600])
        total_vids = len(df)
        print(f"\n  DURATION BREAKDOWN:")
        print(f"  • Shorts (≤1 min):    {short} ({short/total_vids*100:.1f}%)")
        print(f"  • Standard (1-10 min): {medium} ({medium/total_vids*100:.1f}%)")
        print(f"  • Long-form (>10 min):  {long} ({long/total_vids*100:.1f}%)")

    # Engagement breakdown
    total_engagement = stats['total_likes'] + stats['total_comments']
    total_all = stats['total_views'] + total_engagement
    print(f"\n  ENGAGEMENT BREAKDOWN:")
    print(f"  • Views:     {stats['total_views']:,} ({stats['total_views']/total_all*100:.2f}%)")
    print(f"  • Likes:     {stats['total_likes']:,} ({stats['total_likes']/total_all*100:.2f}%)")
    print(f"  • Comments:  {stats['total_comments']:,} ({stats['total_comments']/total_all*100:.2f}%)")

    # Top 5 videos
    print(f"\n  TOP 5 VIDEOS BY VIEWS:")
    top5 = df.nlargest(5, "viewCount")[["title", "viewCount", "likeCount", "commentCount"]]
    for i, (_, row) in enumerate(top5.iterrows(), 1):
        title_short = _strip_emoji(row["title"][:50]) + ("..." if len(row["title"]) > 50 else "")
        print(f"    {i}. {title_short}")
        print(f"       Views: {int(row['viewCount']):,} | Likes: {int(row['likeCount']):,} | Comments: {int(row['commentCount']):,}")

    if not response.get("cached", False):
        print(f"\nAPI Quota used: {quota_used} units")
        print(f"Pages fetched: {pages_fetched}")
        print(f"Total videos found in uploads: {total_videos_found}")

    save_to_csv(df, output_dir=OUTPUT_DIR, filename="youtube_stats.csv")

    print(f"{'='*60}")

    return 0


if __name__ == '__main__':
    sys.exit(main())