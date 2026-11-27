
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

const stopWords = new Set([
  'about', 'the', 'a', 'an', 'is',
  'are', 'was', 'were', 'of', 'in',
  'on', 'at', 'to', 'for', 'and',
  'what', 'who', 'how', 'why',
  'tell', 'me', 'please', 'with',
  'information', 'give', 'explain',
  'क्या', 'है', 'के', 'बारे', 'में',
  'बताओ', 'और', 'का', 'की'
]);

function normalize(text) {
  return String(text || '')
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[^\p{L}\p{M}\p{N}]+/gu, ' ')
    .trim();
}

function tokenize(text) {
  return normalize(text)
    .split(/\s+/)
    .filter(Boolean);
}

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
  } catch (error) {
    if (error.code !== 'ENOENT') {
      console.error('Index error:', error.message);
    }
  }

  return [...index.values()];
}

function search(query) {
  query = normalize(query.slice(0, 200));

  if (!query) return [];

  const words = [...new Set(
    tokenize(query).filter(
      word => !stopWords.has(word)
    )
  )];

  if (!words.length) return [];

  const phrase = words.join(' ');

  return getIndex()
    .map(site => {
      const title = normalize(site.title);
      const description = normalize(site.description);
      const content = normalize(site.content);
      const url = normalize(site.url);

      const titleWords = new Set(tokenize(title));
      const descriptionWords = new Set(
        tokenize(description)
      );
      const contentWords = new Set(tokenize(content));
      const urlWords = new Set(tokenize(url));

      let score = 0;
      let matchedWords = 0;

      for (const word of words) {
        let matched = false;

        if (titleWords.has(word)) {
          score += 20;
          matched = true;
        }

        if (descriptionWords.has(word)) {
          score += 10;
          matched = true;
        }

        if (contentWords.has(word)) {
          score += 3;
          matched = true;
        }

        if (urlWords.has(word)) {
          score += 2;
          matched = true;
        }

        if (matched) matchedWords++;
      }

      if (matchedWords !== words.length) {
        return null;
      }

      if ((' ' + title + ' ').includes(' ' + phrase + ' ')) {
        score += 50;
      }

      if ((' ' + description + ' ').includes(' ' + phrase + ' ')) {
        score += 25;
      }

      if ((' ' + content + ' ').includes(' ' + phrase + ' ')) {
        score += 10;
      }

      return {
        title: site.title,
        url: site.url,
        description: site.description,
        score
      };
    })
    .filter(Boolean)
    .sort((a, b) => b.score - a.score)
    .slice(0, 50);
}

const server = http.createServer((req, res) => {
  const url = new URL(
    req.url,
    'http://localhost'
  );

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
    console.log('SMOOTH Search Engine 4.0 is running');
    runCrawler();
  }
);
