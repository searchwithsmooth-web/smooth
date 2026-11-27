
const fs = require('fs');

const MAX_PAGES = 1000;
const MAX_ATTEMPTS = 1800;
const MAX_PER_SITE = 100;
const DELAY = 3000;
const AGENT = 'SmoothSearchBot';

const seeds = [
  // General knowledge and Bollywood
  'https://en.wikipedia.org/',
  'https://hi.wikipedia.org/',
  'https://www.bollywoodhungama.com/',

  // Cricket and sports
  'https://www.bcci.tv/',
  'https://www.iplt20.com/',
  'https://www.icc-cricket.com/',

  // Indian news
  'https://www.pib.gov.in/',
  'https://www.newsonair.gov.in/',
  'https://www.thehindu.com/',
  'https://indianexpress.com/',
  'https://www.ndtv.com/',

  // Education and examinations
  'https://ncert.nic.in/',
  'https://www.cbse.gov.in/',
  'https://www.nta.ac.in/',
  'https://jeemain.nta.nic.in/',
  'https://neet.nta.nic.in/',
  'https://www.khanacademy.org/',

  // Government schemes and jobs
  'https://www.india.gov.in/',
  'https://www.mygov.in/',
  'https://www.myscheme.gov.in/',
  'https://upsc.gov.in/',
  'https://ssc.gov.in/',

  // Weather
  'https://mausam.imd.gov.in/',

  // Technology and gaming
  'https://www.gadgets360.com/',
  'https://www.91mobiles.com/',
  'https://www.python.org/',
  'https://nodejs.org/',
  'https://www.w3.org/',
  'https://ff.garena.com/',

  // Science and space
  'https://www.isro.gov.in/',
  'https://www.nasa.gov/'
];

const allowed = new Set(
  seeds.map(url => new URL(url).origin)
);

const queues = new Map();
const visited = new Set();
const queued = new Set();
const permissions = new Map();
const siteCounts = new Map();
const pages = [];

for (const url of seeds) {
  const origin = new URL(url).origin;

  if (!queues.has(origin)) {
    queues.set(origin, []);
  }

  queues.get(origin).push(url);
  queued.add(url);
}

const delay = ms =>
  new Promise(resolve => setTimeout(resolve, ms));

async function request(url) {
  await delay(DELAY);

  return fetch(url, {
    headers: {
      'User-Agent': AGENT
    },
    signal: AbortSignal.timeout(15000),
    redirect: 'error'
  });
}

async function readLimited(response, limit) {
  const reader = response.body.getReader();
  const decoder = new TextDecoder();

  let size = 0;
  let text = '';

  try {
    while (true) {
      const { done, value } = await reader.read();

      if (done) break;

      size += value.byteLength;

      if (size > limit) {
        await reader.cancel();
        throw new Error('Response too large');
      }

      text += decoder.decode(value, {
        stream: true
      });
    }

    return text + decoder.decode();
  } finally {
    reader.releaseLock();
  }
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
      const rules = await readLimited(
        response,
        500000
      );

      permitted =
        !/^\s*Disallow\s*:\s*[^#\s]/im.test(rules) &&
        !/^\s*Crawl-delay\s*:/im.test(rules);
    }
  } catch {}

  permissions.set(origin, permitted);

  if (!permitted) {
    console.log('Permission skipped:', origin);
  }

  return permitted;
}

function clean(text) {
  return String(text || '')
    .replace(/<[^>]*>/g, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

function saveIndex() {
  fs.writeFileSync(
    __dirname + '/search-index.tmp',
    JSON.stringify(pages)
  );

  fs.renameSync(
    __dirname + '/search-index.tmp',
    __dirname + '/search-index.json'
  );
}

function addLinks(html, url) {
  const origin = new URL(url).origin;
  const queue = queues.get(origin);

  const links = html.matchAll(
    /<a\b[^>]*href=["']([^"']+)["'][^>]*>/gi
  );

  for (const match of links) {
    if (queue.length >= 250) break;

    if (/\bnofollow\b/i.test(match[0])) {
      continue;
    }

    try {
      const link = new URL(match[1], url);

      link.hash = '';

      if (!allowed.has(link.origin)) continue;
      if (link.origin !== origin) continue;
      if (link.username || link.password) continue;
      if (link.search) continue;

      if (/\.(pdf|jpg|jpeg|png|gif|zip|mp4|exe|svg|webp|css|js)$/i
        .test(link.pathname)) continue;

      if (/login|logout|signup|register|account|checkout|delete|cart|special:|action=/i
        .test(link.pathname)) continue;

      if (!visited.has(link.href) &&
          !queued.has(link.href)) {

        queue.push(link.href);
        queued.add(link.href);
      }
    } catch {}
  }
}

async function indexPage(url) {
  const origin = new URL(url).origin;

  visited.add(url);

  try {
    if (!(await canCrawl(url))) {
      queues.get(origin).length = 0;
      return;
    }

    const response = await request(url);

    if (!response.ok) return;

    if (!response.headers.get('content-type')
      ?.includes('text/html')) return;

    const robotsHeader =
      response.headers.get('x-robots-tag') || '';

    if (/\b(noindex|none)\b/i.test(robotsHeader)) {
      return;
    }

    const html = await readLimited(
      response,
      2000000
    );

    if (/<meta\b[^>]*\b(noindex|none)\b[^>]*>/i
      .test(html)) return;

    const title = clean(
      html.match(
        /<title[^>]*>([\s\S]*?)<\/title>/i
      )?.[1] || origin
    );

    const content = clean(
      (html.match(
        /<body\b[^>]*>([\s\S]*?)<\/body>/i
      )?.[1] || '')
      .replace(
        /<(script|style|noscript|nav|footer|header)\b[^>]*>[\s\S]*?<\/\1\s*>/gi,
        ' '
      )
    ).slice(0, 15000);

    if (content.length < 100) return;

    const description = clean(
      html.match(
        /<meta\s+name=["']description["']\s+content=["']([^"']*)/i
      )?.[1] || content.slice(0, 200)
    );

    pages.push({
      title,
      url,
      description,
      content
    });

    siteCounts.set(
      origin,
      (siteCounts.get(origin) || 0) + 1
    );

    saveIndex();

    console.log(
      'Indexed:',
      pages.length,
      '/',
      MAX_PAGES,
      title
    );

    if (/\bnofollow\b/i.test(robotsHeader)) {
      return;
    }

    if (/<meta\b[^>]*\bnofollow\b[^>]*>/i
      .test(html)) return;

    addLinks(html, url);

  } catch (error) {
    console.log('Skipped:', url, error.message);
  }
}

async function crawl() {
  console.log('SMOOTH India Crawler 5.0 started');
  console.log('Target:', MAX_PAGES, 'pages');

  while (
    pages.length < MAX_PAGES &&
    visited.size < MAX_ATTEMPTS
  ) {
    let worked = false;

    for (const [origin, queue] of queues) {
      if (pages.length >= MAX_PAGES) break;
      if (visited.size >= MAX_ATTEMPTS) break;

      if ((siteCounts.get(origin) || 0)
        >= MAX_PER_SITE) continue;

      if (!queue.length) continue;

      const url = queue.shift();

      if (visited.has(url)) continue;

      worked = true;

      await indexPage(url);
    }

    if (!worked) break;
  }

  console.log('Total indexed pages:', pages.length);
  console.log('SMOOTH India Crawler finished');
}

crawl().catch(console.error);
