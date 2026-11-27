
const http = require('http');
const fs = require('fs');

const websites = [
  { title: 'Wikipedia', url: 'https://www.wikipedia.org/', description: 'Knowledge, history, science and education' },
  { title: 'YouTube', url: 'https://www.youtube.com/', description: 'Videos, music and gaming' },
  { title: 'GitHub', url: 'https://github.com/', description: 'Coding, programming and software' },
  { title: 'NASA', url: 'https://www.nasa.gov/', description: 'Space, planets and astronomy' },
  { title: 'ISRO', url: 'https://www.isro.gov.in/', description: 'Indian space research and satellites' },
  { title: 'NCERT', url: 'https://ncert.nic.in/', description: 'School education, textbooks and science' },
  { title: 'CBSE', url: 'https://www.cbse.gov.in/', description: 'School examinations and syllabus' },
  { title: 'Khan Academy', url: 'https://www.khanacademy.org/', description: 'Math, science and online learning' }
];

const server = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://localhost');

  if (url.pathname === '/api/search') {
    const query = (url.searchParams.get('q') || '').trim().toLowerCase();

    const results = query ? websites.map(site => ({
      ...site,
      score: query.split(/\s+/).reduce((score, word) =>
        score +
        (site.title.toLowerCase().includes(word) ? 5 : 0) +
        (site.description.toLowerCase().includes(word) ? 2 : 0),
      0)
    })).filter(site => site.score > 0)
       .sort((a, b) => b.score - a.score) : [];

    res.writeHead(200, {
      'Content-Type': 'application/json; charset=utf-8'
    });
    return res.end(JSON.stringify(results));
  }

  if (url.pathname === '/') {
    res.writeHead(200, {
      'Content-Type': 'text/html; charset=utf-8'
    });
    return res.end(fs.readFileSync(__dirname + '/index.html'));
  }

  res.writeHead(404);
  res.end('Not found');
});

server.listen(process.env.PORT || 8080, '0.0.0.0', () => {
  console.log('SMOOTH Search Engine is running');
});
