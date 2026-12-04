/**
 * Strict official Indian government & national education portal allowlist
 * used for textbook PDF fetching and SSRF protection.
 */
export const OFFICIAL_GOVERNMENT_DOMAINS = [
  'ncert.nic.in',
  'epathshala.nic.in',
  'diksha.gov.in',
  'ntpproductionall.blob.core.windows.net',
  'diksha-ncte.s3.ap-south-1.amazonaws.com',
  'cbse.gov.in',
  'cbseacademic.nic.in',
  'cisce.org',
  'cse.ap.gov.in',
  'scert.ap.gov.in',
  'bie.ap.gov.in',
  'bse.ap.gov.in',
  'scert.telangana.gov.in',
  'tsbie.cgg.gov.in',
  'cart.ebalbharati.in',
  'books.ebalbharati.in',
  'ebalbharati.in',
  'mahahsscboard.in',
  'textbooks.karnataka.gov.in',
  'dsert.karnataka.gov.in',
  'kseab.karnataka.gov.in',
  'pue.karnataka.gov.in',
  'samagra.kite.kerala.gov.in',
  'scert.kerala.gov.in',
  'textbookcorp.tn.gov.in',
  'dge.tn.gov.in',
  'scertdelhi.nic.in',
  'edudel.nic.in',
  'upmsp.edu.in',
  'biharboardonline.bihar.gov.in',
  'wbchse.wb.gov.in',
  'gsstb.gujarat.gov.in',
  'rajeduboard.rajasthan.gov.in',
  'mpbse.nic.in',
  'pseb.ac.in',
] as const;

const PRIVATE_IP_OR_LOCAL_RE =
  /^(localhost|127\.\d+\.\d+\.\d+|10\.\d+\.\d+\.\d+|192\.168\.\d+\.\d+|172\.(1[6-9]|2\d|3[01])\.\d+\.\d+|0\.0\.0\.0|\[?::1\]?|169\.254\.\d+\.\d+)$/i;

export function isPrivateOrLocalHost(hostname: string): boolean {
  const host = (hostname || '').toLowerCase().trim();
  if (!host) return true;
  if (PRIVATE_IP_OR_LOCAL_RE.test(host)) return true;
  if (host.endsWith('.local') || host.endsWith('.internal')) return true;
  return false;
}

export function isOfficialGovernmentHost(hostname: string): boolean {
  const host = (hostname || '').toLowerCase().trim();
  if (!host || isPrivateOrLocalHost(host)) return false;
  return OFFICIAL_GOVERNMENT_DOMAINS.some(
    (domain) => host === domain || host.endsWith(`.${domain}`)
  );
}

export function assertOfficialGovernmentUrl(rawUrl: string): URL {
  const parsed = new URL(rawUrl);
  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    throw new Error('Only HTTP/HTTPS official textbook URLs are permitted.');
  }
  if (!isOfficialGovernmentHost(parsed.hostname)) {
    throw new Error(
      `Blocked non-official domain "${parsed.hostname}". Only verified Indian government/education portals are allowed.`
    );
  }
  return parsed;
}
