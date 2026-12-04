import fs from 'fs';
import path from 'path';
import https from 'https';
import http from 'http';
import crypto from 'crypto';
import { assertOfficialGovernmentUrl, isOfficialGovernmentHost } from '@/lib/textbooks/officialPortals';
import { createAdminClient } from '@/lib/supabase/admin';

const CACHE_DIR = path.join(process.cwd(), 'data', 'govt_textbooks_cache');
const MIN_PDF_BYTES = 5 * 1024; // 5 KB minimum to reject empty/HTML error pages
const REQUEST_TIMEOUT_MS = 45_000;
const SOCKET_IDLE_TIMEOUT_MS = 20_000;
const MAX_REDIRECTS = 5;
const MAX_RETRIES = 1;

const inFlightPdfRequests = new Map<string, Promise<FetchedPdfResult>>();

const TLS_CHAIN_ERROR_CODES = new Set([
  'UNABLE_TO_VERIFY_LEAF_SIGNATURE',
  'UNABLE_TO_GET_ISSUER_CERT_LOCALLY',
  'SELF_SIGNED_CERT_IN_CHAIN',
  'DEPTH_ZERO_SELF_SIGNED_CERT',
]);

export interface CachedPdfMeta {
  cacheKey: string;
  sourceUrl: string;
  fileName: string;
  byteSize: number;
  verifiedAt: string;
  etag?: string;
}

export interface FetchedPdfResult {
  buffer: Buffer;
  sourceUrl: string;
  sourceStatus: 'live' | 'cached';
  verifiedAt: string;
  etag?: string;
}

/**
 * Validates exact %PDF- magic bytes (0x25 0x50 0x44 0x46 0x2D) and minimum size > 5 KB.
 */
export function hasValidPdfMagicBytes(buffer: Buffer): boolean {
  if (!buffer || buffer.length <= MIN_PDF_BYTES) return false;
  return (
    buffer[0] === 0x25 && // %
    buffer[1] === 0x50 && // P
    buffer[2] === 0x44 && // D
    buffer[3] === 0x46 && // F
    buffer[4] === 0x2d    // -
  );
}

function ensureCacheDir() {
  if (!fs.existsSync(CACHE_DIR)) {
    fs.mkdirSync(CACHE_DIR, { recursive: true });
  }
}

export function buildTextbookCacheKey(parts: {
  board: string;
  state: string;
  classLevel: string;
  subject: string;
  chapterKey: string;
}): string {
  const clean = (s: string) =>
    (s || 'general')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_|_$/g, '');
  return `${clean(parts.board)}/${clean(parts.state)}/${clean(parts.classLevel)}/${clean(
    parts.subject
  )}/${clean(parts.chapterKey)}.pdf`;
}

function localCachePaths(cacheKey: string) {
  const hash = crypto.createHash('sha1').update(cacheKey).digest('hex');
  return {
    pdfPath: path.join(CACHE_DIR, `${hash}.pdf`),
    metaPath: path.join(CACHE_DIR, `${hash}.json`),
  };
}

export async function readCachedOfficialPdf(cacheKey: string): Promise<FetchedPdfResult | null> {
  // 1. Check local disk cache first
  ensureCacheDir();
  const { pdfPath, metaPath } = localCachePaths(cacheKey);
  if (fs.existsSync(pdfPath) && fs.existsSync(metaPath)) {
    try {
      const buffer = fs.readFileSync(pdfPath);
      if (hasValidPdfMagicBytes(buffer)) {
        const meta = JSON.parse(fs.readFileSync(metaPath, 'utf-8')) as CachedPdfMeta;
        return {
          buffer,
          sourceUrl: meta.sourceUrl,
          sourceStatus: 'cached',
          verifiedAt: meta.verifiedAt,
          etag: meta.etag,
        };
      }
    } catch {
      // Ignore corrupt cache file
    }
  }

  // 2. Check Supabase Storage bucket `govt-textbooks` if configured
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (supabaseUrl && serviceKey && !supabaseUrl.includes('dummy') && !serviceKey.includes('dummy')) {
    try {
      const admin = createAdminClient();
      const { data, error } = await admin.storage.from('govt-textbooks').download(cacheKey);
      if (!error && data) {
        const buffer = Buffer.from(await data.arrayBuffer());
        if (hasValidPdfMagicBytes(buffer)) {
          return {
            buffer,
            sourceUrl: `supabase://govt-textbooks/${cacheKey}`,
            sourceStatus: 'cached',
            verifiedAt: new Date().toISOString(),
          };
        }
      }
    } catch {
      // Ignore storage fallback errors
    }
  }

  return null;
}

async function cacheVerifiedPdfAsync(
  cacheKey: string,
  buffer: Buffer,
  sourceUrl: string,
  etag?: string
): Promise<void> {
  try {
    ensureCacheDir();
    const { pdfPath, metaPath } = localCachePaths(cacheKey);
    const meta: CachedPdfMeta = {
      cacheKey,
      sourceUrl,
      fileName: path.basename(cacheKey),
      byteSize: buffer.byteLength,
      verifiedAt: new Date().toISOString(),
      etag,
    };
    fs.writeFileSync(pdfPath, buffer);
    fs.writeFileSync(metaPath, JSON.stringify(meta, null, 2), 'utf-8');

    // Mirror asynchronously to Supabase Storage if configured
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (supabaseUrl && serviceKey && !supabaseUrl.includes('dummy') && !serviceKey.includes('dummy')) {
      const admin = createAdminClient();
      await admin.storage.from('govt-textbooks').upload(cacheKey, buffer, {
        contentType: 'application/pdf',
        upsert: true,
      });
    }
  } catch (err) {
    console.warn('[GovtPdfFetcher] Cache write notice:', err instanceof Error ? err.message : err);
  }
}

function requestWithNodeHttp(
  url: URL,
  opts: { allowInsecureGovChain: boolean; redirectsLeft: number }
): Promise<{ statusCode: number; headers: http.IncomingHttpHeaders; buffer: Buffer; finalUrl: string }> {
  return new Promise((resolve, reject) => {
    const isHttps = url.protocol === 'https:';
    const mod = isHttps ? https : http;
    const agent = isHttps
      ? new https.Agent({
          rejectUnauthorized: !opts.allowInsecureGovChain,
          keepAlive: false,
        })
      : undefined;

    let settled = false;
    const req = mod.request(
      {
        hostname: url.hostname,
        port: url.port || (isHttps ? 443 : 80),
        path: url.pathname + url.search,
        method: 'GET',
        agent,
        headers: {
          'User-Agent':
            'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
          Accept: 'application/pdf,application/octet-stream;q=0.9,*/*;q=0.8',
          'Accept-Language': 'en-IN,en;q=0.9',
          Referer: `${url.protocol}//${url.hostname}/`,
        },
        timeout: SOCKET_IDLE_TIMEOUT_MS,
      },
      async (res) => {
        const status = res.statusCode || 0;
        const location = res.headers.location;

        if ([301, 302, 303, 307, 308].includes(status) && location) {
          res.resume();
          if (opts.redirectsLeft <= 0) {
            clearTimeout(hardTimer);
            settled = true;
            return reject(new Error('Too many HTTP redirects from government portal'));
          }
          try {
            const nextUrl = location.startsWith('http')
              ? new URL(location)
              : new URL(location, `${url.protocol}//${url.hostname}`);
            if (!isOfficialGovernmentHost(nextUrl.hostname)) {
              clearTimeout(hardTimer);
              settled = true;
              return reject(new Error(`Redirect blocked to non-official host: ${nextUrl.hostname}`));
            }
            const redirected = await requestWithNodeHttp(nextUrl, {
              allowInsecureGovChain: opts.allowInsecureGovChain,
              redirectsLeft: opts.redirectsLeft - 1,
            });
            clearTimeout(hardTimer);
            settled = true;
            return resolve(redirected);
          } catch (e) {
            clearTimeout(hardTimer);
            settled = true;
            return reject(e);
          }
        }

        const chunks: Buffer[] = [];
        res.on('data', (c) => chunks.push(Buffer.isBuffer(c) ? c : Buffer.from(c)));
        res.on('end', () => {
          clearTimeout(hardTimer);
          if (!settled) {
            settled = true;
            resolve({
              statusCode: status,
              headers: res.headers,
              buffer: Buffer.concat(chunks),
              finalUrl: url.toString(),
            });
          }
        });
      }
    );

    const hardTimer = setTimeout(() => {
      if (!settled) {
        settled = true;
        req.destroy(new Error(`Download exceeded ${REQUEST_TIMEOUT_MS}ms fetching ${url.hostname}`));
      }
    }, REQUEST_TIMEOUT_MS);

    req.on('timeout', () => {
      clearTimeout(hardTimer);
      if (!settled) {
        settled = true;
        req.destroy(new Error(`Socket idle timeout (${SOCKET_IDLE_TIMEOUT_MS}ms) fetching ${url.hostname}`));
      }
    });
    req.on('error', (err) => {
      clearTimeout(hardTimer);
      if (!settled) {
        settled = true;
        reject(err);
      }
    });
    req.end();
  });
}

/**
 * Fetches a verified official government PDF with cache-first lookup, in-flight deduplication,
 * strict allowlist enforcement, scoped TLS chain fallback, redirect handling, and %PDF- validation.
 */
export async function fetchVerifiedGovernmentPdf(
  rawUrl: string,
  cacheKey?: string,
  options?: { bypassCache?: boolean }
): Promise<FetchedPdfResult> {
  const parsedUrl = assertOfficialGovernmentUrl(rawUrl);

  // Fast-path: return verified cached mirror immediately unless bypassCache is set
  if (cacheKey && !options?.bypassCache) {
    const cached = await readCachedOfficialPdf(cacheKey);
    if (cached) {
      return cached;
    }
  }

  const dedupeKey = `${parsedUrl.toString()}::${cacheKey || ''}`;
  const existing = inFlightPdfRequests.get(dedupeKey);
  if (existing) {
    return existing;
  }

  const promise = (async (): Promise<FetchedPdfResult> => {

  let lastError: Error | null = null;
  for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
    try {
      let res;
      try {
        // Attempt with standard TLS verification first
        res = await requestWithNodeHttp(parsedUrl, {
          allowInsecureGovChain: false,
          redirectsLeft: MAX_REDIRECTS,
        });
      } catch (tlsErr: any) {
        const code = tlsErr?.code || '';
        const host = parsedUrl.hostname.toLowerCase();
        // Scoped TLS intermediate-chain fallback strictly for verified .gov.in / .nic.in hosts
        if (
          (TLS_CHAIN_ERROR_CODES.has(code) || String(tlsErr?.message).includes('certificate')) &&
          (host.endsWith('.gov.in') || host.endsWith('.nic.in'))
        ) {
          res = await requestWithNodeHttp(parsedUrl, {
            allowInsecureGovChain: true,
            redirectsLeft: MAX_REDIRECTS,
          });
        } else {
          throw tlsErr;
        }
      }

      if (res.statusCode < 200 || res.statusCode >= 300) {
        const err = new Error(`Portal returned HTTP ${res.statusCode} for ${parsedUrl.hostname}`);
        if (res.statusCode >= 500 && attempt < MAX_RETRIES) {
          lastError = err;
          await new Promise((r) => setTimeout(r, 400 * Math.pow(2, attempt)));
          continue;
        }
        throw err;
      }

      if (!hasValidPdfMagicBytes(res.buffer)) {
        throw new Error(
          `Portal ${parsedUrl.hostname} returned non-PDF content (${res.headers['content-type'] || 'unknown'}, ${res.buffer.length} bytes)`
        );
      }

      const etag = typeof res.headers.etag === 'string' ? res.headers.etag : undefined;
      if (cacheKey) {
        void cacheVerifiedPdfAsync(cacheKey, res.buffer, res.finalUrl, etag);
      }

      return {
        buffer: res.buffer,
        sourceUrl: res.finalUrl,
        sourceStatus: 'live',
        verifiedAt: new Date().toISOString(),
        etag,
      };
    } catch (err: any) {
      lastError = err instanceof Error ? err : new Error(String(err));
      const isTransient =
        lastError.message.includes('ECONNRESET') ||
        lastError.message.includes('ETIMEDOUT') ||
        lastError.message.includes('Timeout');
      if (isTransient && attempt < MAX_RETRIES) {
        await new Promise((r) => setTimeout(r, 400 * Math.pow(2, attempt)));
        continue;
      }
      break;
    }
  }

  // Fallback to cached verified mirror if live portal failed
  if (cacheKey) {
    const cached = await readCachedOfficialPdf(cacheKey);
    if (cached) {
      return cached;
    }
  }

  throw lastError || new Error(`Unable to fetch valid PDF from ${parsedUrl.hostname}`);
  })();

  inFlightPdfRequests.set(dedupeKey, promise);
  try {
    return await promise;
  } finally {
    inFlightPdfRequests.delete(dedupeKey);
  }
}
