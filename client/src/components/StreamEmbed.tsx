import { Badge, Card } from './ui';
import './StreamEmbed.css';

// Owner: Khánh. Dùng chung cho trang giải (OverviewTab) và trang trận (MatchPage của Hòa).
// Truyền thẳng `url={tournament.streamUrl}` hoặc `url={match.streamUrl}`; link trống/sai tự ẩn.

export type StreamProvider = 'youtube' | 'twitch';

export interface ParsedStream {
  provider: StreamProvider;
  providerLabel: string;
  embedUrl: string;
  watchUrl: string;
}

const YOUTUBE_ID_RE = /^[A-Za-z0-9_-]{11}$/;
const TWITCH_CHANNEL_RE = /^[A-Za-z0-9_]{3,25}$/;
const TWITCH_VIDEO_RE = /^\d+$/;
const TWITCH_RESERVED = new Set([
  'directory',
  'downloads',
  'jobs',
  'login',
  'p',
  'search',
  'settings',
  'signup',
  'u',
  'videos',
]);

/**
 * Chuyển link YouTube hoặc Twitch sang dạng nhúng iframe an toàn.
 * Trả về `null` nếu không phải link hợp lệ của YouTube / Twitch.
 */
export function parseStreamUrl(
  rawUrl: string | null | undefined,
  parentHost?: string,
): ParsedStream | null {
  if (!rawUrl) return null;
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return null;
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null;

  const host = parsed.hostname
    .toLowerCase()
    .replace(/^www\./, '')
    .replace(/^m\./, '');
  const segments = parsed.pathname.split('/').filter(Boolean);

  // YouTube: watch?v=, youtu.be/<id>, /live/<id>, /embed/<id>, /shorts/<id>
  if (host === 'youtube.com' || host === 'youtu.be' || host === 'youtube-nocookie.com') {
    let videoId: string | null = null;
    if (host === 'youtu.be') {
      videoId = segments[0] ?? null;
    } else if (segments[0] === 'watch') {
      videoId = parsed.searchParams.get('v');
    } else if (
      (segments[0] === 'live' || segments[0] === 'embed' || segments[0] === 'shorts') &&
      segments[1]
    ) {
      videoId = segments[1];
    }

    if (!videoId || !YOUTUBE_ID_RE.test(videoId)) return null;
    return {
      provider: 'youtube',
      providerLabel: 'YouTube',
      embedUrl: `https://www.youtube-nocookie.com/embed/${videoId}`,
      watchUrl: `https://www.youtube.com/watch?v=${videoId}`,
    };
  }

  // Twitch: twitch.tv/<channel> hoặc twitch.tv/videos/<id>
  if (host === 'twitch.tv') {
    const parent =
      parentHost ?? (typeof window !== 'undefined' ? window.location.hostname : 'localhost');

    if (segments[0] === 'videos' && segments[1] && TWITCH_VIDEO_RE.test(segments[1])) {
      const videoId = segments[1];
      return {
        provider: 'twitch',
        providerLabel: 'Twitch',
        embedUrl: `https://player.twitch.tv/?video=${videoId}&parent=${encodeURIComponent(parent)}&muted=true`,
        watchUrl: `https://www.twitch.tv/videos/${videoId}`,
      };
    }

    const channel = segments[0]?.toLowerCase() ?? '';
    if (segments.length === 1 && TWITCH_CHANNEL_RE.test(channel) && !TWITCH_RESERVED.has(channel)) {
      return {
        provider: 'twitch',
        providerLabel: 'Twitch',
        embedUrl: `https://player.twitch.tv/?channel=${channel}&parent=${encodeURIComponent(parent)}&muted=true`,
        watchUrl: `https://www.twitch.tv/${channel}`,
      };
    }
  }

  return null;
}

export interface StreamEmbedProps {
  /** Link YouTube hoặc Twitch. Truyền null/rỗng để không hiển thị. */
  url: string | null | undefined;
  /** Tiêu đề khung phát, mặc định "Phát trực tiếp". */
  title?: string;
  /** Thu gọn chiều cao cho trang trận đấu. */
  compact?: boolean;
}

export default function StreamEmbed({
  url,
  title = 'Phát trực tiếp',
  compact = false,
}: StreamEmbedProps) {
  const stream = parseStreamUrl(url);
  if (!stream) return null;

  return (
    <Card
      className={['se-card', compact && 'se-compact'].filter(Boolean).join(' ')}
      title={
        <span className="se-title-wrap">
          <span className="se-title">{title}</span>
          <Badge tone={stream.provider === 'youtube' ? 'danger' : 'info'}>
            {stream.providerLabel}
          </Badge>
        </span>
      }
      actions={
        <a
          href={stream.watchUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="se-open-link"
        >
          Mở trên {stream.providerLabel}
        </a>
      }
    >
      <div className="se-frame-wrap">
        <iframe
          className="se-frame"
          src={stream.embedUrl}
          title={`${title} (${stream.providerLabel})`}
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen"
          allowFullScreen
          loading="lazy"
          referrerPolicy="strict-origin-when-cross-origin"
        />
      </div>
    </Card>
  );
}
