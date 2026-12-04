export interface VideoQueryInput {
  board: string;
  state: string;
  classLevel: string;
  stream?: string;
  subject: string;
  chapterTitle: string;
  topic?: string;
  language?: string;
  skipCache?: boolean;
}

export interface VerifiedLessonVideo {
  videoId: string;
  title: string;
  channelTitle: string;
  thumbnailUrl: string;
  durationFormatted: string;
  durationSeconds?: number;
  publishedAt: string;
  watchUrl: string;
  embedUrl: string;
  relevanceScore: number;
  matchReason: string;
  verifiedAt: string;
}

export interface LessonVideosResult {
  videos: VerifiedLessonVideo[];
  verificationMethod: 'youtube_data_api_v3' | 'live_oembed_verified';
  cached: boolean;
}

const TRUSTED_EDU_CHANNELS = [
  'ncert official',
  'khan academy',
  'magnet brains',
  'physics wallah',
  'vedantu',
  'dear sir',
  'shobhit nirwan',
  'learnohub',
  'apna college',
  'sunlike study',
  'padhle',
  'ekaksha',
];

const CACHE_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const videoCache = new Map<string, { expiresAt: number; result: LessonVideosResult }>();

function parseIso8601Duration(iso: string): number {
  const m = iso.match(/PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/);
  if (!m) return 0;
  const h = parseInt(m[1] || '0', 10);
  const min = parseInt(m[2] || '0', 10);
  const s = parseInt(m[3] || '0', 10);
  return h * 3600 + min * 60 + s;
}

function formatDuration(sec: number): string {
  if (!sec || sec <= 0) return 'Video';
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  if (h > 0) return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  return `${m}:${String(s).padStart(2, '0')}`;
}

function scoreTopicRelevance(
  title: string,
  channelTitle: string,
  input: VideoQueryInput
): { score: number; reason: string } {
  const tLower = title.toLowerCase();
  const chLower = channelTitle.toLowerCase();
  let score = 0;

  const classNum = input.classLevel.match(/\b(1[0-2]|[1-9])\b/)?.[1];
  if (classNum) {
    if (tLower.includes(`class ${classNum}`) || tLower.includes(`${classNum}th`)) {
      score += 30;
    } else {
      // Penalize wrong explicit class level (e.g., Class 12 when student is Class 10)
      const otherClass = tLower.match(/class\s+(\d{1,2})/)?.[1];
      if (otherClass && otherClass !== classNum) {
        score -= 25;
      }
    }
  }

  if (tLower.includes(input.subject.toLowerCase())) score += 20;

  const chapterWords = input.chapterTitle
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length > 3);
  let matchedWords = 0;
  for (const w of chapterWords) {
    if (tLower.includes(w)) {
      score += 15;
      matchedWords++;
    }
  }

  if (input.topic) {
    const topicWords = input.topic
      .toLowerCase()
      .split(/[^a-z0-9]+/)
      .filter((w) => w.length > 3);
    for (const w of topicWords) {
      if (tLower.includes(w)) score += 12;
    }
  }

  if (TRUSTED_EDU_CHANNELS.some((trusted) => chLower.includes(trusted))) {
    score += 20;
  }

  if (tLower.includes('#shorts') || tLower.includes('shorts')) {
    score -= 40;
  }

  const reason =
    matchedWords > 0
      ? `Matches ${input.classLevel} ${input.subject} • ${input.chapterTitle}`
      : `Covers ${input.classLevel} ${input.subject}`;

  return { score, reason };
}

async function verifyVideoViaOEmbedAndThumb(
  videoId: string
): Promise<{ title: string; channelTitle: string; thumbnailUrl: string } | null> {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    const oembedRes = await fetch(
      `https://www.youtube.com/oembed?url=${encodeURIComponent(
        `https://www.youtube.com/watch?v=${videoId}`
      )}&format=json`,
      { signal: controller.signal }
    );
    clearTimeout(timer);
    if (!oembedRes.ok) return null;
    const oe = await oembedRes.json();
    if (!oe?.title || !oe?.author_name) return null;

    const thumbUrl = `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`;
    const thumbRes = await fetch(thumbUrl, { method: 'HEAD' });
    if (!thumbRes.ok) return null;

    return {
      title: String(oe.title),
      channelTitle: String(oe.author_name),
      thumbnailUrl: thumbUrl,
    };
  } catch {
    return null;
  }
}

async function searchViaYouTubeDataApiV3(
  apiKey: string,
  queries: string[],
  input: VideoQueryInput
): Promise<VerifiedLessonVideo[]> {
  const candidateIds = new Set<string>();

  for (const q of queries) {
    const url = new URL('https://www.googleapis.com/youtube/v3/search');
    url.searchParams.set('part', 'snippet');
    url.searchParams.set('type', 'video');
    url.searchParams.set('videoEmbeddable', 'true');
    url.searchParams.set('videoSyndicated', 'true');
    url.searchParams.set('safeSearch', 'strict');
    url.searchParams.set('maxResults', '10');
    url.searchParams.set('regionCode', 'IN');
    url.searchParams.set('q', q);
    url.searchParams.set('key', apiKey);

    const res = await fetch(url.toString());
    if (!res.ok) continue;
    const data = await res.json();
    for (const item of data.items || []) {
      const id = item?.id?.videoId;
      if (id) candidateIds.add(id);
    }
  }

  if (candidateIds.size === 0) return [];

  const listUrl = new URL('https://www.googleapis.com/youtube/v3/videos');
  listUrl.searchParams.set('part', 'snippet,contentDetails,status,statistics');
  listUrl.searchParams.set('id', Array.from(candidateIds).slice(0, 20).join(','));
  listUrl.searchParams.set('key', apiKey);

  const listRes = await fetch(listUrl.toString());
  if (!listRes.ok) return [];
  const listData = await listRes.json();

  const verified: VerifiedLessonVideo[] = [];
  const nowIso = new Date().toISOString();

  for (const item of listData.items || []) {
    const status = item.status || {};
    const details = item.contentDetails || {};
    const snippet = item.snippet || {};

    if (status.uploadStatus !== 'processed') continue;
    if (status.privacyStatus !== 'public') continue;
    if (status.embeddable !== true) continue;
    if (Array.isArray(details.regionRestriction?.blocked) && details.regionRestriction.blocked.includes('IN')) {
      continue;
    }

    const durSec = parseIso8601Duration(details.duration || '');
    if (durSec < 120 || durSec > 5400) continue; // 2 min to 90 min filter

    const { score, reason } = scoreTopicRelevance(snippet.title || '', snippet.channelTitle || '', input);
    const videoId = item.id;

    verified.push({
      videoId,
      title: snippet.title || 'Educational Tutorial',
      channelTitle: snippet.channelTitle || 'YouTube Educator',
      thumbnailUrl:
        snippet.thumbnails?.high?.url || `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
      durationFormatted: formatDuration(durSec),
      durationSeconds: durSec,
      publishedAt: snippet.publishedAt || nowIso,
      watchUrl: `https://www.youtube.com/watch?v=${videoId}`,
      embedUrl: `https://www.youtube-nocookie.com/embed/${videoId}?rel=0&modestbranding=1`,
      relevanceScore: score,
      matchReason: reason,
      verifiedAt: nowIso,
    });
  }

  return verified.sort((a, b) => b.relevanceScore - a.relevanceScore).slice(0, 6);
}

async function searchViaLiveOEmbedFallback(
  queries: string[],
  input: VideoQueryInput
): Promise<VerifiedLessonVideo[]> {
  console.warn(
    '[YouTubeFinder] YOUTUBE_API_KEY is not configured in .env.local; using live YouTube search + oEmbed verification fallback.'
  );

  const candidateIds: string[] = [];
  const seen = new Set<string>();

  for (const q of queries) {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 7000);
      const searchRes = await fetch(
        `https://www.youtube.com/results?search_query=${encodeURIComponent(q)}`,
        {
          headers: {
            'User-Agent':
              'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/124.0.0.0 Safari/537.36',
            'Accept-Language': 'en-IN,en;q=0.9',
          },
          signal: controller.signal,
        }
      );
      clearTimeout(timer);
      if (!searchRes.ok) continue;
      const html = await searchRes.text();
      const matches = html.match(/videoId["']\s*:\s*["']([a-zA-Z0-9_-]{11})["']/g) || [];
      for (const m of matches) {
        const id = m.slice(-12, -1);
        if (/^[a-zA-Z0-9_-]{11}$/.test(id) && !seen.has(id)) {
          seen.add(id);
          candidateIds.push(id);
          if (candidateIds.length >= 26) break;
        }
      }
    } catch {
      // Continue to next query
    }
  }

  const verifications = await Promise.all(
    candidateIds.slice(0, 24).map(async (videoId) => {
      const meta = await verifyVideoViaOEmbedAndThumb(videoId);
      if (!meta) return null;
      const { score, reason } = scoreTopicRelevance(meta.title, meta.channelTitle, input);
      return {
        videoId,
        title: meta.title,
        channelTitle: meta.channelTitle,
        thumbnailUrl: meta.thumbnailUrl,
        durationFormatted: 'Verified Video',
        publishedAt: new Date().toISOString(),
        watchUrl: `https://www.youtube.com/watch?v=${videoId}`,
        embedUrl: `https://www.youtube-nocookie.com/embed/${videoId}?rel=0&modestbranding=1`,
        relevanceScore: score,
        matchReason: reason,
        verifiedAt: new Date().toISOString(),
      } satisfies VerifiedLessonVideo;
    })
  );

  return verifications
    .filter((v): v is VerifiedLessonVideo => v !== null && v.relevanceScore > -20)
    .sort((a, b) => b.relevanceScore - a.relevanceScore)
    .slice(0, 6);
}

export async function findVerifiedLessonVideos(
  input: VideoQueryInput
): Promise<LessonVideosResult> {
  const cacheKey = `${input.board}_${input.classLevel}_${input.subject}_${input.chapterTitle}_${input.topic || ''}`
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_');

  if (!input.skipCache) {
    const cached = videoCache.get(cacheKey);
    if (cached && cached.expiresAt > Date.now()) {
      return { ...cached.result, cached: true };
    }
  }

  const queries = [
    `${input.board} ${input.classLevel} ${input.subject} ${input.chapterTitle} full explanation`,
    `${input.classLevel} ${input.subject} ${input.chapterTitle} ${input.topic || ''} tutorial how to solve`.trim(),
  ];

  const apiKey = process.env.YOUTUBE_API_KEY?.trim();
  let videos: VerifiedLessonVideo[] = [];
  let method: 'youtube_data_api_v3' | 'live_oembed_verified' = 'live_oembed_verified';

  if (apiKey && !apiKey.includes('your-youtube')) {
    videos = await searchViaYouTubeDataApiV3(apiKey, queries, input);
    if (videos.length > 0) {
      method = 'youtube_data_api_v3';
    }
  }

  if (videos.length === 0) {
    videos = await searchViaLiveOEmbedFallback(queries, input);
    method = 'live_oembed_verified';
  }

  const result: LessonVideosResult = {
    videos,
    verificationMethod: method,
    cached: false,
  };

  if (videos.length > 0) {
    videoCache.set(cacheKey, {
      expiresAt: Date.now() + CACHE_TTL_MS,
      result,
    });
  }

  return result;
}
