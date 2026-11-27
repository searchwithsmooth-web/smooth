
const fs = require('fs');

const seeds = [
  'https://www.nasa.gov/',
  'https://www.isro.gov.in/',
  'https://www.wikipedia.org/',
  'https://ncert.nic.in/',
  'https://www.cbse.gov.in/',
  'https://www.khanacademy.org/'
];

const agent = 'SmoothSearchBot';
const delay = ms => new Promise(r => setTimeout(r, ms));

async function crawl() {
  const pages = [];

  for (const url of seeds) {
    try {
      const robots = await fetch(
        new URL('/robots.txt', url),
        {
          headers: {'User-Agent': agent},
          signal: AbortSignal.timeout(10000),
          redirect: 'error'
        }
      );

      if (robots.status !== 404) {
        if (!robots.ok) continue;
        const rules = await robots.text();

        // Conservative policy: skip sites with restrictions.
        if (/^\s*Disallow\s*:\s*\S/im.test(rules)) continue;
        if (/^\s*Crawl-delay\s*:/im.test(rules)) continue;
      }

      await delay(3000);

      const response = await fetch(url, {
        headers: {'User-Agent': agent},
        signal: AbortSignal.timeout(15000),
        redirect: 'error'
      });

      if (!response.ok) continue;
      if (!response.headers.get('content-type')
          ?.includes('text/html')) continue;

      const html = await response.text();

      const title = html.match(
        /<title[^>]*>([\s\S]*?)<\/title>/i
      )?.[1]?.trim() || new URL(url).hostname;

      const description = html.match(
        /<meta\s+name=["']description["']\s+content=["']([^"']*)/i
      )?.[1] || title;

      pages.push({
        title,
        url,
        description
      });

      console.log('Indexed:', title);

    } catch (error) {
      console.log('Skipped:', url);
    }

    await delay(3000);
  }

  if (pages.length) {
    fs.writeFileSync(
      __dirname + '/search-index.json',
      JSON.stringify(pages, null, 2)
    );
  }

  console.log('Indexed pages:', pages.length);
}

crawl();
