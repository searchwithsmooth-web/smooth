
const fs = require('fs');

const MAX_PAGES = 100;
const MAX_ATTEMPTS = 150;
const DELAY = 3000;
const agent = 'SmoothSearchBot';

const seeds = [
  'https://www.nasa.gov/',
  'https://www.isro.gov.in/',
  'https://www.wikipedia.org/',
  'https://ncert.nic.in/',
  'https://www.cbse.gov.in/',
  'https://www.khanacademy.org/',
  'https://www.w3.org/',
  'https://www.python.org/',
  'https://nodejs.org/',
  'https://www.gnu.org/'
];

const allowed = new Set(
  seeds.map(url => new URL(url).origin)
);

const queue = [...seeds];
const visited = new Set();
const pages = [];
const permissions = new Map();

const delay = ms =>
  new Promise(resolve => setTimeout(resolve, ms));

async function request(url) {
  await delay(DELAY);

  return fetch(url, {
    headers: {'User-Agent': agent},
    signal: AbortSignal.timeout(15000),
    redirect: 'error'
  });
}

async function canCrawl(url) {
  const origin = new URL(url).origin;

  if (permissions.has(origin)) {
    return permissions.get(origin);
  }

  let permitted = false;

  try {
    const response = await request(
      origin + '/robots.txt'
    );

    if (response.status === 404) {
      permitted = true;
    } else if (response.ok) {
      const rules = await response.text();

      permitted =
        !/^\s*Disallow\s*:\s*[^#\s]/im.test(rules) &&
        !/^\s*Crawl-delay\s*:/im.test(rules);
    }
  } catch {}

  permissions.set(origin, permitted);
  return permitted;
}

function clean(text) {
  return text
    .replace(/<[^>]*>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

async function crawl() {
  while (
    queue.length &&
    pages.length < MAX_PAGES &&
    visited.size < MAX_ATTEMPTS
  ) {
    const url = queue.shift();

    if (visited.has(url)) continue;
    visited.add(url);

    try {
      if (!(await canCrawl(url))) continue;

      const response = await request(url);

      if (!response.ok) continue;

      if (!response.headers.get('content-type')
        ?.includes('text/html')) continue;

      const html = await response.text();

      if (html.length > 2000000) continue;

      const robotsHeader =
        response.headers.get('x-robots-tag') || '';

      if (/\b(noindex|none)\b/i.test(robotsHeader))
        continue;

      if (/<meta\b[^>]*\b(noindex|none)\b[^>]*>/i.test(html))
        continue;

      const title = clean(
        html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)
        ?.[1] || new URL(url).hostname
      );

      const description = clean(
        html.match(/<meta\s+name=["']description["']\s+content=["']([^"']*)/i)
        ?.[1] || title
      );

      const bodyText = clean(
        (html.match(/<body\b[^>]*>([\s\S]*?)<\/body>/i)
        ?.[1] || '')
        .replace(
          /<(script|style|noscript|nav|footer|header)\b[^>]*>[\s\S]*?<\/\1\s*>/gi,
          ' '
        )
      ).slice(0, 15000);

      pages.push({
        title,
        url,
        description,
        content: bodyText
      });

      fs.writeFileSync(
        __dirname + '/search-index.tmp',
        JSON.stringify(pages, null, 2)
      );

      fs.renameSync(
        __dirname + '/search-index.tmp',
        __dirname + '/search-index.json'
      );

      console.log('Indexed:', pages.length, title);

      if (/\bnofollow\b/i.test(robotsHeader))
        continue;

      if (/<meta\b[^>]*\bnofollow\b[^>]*>/i.test(html))
        continue;

      const links = html.matchAll(
        /<a\b[^>]*href=["']([^"']+)["'][^>]*>/gi
      );

      for (const match of links) {
        if (queue.length >= 500) break;
        if (/\bnofollow\b/i.test(match[0])) continue;

        try {
          const link = new URL(match[1], url);
          link.hash = '';

          if (!allowed.has(link.origin)) continue;
          if (link.username || link.password) continue;
          if (link.search) continue;

          if (/\.(pdf|jpg|png|zip|mp4|exe|svg)$/i
            .test(link.pathname)) continue;

          if (/login|logout|signup|register|account|checkout|delete/i
            .test(link.pathname)) continue;

          if (!visited.has(link.href) &&
              !queue.includes(link.href)) {
            queue.push(link.href);
          }
        } catch {}
      }

    } catch {
      console.log('Skipped:', url);
    }
  }

  console.log('Indexed pages:', pages.length);
}

crawl();
