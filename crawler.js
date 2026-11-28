const fs = require('fs');
const path = require('path');
const cheerio = require('cheerio');
const robotsParser = require('robots-parser');

const MAX_PAGES = 10000;
const MAX_ATTEMPTS = 15000;
const MAX_PER_SITE = 500;
const DELAY = 3000;
const AGENT = 'SmoothSearchBot';

const INDEX = path.join(
  process.env.RAILWAY_VOLUME_MOUNT_PATH || __dirname,
  'search-index.json'
);


const seeds = [

  // Education and Science
  'https://www.nasa.gov/',
  'https://www.isro.gov.in/',
  'https://ncert.nic.in/',
  'https://www.khanacademy.org/',
  'https://www.britannica.com/',
  'https://www.cbse.gov.in/',
  'https://www.nta.ac.in/',

  // Technology and Programming
  'https://developer.mozilla.org/',
  'https://docs.python.org/3/',
  'https://www.python.org/',
  'https://nodejs.org/',
  'https://nodejs.org/en/learn',
  'https://www.freecodecamp.org/news/',
  'https://github.com/',
  'https://www.gadgets360.com/',
  'https://www.91mobiles.com/',

  // Android Apps
  'https://www.apkpure.com/',
  'https://www.apkmirror.com/',
  'https://en.uptodown.com/android',
  'https://f-droid.org/',
  'https://play.google.com/store/apps',

  // Software Downloads
  'https://www.microsoft.com/',
  'https://www.mozilla.org/',
  'https://www.videolan.org/',
  'https://www.libreoffice.org/',
  'https://www.blender.org/',
  'https://www.gimp.org/',
  'https://obsproject.com/',
  'https://www.7-zip.org/',
  'https://www.audacityteam.org/',
  'https://code.visualstudio.com/',

  // PC Games
  'https://store.steampowered.com/',
  'https://store.epicgames.com/',
  'https://www.minecraft.net/',
  'https://ff.garena.com/',
  'https://www.garena.com/',
  'https://www.ea.com/',
  'https://www.ubisoft.com/',

  // Movies and Entertainment
  'https://www.netflix.com/',
  'https://www.primevideo.com/',
  'https://www.hotstar.com/',
  'https://www.sonyliv.com/',
  'https://www.zee5.com/',
  'https://www.imdb.com/',
  'https://www.justwatch.com/in',

  // Books and PDF
  'https://www.gutenberg.org/',
  'https://openstax.org/',
  'https://www.gutenberg.org/ebooks/',

  // Hindi Knowledge
  'https://hi.wikipedia.org/',
  'https://hi.wikipedia.org/wiki/भारत',
  'https://hi.wikipedia.org/wiki/विज्ञान',
  'https://hi.wikipedia.org/wiki/कंप्यूटर',
  'https://hi.wikipedia.org/wiki/कृत्रिम_बुद्धिमत्ता',
  'https://hi.wikipedia.org/wiki/गणित',

  // General Knowledge
  'https://en.wikipedia.org/wiki/India',
  'https://en.wikipedia.org/wiki/Cricket',
  'https://en.wikipedia.org/wiki/Indian_Premier_League',
  'https://en.wikipedia.org/wiki/Garena_Free_Fire',
  'https://en.wikipedia.org/wiki/Video_game',
  'https://en.wikipedia.org/wiki/Bollywood',
  'https://en.wikipedia.org/wiki/YouTube',
  'https://en.wikipedia.org/wiki/Artificial_intelligence',

  // Cricket and Sports
  'https://www.bcci.tv/',
  'https://www.iplt20.com/',
  'https://www.icc-cricket.com/',
  'https://www.espncricinfo.com/',

  // Indian Government
  'https://www.india.gov.in/',
  'https://www.mygov.in/',
  'https://www.myscheme.gov.in/',
  'https://upsc.gov.in/',
  'https://ssc.gov.in/',
  'https://pib.gov.in/',

  // News
  'https://www.ndtv.com/',
  'https://indianexpress.com/',
  'https://www.thehindu.com/'

];


const allowed = new Set(
  seeds.map(url => new URL(url).origin)
);

const pages = new Map();
const visited = new Set();
const queued = new Set();
const queues = new Map();
const robotsCache = new Map();
const siteCounts = new Map();
const lastRequest = new Map();
const blocked = new Set();

const sleep = ms =>
  new Promise(resolve => setTimeout(resolve, ms));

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
  console.log('Starting fresh index');
}

function enqueue(value) {
  try {
    const url = new URL(value);

    url.hash = '';

    if (!allowed.has(url.origin)) return;
    if (url.username || url.password) return;
    if (url.search) return;

    if (
      /\.(pdf|jpg|jpeg|png|gif|zip|mp4|svg|css|js|webp|xml)$/i
        .test(url.pathname)
    ) return;

    if (
      /login|signup|logout|register|Special:|Talk:|File:|action=/i
        .test(url.pathname)
    ) return;

    const key = url.href;

    if (visited.has(key) || queued.has(key)) return;

    if (!queues.has(url.origin)) {
      queues.set(url.origin, []);
    }

    const queue = queues.get(url.origin);

    if (queue.length >= 1000) return;

    queue.push(key);
    queued.add(key);

  } catch {}
}

for (const url of seeds) enqueue(url);
for (const url of pages.keys()) enqueue(url);

async function request(url, delay = DELAY) {
  const origin = new URL(url).origin;

  const previous = lastRequest.get(origin) || 0;

  const wait = Math.max(
    0,
    delay - (Date.now() - previous)
  );

  if (wait) await sleep(wait);

  lastRequest.set(origin, Date.now());

  return fetch(url, {
    headers: {
      'User-Agent': AGENT,
      'Accept': 'text/html,text/plain'
    },
    redirect: 'manual',
    signal: AbortSignal.timeout(15000)
  });
}

async function readLimited(response, limit) {
  if (!response.body) return '';

  const reader = response.body.getReader();
  const chunks = [];
  let size = 0;

  try {
    while (size < limit) {
      const { done, value } = await reader.read();

      if (done) break;

      const chunk = value.subarray(0, limit - size);

      chunks.push(Buffer.from(chunk));
      size += chunk.length;
    }
  } finally {
    await reader.cancel().catch(() => {});
  }

  return Buffer.concat(chunks).toString('utf8');
}

async function getRobots(origin) {
  if (robotsCache.has(origin)) {
    return robotsCache.get(origin);
  }

  let rules = null;

  try {
    const robotsURL = origin + '/robots.txt';
    const response = await request(robotsURL);

    if (response.status === 404) {
      rules = robotsParser(robotsURL, '');
    } else if (response.ok) {
      const text = await readLimited(response, 500000);

      rules = robotsParser(robotsURL, text);
    } else {
      await response.body?.cancel().catch(() => {});
    }

  } catch (error) {
    console.log('Robots unavailable:', origin);
  }

  robotsCache.set(origin, rules);

  return rules;
}

async function fetchPage(startURL) {
  let current = startURL;

  for (let i = 0; i < 5; i++) {
    const url = new URL(current);

    if (!allowed.has(url.origin)) return null;
    if (url.username || url.password) return null;
    if (blocked.has(url.origin)) return null;

    const rules = await getRobots(url.origin);

    if (!rules || rules.isAllowed(current, AGENT) === false) {
      console.log('Robots restricted:', current);
      return null;
    }

    const delay = Math.max(
      DELAY,
      (rules.getCrawlDelay(AGENT) || 0) * 1000
    );

    if (delay > 60000) {
      blocked.add(url.origin);
      return null;
    }

    const response = await request(current, delay);

    if (response.status === 429 ||
        response.status === 503) {

      blocked.add(url.origin);

      await response.body?.cancel().catch(() => {});

      console.log('Site paused:', url.origin);
      return null;
    }

    if ([301, 302, 303, 307, 308].includes(response.status)) {
      const location = response.headers.get('location');

      await response.body?.cancel().catch(() => {});

      if (!location) return null;

      const next = new URL(location, current);

      next.hash = '';

      current = next.href;
      continue;
    }

    if (!response.ok) {
      await response.body?.cancel().catch(() => {});
      return null;
    }

    const type = response.headers.get('content-type') || '';

    if (!type.includes('text/html')) {
      await response.body?.cancel().catch(() => {});
      return null;
    }

    return {
      url: current,
      response
    };
  }

  return null;
}

function clean(text) {
  return String(text || '')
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

  try {
    const result = await fetchPage(url);

    if (!result) return;

    const finalURL = result.url;
    const origin = new URL(finalURL).origin;

    const html = await readLimited(
      result.response,
      2000000
    );

    const $ = cheerio.load(html);

    const directives = [
      result.response.headers.get('x-robots-tag') || ''
    ];

    $('meta[name]').each((_, element) => {
      const name = ($(element).attr('name') || '')
        .toLowerCase();

      if (name === 'robots' ||
          name === AGENT.toLowerCase()) {
        directives.push(
          $(element).attr('content') || ''
        );
      }
    });

    const rules = directives.join(' ');

    const noindex = /\b(noindex|none)\b/i.test(rules);
    const nofollow = /\b(nofollow|none)\b/i.test(rules);

    if (noindex) {
      const removed = pages.delete(finalURL);
      const removedOriginal = pages.delete(url);

      if (removed || removedOriginal) saveIndex();
    }

    const title = clean($('title').first().text());

    const description = clean(
      $('meta[name="description"]').attr('content') ||
      $('meta[property="og:description"]').attr('content')
    );

    const links = [];

    if (!nofollow) {
      $('a[href]').each((_, element) => {
        const rel = $(element).attr('rel') || '';

        if (/\bnofollow\b/i.test(rel)) return;

        try {
          links.push(
            new URL(
              $(element).attr('href'),
              finalURL
            ).href
          );
        } catch {}
      });
    }

    $('script, style, nav, footer, header, noscript, aside')
      .remove();

    const main = $('main').first();
    const article = $('article').first();

    const content = clean(
      main.length ? main.text() :
      article.length ? article.text() :
      $('body').text()
   ).slice(0, 8000);

    if (
      !noindex &&
      title &&
      content.length > 100 &&
      (siteCounts.get(origin) || 0) < MAX_PER_SITE &&
      (pages.has(finalURL) || pages.size < MAX_PAGES)
    ) {
      pages.set(finalURL, {
        title,
        url: finalURL,
        description: (description || content).slice(0, 500),
        content
      });

      if (url !== finalURL) pages.delete(url);

      siteCounts.set(
        origin,
        (siteCounts.get(origin) || 0) + 1
      );

      saveIndex();

      console.log(
        `Indexed ${pages.size}/${MAX_PAGES}: ${title}`
      );
    }

    for (const link of links) enqueue(link);

  } catch (error) {
    console.log('Skipped:', url, error.message);
  }
}

async function crawl() {
  console.log('SMOOTH Crawler 7.0 started');
  console.log('Existing pages:', pages.size);

  while (
    visited.size < MAX_ATTEMPTS &&
    pages.size < MAX_PAGES
  ) {
    let worked = false;

    for (const [origin, queue] of queues) {
      if (visited.size >= MAX_ATTEMPTS ||
          pages.size >= MAX_PAGES) break;

      if (blocked.has(origin)) continue;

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
