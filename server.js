
const http = require('http');
const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');

const PORT = process.env.PORT || 8080;
const INDEX_FILE = path.join(
  process.env.RAILWAY_VOLUME_MOUNT_PATH || __dirname,
  'search-index.json'
);
const CRAWL_INTERVAL = 6 * 60 * 60 * 1000;

let index = [];
let vocabulary = new Set();
let indexTime = -1;
let crawlerRunning = false;

const websites = [
    {
    title: 'Garena Free Fire',
    url: 'https://ff.garena.com/',
    description: 'Free Fire MAX battle royale gaming official website'
  },
  {
    title: 'BCCI - Indian Cricket',
    url: 'https://www.bcci.tv/',
    description: 'Indian cricket team matches scores and news'
  },
  {
    title: 'IPL - Indian Premier League',
    url: 'https://www.iplt20.com/',
    description: 'IPL cricket matches teams schedule and scores'
  },
  {
    title: 'ICC - International Cricket Council',
    url: 'https://www.icc-cricket.com/',
    description: 'International cricket World Cup rankings and matches'
  },
  {
    title: 'ESPNcricinfo',
    url: 'https://www.espncricinfo.com/',
    description: 'Cricket live scores match results and news'
  },
  {
    title: 'Instagram',
    url: 'https://www.instagram.com/',
    description: 'Social media photos reels and videos'
  },
  {
    title: 'Facebook',
    url: 'https://www.facebook.com/',
    description: 'Social media friends photos and videos'
  },
  {
    title: 'Minecraft',
    url: 'https://www.minecraft.net/',
    description: 'Minecraft official gaming website'
  },
  {
    title: 'Amazon India',
    url: 'https://www.amazon.in/',
    description: 'Online shopping electronics mobiles and products'
  },
  {
    title: 'Flipkart',
    url: 'https://www.flipkart.com/',
    description: 'Indian online shopping website'
  },
  {
    title: 'Wikipedia',
    url: 'https://en.wikipedia.org/',
    description: 'Knowledge history science education'
  },
  {
    title: 'YouTube',
    url: 'https://www.youtube.com/',
    description: 'Videos music gaming entertainment'
  },
  {
    title: 'GitHub',
    url: 'https://github.com/',
    description: 'Coding programming software'
  },
  {
    title: 'ISRO',
    url: 'https://www.isro.gov.in/',
    description: 'Indian space research satellites'
  },
  {
    title: 'NASA',
    url: 'https://www.nasa.gov/',
    description: 'Space planets astronomy'
  },
  {
    title: 'NCERT',
    url: 'https://ncert.nic.in/',
    description: 'School textbooks education'
  },
  {
    title: 'CBSE',
    url: 'https://www.cbse.gov.in/',
    description: 'School exams results syllabus'
  }
];

const stopWords = new Set([
  'about', 'the', 'a', 'an', 'is',
  'are', 'of', 'in', 'on', 'to',
  'for', 'and', 'what', 'who',
  'how', 'why', 'tell', 'me',
  'please', 'information',
  'क्या', 'है', 'के', 'बारे',
  'में', 'बताओ', 'और', 'का', 'की'
]);

function normalize(text) {
  return String(text || '')
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[^\p{L}\p{M}\p{N}]+/gu, ' ')
    .trim();
}

function tokens(text) {
  return normalize(text)
    .split(/\s+/)
    .filter(Boolean);
}

function keywords(text) {
  return [...new Set(
    tokens(text).filter(
      word => !stopWords.has(word)
    )
  )];
}

function refreshIndex() {
  let modified = 0;

  try {
    modified = fs.statSync(INDEX_FILE).mtimeMs;
  } catch {}

  if (modified === indexTime) return;

  const unique = new Map();

  let crawled = [];

  try {
    crawled = JSON.parse(
      fs.readFileSync(INDEX_FILE, 'utf8')
    );

    if (!Array.isArray(crawled)) {
      throw new Error('Invalid index');
    }
  } catch (error) {
    if (error.code !== 'ENOENT') return;
  }

  for (const site of [...websites, ...crawled]) {
    try {
      const url = new URL(site.url);

      if (url.protocol !== 'https:' &&
          url.protocol !== 'http:') continue;

      url.hash = '';

      const key = url.href.replace(/\/$/, '');

      const old = unique.get(key);

      unique.set(key, {
        ...old,
        ...site,
        url: url.href
      });
    } catch {}
  }

  const nextVocabulary = new Set();

  index = [...unique.values()].map(site => {
    const title = normalize(site.title);
    const description = normalize(site.description);
    const content = normalize(site.content);
    const url = normalize(site.url);

    const titleWords = new Set(tokens(title));
    const descriptionWords = new Set(tokens(description));
    const contentWords = new Set(tokens(content));
    const urlWords = new Set(tokens(url));

    for (const word of [
      ...titleWords,
      ...descriptionWords,
      ...contentWords
    ]) {
      if (
        word.length >= 3 &&
        word.length <= 30 &&
        !stopWords.has(word) &&
        nextVocabulary.size < 50000
      ) {
        nextVocabulary.add(word);
      }
    }

    return {
      ...site,
      titleText: title,
      descriptionText: description,
      contentText: content,
      titleWords,
      descriptionWords,
      contentWords,
      urlWords
    };
  });

  vocabulary = nextVocabulary;
  indexTime = modified;
}

function distance(a, b) {
  let previous = Array.from(
    { length: b.length + 1 },
    (_, i) => i
  );

  for (let i = 1; i <= a.length; i++) {
    const current = [i];

    for (let j = 1; j <= b.length; j++) {
      current[j] = Math.min(
        current[j - 1] + 1,
        previous[j] + 1,
        previous[j - 1] +
          (a[i - 1] === b[j - 1] ? 0 : 1)
      );
    }

    previous = current;
  }

  return previous[b.length];
}

function correctWord(word) {
  if (
    vocabulary.has(word) ||
    word.length < 4 ||
    word.length > 25 ||
    !/^[a-z]+$/.test(word)
  ) {
    return word;
  }

  let best = word;
  let bestDistance = word.length >= 7 ? 3 : 2;
  let tied = false;

  for (const candidate of vocabulary) {
    if (
      Math.abs(candidate.length - word.length)
      >= bestDistance
    ) continue;

    const d = distance(word, candidate);

    if (d < bestDistance) {
      bestDistance = d;
      best = candidate;
      tied = false;
    } else if (d === bestDistance) {
      tied = true;
    }
  }

  return tied ? word : best;
}
// SMOOTH RANKING CACHE

let cachedRankingIndex = null;
let cachedRankingDocuments = null;
function rank(words) {

  words = [...new Set(words)];

  if (!words.length || !index.length) return [];

  const total = index.length;
  const phrase = words.join(' ');

  const k1 = 1.5;
  const b = 0.75;

  if (cachedRankingIndex !== index ||
    !cachedRankingDocuments) {

  cachedRankingDocuments = index.map(site => {

    const tokens = String(site.contentText || '')
      .toLowerCase()
      .match(/[\p{L}\p{M}\p{N}]+/gu) || [];

    const frequency = new Map();

    for (const token of tokens) {
      frequency.set(
        token,
        (frequency.get(token) || 0) + 1
      );
    }

    return {
      site,
      frequency,
      length: Math.max(tokens.length, 1)
    };

  });
  cachedRankingIndex = index;

}

const documents = cachedRankingDocuments;
  const avgLength = documents.reduce(
    (sum, doc) => sum + doc.length, 0
  ) / total;

  const stats = words.map(word => {

    const df = index.filter(site =>
      site.titleWords.has(word) ||
      site.descriptionWords.has(word) ||
      site.contentWords.has(word) ||
      site.urlWords.has(word)
    ).length;

    return {
      word,
      idf: Math.log(
        1 + (total - df + 0.5) / (df + 0.5)
      )
    };

  });

  const ranked = documents.map(doc => {

    const site = doc.site;

    let score = 0;
    let matched = 0;

    for (const { word, idf } of stats) {

      const tf = doc.frequency.get(word) || 0;

      let weight = 0;

      if (site.titleWords.has(word)) weight += 12;

      if (site.descriptionWords.has(word)) weight += 5;

      if (site.urlWords.has(word)) weight += 4;

      if (site.contentWords.has(word)) weight += 1;

      if (tf > 0) {

        weight += (tf * (k1 + 1)) /
          (tf + k1 * (
            1 - b + b * doc.length / avgLength
          ));

      }

      if (weight > 0) {
        matched++;
        score += weight * idf;
      }

    }

    const coverage = matched / words.length;

    if (coverage < 0.6) return null;

    if ((' ' + site.titleText + ' ')
      .includes(' ' + phrase + ' ')) {
      score += 35;
    }

    if ((' ' + site.descriptionText + ' ')
      .includes(' ' + phrase + ' ')) {
      score += 12;
    }

    if ((' ' + site.contentText + ' ')
      .includes(' ' + phrase + ' ')) {
      score += 2;
    }

    score *= coverage * coverage;

    return {
      title: site.title,
      url: site.url,
      description: site.description,
      score: Number(score.toFixed(2))
    };

  })
  .filter(Boolean)
  .sort((a, b) => b.score - a.score);

  const seen = new Set();

  return ranked.filter(site => {

    let key;

    try {
      const u = new URL(site.url);
      u.hash = '';
      key = u.href.replace(/\/$/, '');
    } catch {
      key = site.url;
    }

    if (seen.has(key)) return false;

    seen.add(key);
    return true;

  }).slice(0, 50);

}

function search(query) {
  refreshIndex();

  const words = keywords(query.slice(0, 200));

  const results = rank(words);

  if (results.length || !words.length) {
    return results;
  }

  const corrected = words.map(correctWord);

  if (corrected.join(' ') !== words.join(' ')) {
    return rank(corrected).map(result => ({
      ...result,
      correctedQuery: corrected.join(' ')
    }));
  }

  return [];
}

function suggestions(query) {
  refreshIndex();

  const q = normalize(query.slice(0, 100));

  if (!q) return [];

  const popular = [
    'Free Fire',
    'Free Fire MAX',
    'Free Fire India',
    'Free Fire tournament',
    'Free Fire esports',
    'Cricket',
    'Cricket live score',
    'IPL',
    'Indian Cricket Team',
    'YouTube',
    'Instagram',
    'India',
    'CBSE',
    'NCERT',
    'Artificial Intelligence',
    'Gaming',
    'Technology'
  ];

  const candidates = new Map();

  function add(value, bonus = 0) {
    const name = String(value || '').trim();
    const text = normalize(name);

    if (!text || name.length > 100) return;

    let score = 0;

    if (text === q) {
      score = 150;
    } else if (text.startsWith(q)) {
      score = 100;
    } else if (text.includes(' ' + q)) {
      score = 60;
    } else if (text.includes(q)) {
      score = 30;
    }

    if (!score) return;

    score += bonus;

    const old = candidates.get(text);

    if (!old || score > old.score) {
      candidates.set(text, { name, score });
    }
  }

  for (const item of popular) {
    add(item, 20);
  }

  for (const site of index) {
    add(site.title);
  }

  return [...candidates.values()]
    .sort((a, b) =>
      b.score - a.score ||
      a.name.length - b.name.length
    )
    .slice(0, 8)
    .map(item => item.name);
}

function json(res, data, status = 200) {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store'
  });

  res.end(JSON.stringify(data));
}

function runCrawler() {
  if (crawlerRunning) return;

  crawlerRunning = true;

  console.log('Starting SMOOTH crawler');

  const crawler = spawn(
    process.execPath,
    [path.join(__dirname, 'crawler.js')],
    { stdio: 'inherit' }
  );

  crawler.on('error', error => {
    crawlerRunning = false;
    console.error('Crawler error:', error.message);
  });

  crawler.on('exit', code => {
    crawlerRunning = false;
    refreshIndex();

    console.log('Crawler finished:', code);
    console.log('Searchable pages:', index.length);
  });
}


// Shared query processing and bounded in-memory search cache.
function cleanQuery(q) {
  return String(q || '').normalize('NFKC').slice(0,200)
    .replace(/\b(freefire|free fier)\b/gi,'Free Fire')
    .replace(/\b(vdo|vidio|vedio|vids)\b/gi,'video')
    .replace(/\b(dikhao|dikhaao|dikhaiye|dikha do|batao|bataye)\b/gi,' ')
    .replace(/दिखाओ|दिखाइए|दिखा दो|बताओ/g,' ')
    .replace(/वीडियो/g,'video').replace(/\s+/g,' ').trim();
}
const webCache = new Map(), pendingWeb = new Map();
function plain(s) { return String(s || '').replace(/<[^>]*>/g,' ').replace(/\s+/g,' ').trim(); }
function validLink(s) { try { const u = new URL(s); return ['https:','http:'].includes(u.protocol) && !u.username && !u.password; } catch { return false; } }
async function externalSearch(q) {
  const u = new URL('https://searxng-latest-gapv.onrender.com/search');
  u.search = new URLSearchParams({q,format:'json',safesearch:'2',language:/[\u0900-\u097f]/.test(q)?'hi-IN':'en-IN'});
  const r = await fetch(u,{signal:AbortSignal.timeout(12000)});
  if (!r.ok) throw new Error('External search unavailable');
  const d = await r.json();
  return (d.results || []).filter(x=>validLink(x.url)).slice(0,30).map(x=>({title:plain(x.title),url:x.url,description:plain(x.content).slice(0,700),source:'SearXNG'}));
}
async function wikiSearch(q) {
  const lang = /[\u0900-\u097f]/.test(q)?'hi':'en';
  const u = new URL(`https://${lang}.wikipedia.org/w/api.php`);
  u.search = new URLSearchParams({action:'query',generator:'search',gsrsearch:q,gsrlimit:'5',prop:'extracts|info',exintro:'1',explaintext:'1',exchars:'900',inprop:'url',format:'json'});
  const r = await fetch(u,{signal:AbortSignal.timeout(6500),headers:{'User-Agent':'SMOOTH Search/2.0 (www.smooth.linkpc.net)'}});
  if (!r.ok) return [];
  const d = await r.json();
  return Object.values(d.query?.pages || {}).sort((a,b)=>(a.index||0)-(b.index||0)).filter(x=>validLink(x.fullurl)).map(x=>({title:x.title,url:x.fullurl,description:plain(x.extract),source:'Wikipedia'}));
}
function relevance(q,x) {
  const words=keywords(q), t=new Set(tokens(x.title+' '+x.description+' '+x.url));
  return words.length ? words.filter(w=>t.has(w)).length/words.length : 0;
}
async function hybridSearch(raw) {
  const q=cleanQuery(raw); if(!q) return [];
  const key=q.toLowerCase(), old=webCache.get(key);
  if(old && old.until>Date.now()) return old.items;
  if(pendingWeb.has(key)) return pendingWeb.get(key);
  if(pendingWeb.size>=24) return search(q).filter(x=>relevance(q,x)>=0.6);
  const job=(async()=>{
    refreshIndex();
    const local=rank(keywords(q)).filter(x=>relevance(q,x)>=0.6);
    const [external,wiki]=await Promise.all([externalSearch(q).catch(()=>[]),wikiSearch(q).catch(()=>[])]);
    const seen=new Set();
    const items=[...external,...wiki.filter(x=>relevance(q,x)>=0.4),...local].filter(x=>{
      if(!validLink(x.url))return false;
      const u=new URL(x.url);u.hash='';const k=u.href.replace(/\/$/,'');
      if(seen.has(k))return false;seen.add(k);return true;
    }).slice(0,35);
    if(items.length){if(webCache.size>=200)webCache.delete(webCache.keys().next().value);webCache.set(key,{items,until:Date.now()+(external.length?300000:30000)});}
    return items;
  })();
  pendingWeb.set(key,job);
  try{return await job;}finally{pendingWeb.delete(key);}
}
function founderQuery(q) {
  const t = normalize(q);
  return /^(krish pandey|कृष पांडे|कृष पाण्डेय)$/.test(t) ||
    (/(owner|founder|creator|developer|मालिक|संस्थापक|बनाया|निर्माता|malik|banaya)/.test(t) &&
     /(smooth|स्मूथ|website|search engine|वेबसाइट|सर्च इंजन|this site|this engine)/.test(t));
}
async function answerQuery(q) {
  if (founderQuery(q)) return {
    query:q, founder:true,
    answer:'Krish Pandey is the Founder & Developer of SMOOTH.',
    sources:[], engine:'SMOOTH Answer Engine 2.0'
  };
  const items=await hybridSearch(q);
  const sources=items.filter(x=>x.description && relevance(q,x)>=0.4).sort((a,b)=>relevance(q,b)-relevance(q,a)).slice(0,8);
  const seen=new Set(), paragraphs=[];
  for(let i=0;i<sources.length;i++){
    const sentences=sources[i].description.split(/(?<=[.!?।])\s+/).filter(x=>x.length>=25);
    const chosen=sentences.filter(x=>!seen.has(normalize(x))).slice(0,2);
    chosen.forEach(x=>seen.add(normalize(x)));
    if(chosen.length)paragraphs.push(chosen.join(' ')+' ['+(i+1)+']');
  }
  return {query:q,answer:paragraphs.join('\n\n')||'Not enough relevant information. Try a more specific query or the All tab.',sources,engine:'SMOOTH Answer Engine 2.0'};
}

const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(
      req.url,
      'http://localhost'
    );

    if (req.method !== 'GET') {
      return json(res, {
        error: 'Method not allowed'
      }, 405);
    }

// SITEMAP
if (url.pathname === '/sitemap.xml') {
  const sitemap = require('fs').readFileSync(
    require('path').join(__dirname, 'sitemap.xml')
  );

  res.writeHead(200, {
    'Content-Type': 'application/xml; charset=utf-8'
  });

  return res.end(sitemap);
}

// ROBOTS TXT
if (url.pathname === '/robots.txt') {
  res.writeHead(200, {
    'Content-Type': 'text/plain; charset=utf-8'
  });

  return res.end(
    'User-agent: *\n' +
    'Allow: /\n' +
    'Disallow: /api/\n' +
    'Sitemap: https://www.smooth.linkpc.net/sitemap.xml\n'
  );
}
if (url.pathname === '/api/search') {
  return json(res, await hybridSearch(url.searchParams.get('q')));
}
if (url.pathname === '/api/answer') {
  return json(res, await answerQuery(cleanQuery(url.searchParams.get('q'))));
}
if (url.pathname === '/api/videos') {

const originalQ = (url.searchParams.get('q') || '').trim();

const q = originalQ
  .replace(/\b(vdo|vidio|vedio|vids)\b/gi, 'video')
  .replace(/\b(free fier|freefire)\b/gi, 'Free Fire')
  .replace(/\b(dikhao|dikhaao|dikhaiye|dikha do)\b/gi, '')
  .replace(/दिखाओ|दिखाइए|दिखा दो/g, '')
  .replace(/वीडियो/g, 'video')
  .replace(/\s+/g, ' ')
  .trim() || originalQ;
  if (!q) {
    return json(res, []);
  }

  const apiKey = process.env.YOUTUBE_API_KEY;

  if (!apiKey) {
    return json(res, {
      error: 'YouTube API key missing'
    }, 503);
  }

  try {

    const apiURL = new URL(
      'https://www.googleapis.com/youtube/v3/search'
    );

    apiURL.search = new URLSearchParams({
      part: 'snippet',
      q: q,
      type: 'video',
      maxResults: '20',
      order: ['relevance', 'date', 'viewCount', 'rating']
  .includes(url.searchParams.get('sort'))
  ? url.searchParams.get('sort')
  : 'relevance',
      regionCode: 'IN',
      safeSearch: 'strict',
      key: apiKey
    });

    const response = await fetch(apiURL, {
      signal: AbortSignal.timeout(15000)
    });

    if (!response.ok) {
      throw new Error('YouTube API unavailable');
    }

    let data = await response.json();

if (!data.items?.length) {
  const simplerQ = q
    .replace(/\b(videos?|clips?)$/i, '')
    .trim();

  const fallbackQ = simplerQ && simplerQ !== q
    ? simplerQ
    : originalQ;

  if (fallbackQ && fallbackQ !== q) {
    apiURL.searchParams.set('q', fallbackQ);

    const retry = await fetch(apiURL, {
      signal: AbortSignal.timeout(10000)
    });

    if (retry.ok) {
      data = await retry.json();
    }
  }
}
const videoIds = (data.items || [])
  .map(item => item.id?.videoId)
  .filter(Boolean);

const videoDetails = new Map();

if (videoIds.length) {
  const detailsURL = new URL(
    'https://www.googleapis.com/youtube/v3/videos'
  );

  detailsURL.search = new URLSearchParams({
    part: 'contentDetails,statistics',
    id: videoIds.join(','),
    key: apiKey
  });

  try {
    const detailsResponse = await fetch(detailsURL, {
      signal: AbortSignal.timeout(10000)
    });

    if (detailsResponse.ok) {
      const details = await detailsResponse.json();

      for (const item of details.items || []) {
        videoDetails.set(item.id, item);
      }
    }
  } catch (error) {
    console.warn('Video details unavailable');
  }
}
    const videos = (data.items || [])
      .filter(item => item.id?.videoId)
      .map(item => ({
        title: item.snippet.title,
        channel: item.snippet.channelTitle,
        duration: videoDetails.get(item.id.videoId)
  ?.contentDetails?.duration || null,

views: videoDetails.get(item.id.videoId)
  ?.statistics?.viewCount || null,

likes: videoDetails.get(item.id.videoId)
  ?.statistics?.likeCount || null,
        thumbnail:
          item.snippet.thumbnails?.high?.url ||
          item.snippet.thumbnails?.default?.url,
        description: item.snippet.description,
        date: item.snippet.publishedAt,
        url: 'https://www.youtube.com/watch?v=' +
          item.id.videoId
      }));

    return json(res, videos);

  } catch (error) {

    return json(res, {
      error: 'Video search unavailable'
    }, 502);

  }

}
    // LATEST NEWS FEED API

if (url.pathname === '/api/news/latest') {

  const category =
    url.searchParams.get('category') || 'top';

  const categories = {
    india: 'India',
    world: 'World',
    sports: 'Sports Cricket',
    gaming: 'Gaming Esports',
    tech: 'Technology',
    business: 'Business India'
  };

  try {

    const cheerio = require('cheerio');

    let rssURL =
      'https://news.google.com/rss?hl=en-IN&gl=IN&ceid=IN:en';

    if (Object.hasOwn(categories, category)) {

      rssURL =
        'https://news.google.com/rss/search?q=' +
        encodeURIComponent(
          categories[category] + ' when:1d'
        ) +
        '&hl=en-IN&gl=IN&ceid=IN:en';

    }

    const response = await fetch(rssURL, {
      signal: AbortSignal.timeout(15000)
    });

    if (!response.ok) {
      throw new Error('News feed unavailable');
    }

    const xml = await response.text();

    const $ = cheerio.load(xml, {
      xmlMode: true
    });

    const news = [];

    $('item').each((i, item) => {

      const title = $(item).find('title').text();
      const link = $(item).find('link').text();
      const source = $(item).find('source').text();
      const date = $(item).find('pubDate').text();

      if (!title || !link) return;

      if (!Number.isFinite(Date.parse(date))) return;

      if (Date.now() - Date.parse(date) > 86400000) return;

      news.push({
        title,
        url: link,
        source,
        date
      });

    });

    news.sort((a, b) =>
      new Date(b.date) - new Date(a.date)
    );

    return json(res, news.slice(0, 30));

  } catch (error) {

    return json(res, {
      error: 'Latest news unavailable'
    }, 502);

  }

}
if (url.pathname === '/api/news') {

  const q = cleanQuery(url.searchParams.get('q')); 

  if (!q) {
    return json(res, []);
  }

  try {

    const cheerio = require('cheerio');

    const rssURL =
      'https://news.google.com/rss/search?q=' +
      encodeURIComponent(q) +
      '&hl=en-IN&gl=IN&ceid=IN:en';

    const response = await fetch(rssURL, {
      signal: AbortSignal.timeout(15000)
    });

    if (!response.ok) {
      throw new Error('News feed unavailable');
    }

    const xml = await response.text();

    const $ = cheerio.load(xml, {
      xmlMode: true
    });

    const news = [];

    $('item').each((i, item) => {

      if (news.length >= 30) return;

      const title = $(item).find('title').text();
      const link = $(item).find('link').text();
      const source = $(item).find('source').text();
      const date = $(item).find('pubDate').text();

      if (!title || !link) return;

      news.push({
        title: title,
        url: link,
        source: source,
        date: date
      });

    });

    return json(res, news);

  } catch (error) {

    return json(res, {
      error: 'News search unavailable'
    }, 502);

  }

}
    if (url.pathname === '/api/images') {
      const q = cleanQuery(url.searchParams.get('q')).slice(0,150);

      if (!q) return json(res, []);

      const api = new URL(
        'https://commons.wikimedia.org/w/api.php'
      );

      api.search = new URLSearchParams({
        action: 'query',
        generator: 'search',
        gsrsearch: q + ' filetype:bitmap',
        gsrnamespace: '6',
        gsrlimit: '30',
        prop: 'imageinfo',
        iiprop: 'url|size|mime',
        iiurlwidth: '400',
        format: 'json'
      });

      fetch(api, {
        headers: {
          'User-Agent': 'SMOOTH-ImageSearch/1.0'
        },
        signal: AbortSignal.timeout(15000)
      })
      .then(response => {
        if (!response.ok) {
          throw new Error('Image API unavailable');
        }
        return response.json();
      })
      .then(data => {
        const images = Object.values(
          data.query?.pages || {}
        )
        .filter(page => page.imageinfo?.[0])
        .map(page => {
          const img = page.imageinfo[0];

          return {
            title: page.title.replace(/^File:/, ''),
            thumbnail: img.thumburl || img.url,
            url: img.url,
            source: img.descriptionurl,
            width: img.width,
            height: img.height
          };
        });

        json(res, images);
      })
      .catch(() => {
        json(res, {
          error: 'Image search unavailable'
        }, 502);
      });

      return;
    }
    if (url.pathname === '/api/suggest') {
      return json(
        res,
        suggestions(url.searchParams.get('q') || '')
      );
    }

    if (url.pathname === '/api/status') {
      refreshIndex();

      return json(res, {
        engine: 'SMOOTH',
        version: '2.0-hybrid',
        indexedPages: index.length,
        crawlerRunning
      });
    }

    if (
      url.pathname === '/' ||
      url.pathname === '/index.html'
    ) {
      res.writeHead(200, {
        'Content-Type': 'text/html; charset=utf-8'
      });

      return res.end(
        fs.readFileSync(
          path.join(__dirname, 'index.html')
        )
      );
    }
if (url.pathname === '/founder.png') {
  res.writeHead(200, {'Content-Type':'image/png'});
  return res.end(fs.readFileSync(path.join(__dirname,'founder.png')));
}
if (url.pathname === '/favicon.svg') {
  res.writeHead(200, {
    'Content-Type': 'image/svg+xml'
  });
  return res.end(
    fs.readFileSync(path.join(__dirname, 'favicon.svg'))
  );
}
    res.writeHead(404);
    res.end('Not found');

  } catch (error) {
    console.error(error.message);

    if (!res.headersSent) {
      json(res, {
        error: 'Internal server error'
      }, 500);
    } else {
      res.end();
    }
  }
});

server.listen(PORT, '0.0.0.0', () => {
  refreshIndex();

  console.log('SMOOTH Search Engine 6.0 is running');
  console.log('Searchable pages:', index.length);

  runCrawler();

  setInterval(runCrawler, CRAWL_INTERVAL);
});
