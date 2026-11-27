
const fs = require('fs');
const path = require('path');

const MAX_PAGES = 1000;
const MAX_ATTEMPTS = 1800;
const MAX_PER_SITE = 100;
const DELAY = 3000;
const AGENT = 'SmoothSearchBot';

const INDEX = path.join(__dirname, 'search-index.json');

const seeds = [
  'https://en.wikipedia.org/wiki/India',
  'https://en.wikipedia.org/wiki/Cricket',
  'https://en.wikipedia.org/wiki/Indian_Premier_League',
  'https://en.wikipedia.org/wiki/Capacitor',
  'https://en.wikipedia.org/wiki/YouTube',
  'https://en.wikipedia.org/wiki/Video_game',
  'https://en.wikipedia.org/wiki/Bollywood',
  'https://en.wikipedia.org/wiki/Education_in_India',
  'https://hi.wikipedia.org/',
  'https://www.bcci.tv/',
  'https://www.iplt20.com/',
  'https://www.icc-cricket.com/',
  'https://www.ncert.nic.in/',
  'https://www.cbse.gov.in/',
  'https://www.nta.ac.in/',
  'https://www.india.gov.in/',
  'https://www.mygov.in/',
  'https://www.myscheme.gov.in/',
  'https://upsc.gov.in/',
  'https://ssc.gov.in/',
  'https://mausam.imd.gov.in/',
  'https://www.isro.gov.in/',
  'https://www.nasa.gov/',
  'https://www.python.org/',
  'https://nodejs.org/',
  'https://ff.garena.com/',
  'https://www.gadgets360.com/',
  'https://www.91mobiles.com/',
  'https://www.pib.gov.in/'
];

const allowed = new Set(
  seeds.map(url => new URL(url).origin)
);

const pages = new Map();
const visited = new Set();
const queued = new Set();
const queues = new Map();
const permissions = new Map();
const siteCounts = new Map();

try {
  const saved = JSON.parse(
    fs.readFileSync(INDEX, 'utf8')
  );

  if (Array.isArray(saved)) {
    for (const page of saved) {
      if (page.url && page.title) {
        pages.set(page.url, page);
      }
    }
  }
} catch {
  console.log('Starting a new index');
}

function enqueue(value) {
  try {
    const url = new URL(value);
    url.hash = '';

    if (!allowed.has(url.origin)) return;
    if (url.search) return;

    if (/\.(pdf|jpg|png|gif|zip|mp4|svg|css|js|webp)$/i.test(url.pathname)) return;

    if (/login|signup|logout|register|Special:|Talk:|File:|action=/i.test(url.pathname)) return;

    const key = url.href;

    if (visited.has(key) || queued.has(key)) return;

    if (!queues.has(url.origin)) {
      queues.set(url.origin, []);
    }

    const queue = queues.get(url.origin);

    if (queue.length >= 250) return;

    queue.push(key);
    queued.add(key);
  } catch {}
}

for (const url of seeds) enqueue(url);

for (const url of pages.keys()) enqueue(url);

const sleep = ms =>
  new Promise(resolve => setTimeout(resolve, ms));

async function request(url) {
  await sleep(DELAY);

  return fetch(url, {
    headers: {
      'User-Agent': AGENT
    },
    redirect: 'error',
    signal: AbortSignal.timeout(15000)
  });
}

async function readLimited(response, limit) {
  if (!response.body) return '';

  const reader = response.body.getReader();
  const chunks = [];
  let size = 0;

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      const remaining = limit - size;
      const chunk = value.subarray(0, remaining);

      chunks.push(Buffer.from(chunk));
      size += chunk.length;

      if (size >= limit) break;
    }
  } finally {
    await reader.cancel().catch(() => {});
  }

  return Buffer.concat(chunks).toString('utf8');
}

async function canCrawl(origin) {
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
      const robots = await readLimited(
        response, 500000
      );

      permitted =
        !/^\s*Disallow:\s*[^#\s]/im.test(robots) &&
        !/^\s*Crawl-delay:/im.test(robots);
    }
  } catch {}

  permissions.set(origin, permitted);
  return permitted;
}

function clean(html) {
  return html
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

function saveIndex() {
  fs.writeFileSync(
    INDEX + '.tmp',
    JSON.stringify([...pages.values()])
  );

  fs.renameSync(INDEX + '.tmp', INDEX);
}

async function indexPage(url) {
  visited.add(url);

  const origin = new URL(url).origin;

  if (!(await canCrawl(origin))) {
    queues.set(origin, []);
    return;
  }

  try {
    const response = await request(url);

    if (!response.ok) return;

    const type =
      response.headers.get('content-type') || '';

    if (!type.includes('text/html')) return;

    const html = await readLimited(
      response, 2000000
    );

    const directives = [
      response.headers.get('x-robots-tag') || '',
      ...(html.match(/<meta\b[^>]*(?:robots|SmoothSearchBot)[^>]*>/gi) || [])
    ].join(' ');

    const noindex = /\b(noindex|none)\b/i.test(directives);
    const nofollow = /\b(nofollow|none)\b/i.test(directives);

    if (noindex && pages.delete(url)) {
      saveIndex();
    }

    const title = clean(
      html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] || ''
    );

    const content = clean(
      html.replace(
        /<(script|style|nav|footer|header|noscript)\b[^>]*>[\s\S]*?<\/\1>/gi,
        ' '
      )
    ).slice(0, 15000);

    if (!noindex && title && content.length > 100) {
      if (pages.has(url) || pages.size < MAX_PAGES) {
        pages.set(url, {
          title,
          url,
          description: content.slice(0, 200),
          content
        });

        saveIndex();

        console.log(
          `Indexed: ${pages.size}/${MAX_PAGES} - ${title}`
        );
      }

      siteCounts.set(
        origin,
        (siteCounts.get(origin) || 0) + 1
      );
    }

    if (!nofollow) {
      const links = html.matchAll(
        /<a\b[^>]*href\s*=\s*["']([^"']+)["'][^>]*>/gi
      );

      for (const link of links) {
        if (/rel\s*=\s*["'][^"']*nofollow/i.test(link[0])) {
          continue;
        }

        try {
          enqueue(new URL(link[1], url).href);
        } catch {}
      }
    }
  } catch (error) {
    console.log('Skipped:', url, error.message);
  }
}

async function crawl() {
  console.log('Existing pages:', pages.size);

  while (visited.size < MAX_ATTEMPTS) {
    let worked = false;

    for (const [origin, queue] of queues) {
      if (visited.size >= MAX_ATTEMPTS) break;

      if ((siteCounts.get(origin) || 0) >= MAX_PER_SITE) {
        continue;
      }

      const url = queue.shift();

      if (!url || visited.has(url)) continue;

      worked = true;
      await indexPage(url);
    }

    if (!worked) break;
  }

  saveIndex();

  console.log('Crawl complete');
  console.log('Total indexed pages:', pages.size);
}

crawl().catch(console.error);
