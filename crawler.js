const fs = require('fs');
const path = require('path');
const cheerio = require('cheerio');
const robotsParser = require('robots-parser');

const MAX_PAGES = 10000;
const MAX_ATTEMPTS = 15000;
const MAX_PER_SITE = 30;
const DELAY = 3000;
const AGENT = 'SmoothSearchBot';

const INDEX = path.join(
  process.env.RAILWAY_VOLUME_MOUNT_PATH || __dirname,
  'search-index-v3.json'
);


const seeds = [
  "https://www.india.gov.in/",
  "https://www.mygov.in/",
  "https://www.uidai.gov.in/",
  "https://www.cbse.gov.in/",
  "https://ncert.nic.in/",
  "https://www.nta.ac.in/",
  "https://www.isro.gov.in/",
  "https://www.nasa.gov/",
  "https://www.esa.int/",
  "https://www.noaa.gov/",
  "https://www.usgs.gov/",
  "https://www.who.int/",
  "https://www.unicef.org/",
  "https://www.un.org/",
  "https://www.worldbank.org/",
  "https://www.imf.org/",
  "https://www.rbi.org.in/",
  "https://www.sebi.gov.in/",
  "https://www.ugc.gov.in/",
  "https://www.aicte-india.org/",
  "https://www.ignou.ac.in/",
  "https://swayam.gov.in/",
  "https://nptel.ac.in/",
  "https://www.khanacademy.org/",
  "https://www.britannica.com/",
  "https://en.wikipedia.org/",
  "https://hi.wikipedia.org/",
  "https://www.wikidata.org/",
  "https://www.wiktionary.org/",
  "https://www.gutenberg.org/",
  "https://www.openstax.org/",
  "https://ocw.mit.edu/",
  "https://www.edx.org/",
  "https://www.coursera.org/",
  "https://www.freecodecamp.org/",
  "https://developer.mozilla.org/",
  "https://docs.python.org/",
  "https://nodejs.org/",
  "https://www.w3.org/",
  "https://www.rust-lang.org/",
  "https://go.dev/",
  "https://kotlinlang.org/",
  "https://developer.android.com/",
  "https://react.dev/",
  "https://vuejs.org/",
  "https://angular.dev/",
  "https://www.typescriptlang.org/",
  "https://github.com/",
  "https://gitlab.com/",
  "https://stackoverflow.com/",
  "https://www.kernel.org/",
  "https://www.debian.org/",
  "https://ubuntu.com/",
  "https://www.mozilla.org/",
  "https://www.microsoft.com/",
  "https://www.apple.com/",
  "https://www.google.com/",
  "https://www.bbc.com/",
  "https://www.reuters.com/",
  "https://apnews.com/",
  "https://www.thehindu.com/",
  "https://indianexpress.com/",
  "https://www.hindustantimes.com/",
  "https://www.ndtv.com/",
  "https://www.pib.gov.in/",
  "https://www.bcci.tv/",
  "https://www.iplt20.com/",
  "https://www.icc-cricket.com/",
  "https://www.espncricinfo.com/",
  "https://www.fifa.com/",
  "https://olympics.com/",
  "https://www.nba.com/",
  "https://www.formula1.com/",
  "https://www.minecraft.net/",
  "https://ff.garena.com/",
  "https://www.nintendo.com/",
  "https://www.playstation.com/",
  "https://www.xbox.com/",
  "https://www.amazon.in/",
  "https://www.flipkart.com/",
  "https://www.myntra.com/",
  "https://www.ajio.com/",
  "https://www.ikea.com/",
  "https://www.irctc.co.in/",
  "https://www.incredibleindia.gov.in/",
  "https://www.airindia.com/",
  "https://www.indigo.in/",
  "https://www.metmuseum.org/",
  "https://www.si.edu/",
  "https://www.nationalgeographic.com/",
  "https://www.scientificamerican.com/",
  "https://www.nature.com/",
  "https://www.science.org/",
  "https://arxiv.org/",
  "https://www.cern.ch/",
  "https://www.imd.gov.in/",
  "https://www.indiapost.gov.in/",
  "https://www.digilocker.gov.in/",
  "https://www.ox.ac.uk/",
  "https://www.cam.ac.uk/",
  "https://www.mit.edu/",
  "https://www.stanford.edu/",
  "https://www.harvard.edu/",
  "https://www.iitb.ac.in/",
  "https://www.iitd.ac.in/",
  "https://www.iitk.ac.in/",
  "https://www.iitm.ac.in/",
  "https://www.iisc.ac.in/",
  "https://www.du.ac.in/",
  "https://www.jnu.ac.in/",
  "https://www.bhu.ac.in/",
  "https://www.nit.ac.in/",
  "https://www.python.org/",
  "https://www.postgresql.org/",
  "https://www.sqlite.org/",
  "https://redis.io/",
  "https://www.docker.com/",
  "https://kubernetes.io/",
  "https://www.apache.org/",
  "https://www.gnu.org/",
  "https://www.blender.org/",
  "https://www.gimp.org/",
  "https://inkscape.org/",
  "https://www.libreoffice.org/",
  "https://www.canva.com/",
  "https://www.figma.com/",
  "https://www.adobe.com/",
  "https://www.autodesk.com/",
  "https://www.intel.com/",
  "https://www.amd.com/",
  "https://www.nvidia.com/",
  "https://www.samsung.com/",
  "https://www.sony.com/",
  "https://www.dell.com/",
  "https://www.hp.com/",
  "https://www.lenovo.com/",
  "https://www.asus.com/",
  "https://www.acer.com/",
  "https://www.logitech.com/",
  "https://www.cloudflare.com/",
  "https://www.digitalocean.com/",
  "https://railway.com/",
  "https://render.com/",
  "https://vercel.com/",
  "https://netlify.com/",
  "https://www.raspberrypi.com/",
  "https://www.arduino.cc/",
  "https://www.ted.com/",
  "https://www.ck12.org/",
  "https://www.desmos.com/",
  "https://www.geogebra.org/",
  "https://www.mathworld.wolfram.com/",
  "https://www.nationalarchives.gov.uk/",
  "https://www.loc.gov/",
  "https://www.britishmuseum.org/",
  "https://www.louvre.fr/",
  "https://www.nps.gov/",
  "https://www.wwf.org/",
  "https://www.iucn.org/",
  "https://www.fao.org/",
  "https://www.unesco.org/",
  "https://www.undp.org/",
  "https://www.ilo.org/",
  "https://www.oecd.org/",
  "https://www.wto.org/",
  "https://www.nhm.ac.uk/",
  "https://www.rsc.org/",
  "https://www.acs.org/",
  "https://www.aps.org/",
  "https://www.ieee.org/",
  "https://www.acm.org/",
  "https://www.ams.org/",
  "https://www.jaxa.jp/",
  "https://www.csiro.au/",
  "https://www.nist.gov/",
  "https://www.energy.gov/",
  "https://www.epa.gov/",
  "https://www.nhs.uk/",
  "https://medlineplus.gov/",
  "https://www.cdc.gov/",
  "https://www.mayoclinic.org/",
  "https://www.fssai.gov.in/",
  "https://www.mohfw.gov.in/",
  "https://www.education.gov.in/",
  "https://www.meity.gov.in/",
  "https://www.mca.gov.in/",
  "https://www.incometax.gov.in/",
  "https://www.gst.gov.in/",
  "https://www.ncs.gov.in/",
  "https://www.skillindia.gov.in/",
  "https://www.startupindia.gov.in/",
  "https://www.investindia.gov.in/",
  "https://www.nabard.org/",
  "https://www.sbi.co.in/",
  "https://www.nseindia.com/",
  "https://www.bseindia.com/",
  "https://www.indiaculture.gov.in/",
  "https://www.asi.nic.in/",
  "https://www.indiacode.nic.in/",
  "https://www.supremecourt.gov.in/",
  "https://www.eci.gov.in/",
  "https://www.eci.nic.in/",
  "https://www.data.gov.in/",
  "https://www.mospi.gov.in/",
  "https://www.niti.gov.in/"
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
