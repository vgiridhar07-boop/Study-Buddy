import { NextRequest, NextResponse } from 'next/server';
import https from 'https';
import http from 'http';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

// Allowed official government and educational domains whitelist
const ALLOWED_DOMAIN_PATTERNS = [
  /\.gov\.in$/i,
  /\.nic\.in$/i,
  /^ncert\.nic\.in$/i,
  /^cbse\.gov\.in$/i,
  /^cbseacademic\.nic\.in$/i,
  /^cisce\.org$/i,
  /\.cisce\.org$/i,
  /^diksha\.gov\.in$/i,
  /^ebalbharati\.in$/i,
  /\.ebalbharati\.in$/i,
  /\.edu\.in$/i,
  /\.ac\.in$/i,
  /\.org\.in$/i,
  /^bie\.ap\.gov\.in$/i,
  /^bse\.ap\.gov\.in$/i,
  /^cse\.ap\.gov\.in$/i,
  /^tsbie\.cgg\.gov\.in$/i,
  /^kseab\.karnataka\.gov\.in$/i,
  /^pue\.karnataka\.gov\.in$/i,
  /^dge\.tn\.gov\.in$/i,
  /^textbookcorp\.tn\.gov\.in$/i,
  /^mahahsscboard\.in$/i,
  /^upmsp\.edu\.in$/i,
  /^biharboardonline\.bihar\.gov\.in$/i,
  /^wbchse\.wb\.gov\.in$/i,
];

function isAllowedDomain(hostname: string): boolean {
  return ALLOWED_DOMAIN_PATTERNS.some((pattern) => pattern.test(hostname));
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

// Custom HTTPS Agent to handle Indian NIC/Gov SSL certificates
const httpsAgent = new https.Agent({
  rejectUnauthorized: false,
  keepAlive: true,
  timeout: 15000,
});

const httpAgent = new http.Agent({
  keepAlive: true,
  timeout: 15000,
});

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const targetUrl = searchParams.get('url');

    if (!targetUrl) {
      return NextResponse.json({ error: 'Target URL is required' }, { status: 400 });
    }

    let parsedUrl: URL;
    try {
      parsedUrl = new URL(targetUrl);
    } catch {
      return NextResponse.json({ error: 'Invalid URL format' }, { status: 400 });
    }

    // Domain validation
    if (!isAllowedDomain(parsedUrl.hostname)) {
      return NextResponse.json(
        {
          error: 'Access denied. Only official Indian government and education portals are permitted.',
          hostname: parsedUrl.hostname,
        },
        { status: 403 }
      );
    }

    // Fetch the government webpage server-side
    const isHttps = parsedUrl.protocol === 'https:';
    const requestModule = isHttps ? https : http;
    const agent = isHttps ? httpsAgent : httpAgent;

    const proxyPromise = new Promise<{
      statusCode: number;
      headers: http.IncomingHttpHeaders;
      body: Buffer;
      redirectLocation?: string;
    }>((resolve, reject) => {
      const requestOptions: https.RequestOptions = {
        hostname: parsedUrl.hostname,
        port: parsedUrl.port || (isHttps ? 443 : 80),
        path: parsedUrl.pathname + parsedUrl.search,
        method: 'GET',
        agent,
        headers: {
          'User-Agent':
            'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36 SmartEdu/1.0',
          Accept:
            'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8',
          'Accept-Language': 'en-US,en;q=0.9',
          'Cache-Control': 'no-cache',
          Pragma: 'no-cache',
          Referer: `${parsedUrl.protocol}//${parsedUrl.hostname}/`,
        },
        timeout: 15000,
      };

      const proxyReq = requestModule.request(requestOptions, (proxyRes) => {
        // Handle redirect
        if (
          proxyRes.statusCode &&
          [301, 302, 303, 307, 308].includes(proxyRes.statusCode) &&
          proxyRes.headers.location
        ) {
          return resolve({
            statusCode: proxyRes.statusCode,
            headers: proxyRes.headers,
            body: Buffer.alloc(0),
            redirectLocation: proxyRes.headers.location,
          });
        }

        const chunks: Buffer[] = [];
        proxyRes.on('data', (chunk) => chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk)));
        proxyRes.on('end', () => {
          resolve({
            statusCode: proxyRes.statusCode || 200,
            headers: proxyRes.headers,
            body: Buffer.concat(chunks),
          });
        });
      });

      proxyReq.on('timeout', () => {
        proxyReq.destroy();
        reject(new Error(`Timeout connecting to ${parsedUrl.hostname} (15s exceeded)`));
      });

      proxyReq.on('error', (err) => {
        reject(err);
      });

      proxyReq.end();
    });

    const result = await proxyPromise;

    // Follow redirect if single hop (validate target domain first)
    if (result.redirectLocation) {
      let nextUrl = result.redirectLocation;
      if (nextUrl.startsWith('/')) {
        nextUrl = `${parsedUrl.protocol}//${parsedUrl.hostname}${nextUrl}`;
      }
      try {
        const nextParsed = new URL(nextUrl);
        if (!isAllowedDomain(nextParsed.hostname)) {
          return NextResponse.json({ error: 'Redirect target domain not permitted' }, { status: 403 });
        }
      } catch {
        return NextResponse.json({ error: 'Invalid redirect URL' }, { status: 400 });
      }
      return NextResponse.redirect(
        new URL(`/api/proxy/website?url=${encodeURIComponent(nextUrl)}`, req.url)
      );
    }

    const contentType = result.headers['content-type'] || 'text/html; charset=utf-8';

    // If response is HTML, inject <base> tag and rewrite security headers
    if (contentType.includes('text/html')) {
      let html = result.body.toString('utf-8');
      const safeHost = escapeHtml(parsedUrl.hostname);
      const safeHref = escapeHtml(`${parsedUrl.protocol}//${parsedUrl.hostname}${parsedUrl.pathname}`);
      const safeTargetUrl = escapeHtml(targetUrl);

      // Inject base tag right after <head> or at start
      const baseTag = `<base href="${safeHref}" target="_blank">\n`;
      if (html.includes('<head>')) {
        html = html.replace('<head>', `<head>\n${baseTag}`);
      } else if (html.includes('<HEAD>')) {
        html = html.replace('<HEAD>', `<HEAD>\n${baseTag}`);
      } else {
        html = baseTag + html;
      }

      // Add a lightweight injected banner letting the student know this is an official live portal
      const noticeBanner = `
<div id="smartedu-portal-banner" style="position: sticky; top: 0; left: 0; right: 0; z-index: 999999; background: #2F4858; color: #FFFFFF; padding: 6px 12px; font-family: system-ui, sans-serif; font-size: 11px; display: flex; align-items: center; justify-content: space-between; border-bottom: 2px solid #1E2229; box-shadow: 0 2px 4px rgba(0,0,0,0.1);">
  <div style="display: flex; align-items: center; gap: 8px;">
    <span style="background: #10B981; color: #FFFFFF; font-weight: bold; border-radius: 4px; padding: 2px 6px; font-size: 10px;">OFFICIAL GOVERNMENT PORTAL</span>
    <span><strong>${safeHost}</strong> (Live Proxy Stream)</span>
  </div>
  <a href="${safeTargetUrl}" target="_blank" rel="noopener noreferrer" style="color: #FBBF24; text-decoration: underline; font-weight: bold;">Open Directly in New Tab ↗</a>
</div>
`;
      if (html.includes('<body>')) {
        html = html.replace('<body>', `<body>\n${noticeBanner}`);
      } else if (html.includes('<BODY>')) {
        html = html.replace('<BODY>', `<BODY>\n${noticeBanner}`);
      }

      return new Response(html, {
        status: result.statusCode,
        headers: {
          'Content-Type': 'text/html; charset=utf-8',
          'Cache-Control': 'public, max-age=1800',
          // Explicitly omit X-Frame-Options and frame-ancestors to allow safe in-app reading
        },
      });
    }

    // If it's a direct PDF returned by the website URL, serve it cleanly
    if (contentType.includes('application/pdf')) {
      return new Response(new Uint8Array(result.body), {
        status: result.statusCode,
        headers: {
          'Content-Type': 'application/pdf',
          'Content-Disposition': `inline; filename="${parsedUrl.pathname.split('/').pop() || 'document.pdf'}"`,
          'Content-Length': result.body.byteLength.toString(),
          'Cache-Control': 'public, max-age=3600',
        },
      });
    }

    // Default passthrough for other assets
    return new Response(new Uint8Array(result.body), {
      status: result.statusCode,
      headers: {
        'Content-Type': contentType,
        'Cache-Control': 'public, max-age=3600',
      },
    });
  } catch (err: any) {
    return new Response(
      `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <title>Portal Connection Notice</title>
  <style>
    body { font-family: system-ui, sans-serif; background: #F6F5F0; color: #1E2229; padding: 2rem; display: flex; align-items: center; justify-content: center; min-height: 80vh; }
    .card { background: #FFFFFF; border: 2px solid #1E2229; border-radius: 16px; padding: 2rem; max-width: 520px; box-shadow: 4px 4px 0 #1E2229; text-align: center; }
    .badge { display: inline-block; background: #FEF3C7; color: #92400E; border: 1px solid #F59E0B; border-radius: 6px; padding: 4px 8px; font-size: 11px; font-weight: bold; margin-bottom: 12px; }
    h2 { margin: 0 0 8px 0; font-size: 18px; }
    p { font-size: 13px; color: #4B5563; line-height: 1.5; margin: 0 0 16px 0; }
    .btn { display: inline-block; background: #C9644A; color: #FFFFFF; text-decoration: none; font-weight: bold; font-size: 12px; padding: 8px 16px; border-radius: 8px; border: 1.5px solid #1E2229; box-shadow: 2px 2px 0 #1E2229; }
    .btn:hover { background: #B3553D; }
    .details { font-family: monospace; font-size: 11px; color: #9CA3AF; margin-top: 16px; }
  </style>
</head>
<body>
  <div class="card">
    <div class="badge">Government Server Restricted or Offline</div>
    <h2>Official Portal Direct Access Required</h2>
    <p>The state education portal temporarily restricted server proxy connections or timed out. You can access the official portal directly in a separate secure window.</p>
    <a href="${escapeHtml(req.nextUrl.searchParams.get('url') || '#')}" target="_blank" rel="noopener noreferrer" class="btn">Open Official Portal in New Window ↗</a>
    <div class="details">Notice: ${escapeHtml(err.message || 'Server timeout or connection refused')}</div>
  </div>
</body>
</html>`,
      {
        status: 200,
        headers: { 'Content-Type': 'text/html; charset=utf-8' },
      }
    );
  }
}
