
const http = require('http');
const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');

const websites = [
  {
    title: 'Wikipedia',
    url: 'https://www.wikipedia.org/',
    description: 'Knowledge, history, science and education'
  },
  {
    title: 'YouTube',
    url: 'https://www.youtube.com/',
    description: 'Videos, music and gaming'
  },
  {
    title: 'GitHub',
    url: 'https://github.com/',
    description: 'Coding, programming and software'
  },
  {
    title: 'NASA',
    url: 'https://www.nasa.gov/',
    description: 'Space, planets and astronomy'
  },
  {
    title: 'ISRO',
    url: 'https://www.isro.gov.in/',
    description: 'Indian space research and satellites'
  },
  {
    title: 'NCERT',
    url: 'https://ncert.nic.in/',
    description: 'School education, textbooks and science'
  },
  {
    title: 'CBSE',
    url: 'https://www.cbse.gov.in/',
    description: 'School examinations and syllabus'
  },
  {
    title: 'Khan Academy',
    url: 'https://www.khanacademy.org/',
    description: 'Math, science and online learning'
  }
];

function getIndex() {
  const index = new Map(
    websites.map(site => [site.url, site])
  );

  try {
    const crawled = JSON.parse(
      fs.readFileSync(
        path.join(__dirname, 'search-index.json'),
        'utf8'
      )
    );

    for (const page of crawled) {
      const old = index.get(page.url);

      index.set(page.url, {
        ...page,
        description: [
          old?.description,
          page.description
        ].filter(Boolean).join(' ')
      });
    }
  } catch {}

  return [...index.values()];
}

function search(query) {
  query = query.trim().toLowerCase().slice(0, 200);

  if (!query) return [];

  const words = [...new Set(query.split(/\s+/))];

  return getIndex()
    .map(site => {
      const title = (site.title || '').toLowerCase();
      const description = (site.description || '').toLowerCase();
      const content = (site.content || '').toLowerCase();
      const url = site.url.toLowerCase();

      let score = 0;

      for (const word of words) {
        if (title.includes(word)) score += 10;
        if (description.includes(word)) score += 5;
        if (content.includes(word)) score += 2;
        if (url.includes(word)) score += 1;
      }

      if (title.includes(query)) score += 20;
      if (description.includes(query)) score += 10;
      if (content.includes(query)) score += 5;

      return {
        title: site.title,
        url: site.url,
        description: site.description,
        score
      };
    })
    .filter(site => site.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 50);
}

const server = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://localhost');

  if (url.pathname === '/api/search') {
    const query = url.searchParams.get('q') || '';
    const results = search(query);

    res.writeHead(200, {
      'Content-Type': 'application/json; charset=utf-8'
    });

    return res.end(JSON.stringify(results));
  }

  if (url.pathname === '/') {
    res.writeHead(200, {
      'Content-Type': 'text/html; charset=utf-8'
    });

    return res.end(
      fs.readFileSync(
        path.join(__dirname, 'index.html')
      )
    );
  }

  res.writeHead(404);
  res.end('Not found');
});

function runCrawler() {
  const crawler = spawn(
    process.execPath,
    [path.join(__dirname, 'crawler.js')],
    { stdio: 'inherit' }
  );

  crawler.on('error', error => {
    console.error('Crawler error:', error.message);
  });

  crawler.on('exit', code => {
    console.log('Crawler finished:', code);
  });
}

server.listen(
  process.env.PORT || 8080,
  '0.0.0.0',
  () => {
    console.log('SMOOTH Search Engine 3.0 is running');
    runCrawler();
  }
);
