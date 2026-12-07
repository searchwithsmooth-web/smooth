
const http = require('http');
const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');

const PORT = process.env.PORT || 8080;
const INDEX_FILE = path.join(
  process.env.RAILWAY_VOLUME_MOUNT_PATH || __dirname,
  'search-index-v3.json'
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

websites.push(...[{"title": "INDIA", "url": "https://www.india.gov.in/", "description": "Website www.india.gov.in"}, {"title": "MYGOV", "url": "https://www.mygov.in/", "description": "Website www.mygov.in"}, {"title": "UIDAI", "url": "https://www.uidai.gov.in/", "description": "Website www.uidai.gov.in"}, {"title": "CBSE", "url": "https://www.cbse.gov.in/", "description": "Website www.cbse.gov.in"}, {"title": "NCERT", "url": "https://ncert.nic.in/", "description": "Website ncert.nic.in"}, {"title": "NTA", "url": "https://www.nta.ac.in/", "description": "Website www.nta.ac.in"}, {"title": "ISRO", "url": "https://www.isro.gov.in/", "description": "Website www.isro.gov.in"}, {"title": "NASA", "url": "https://www.nasa.gov/", "description": "Website www.nasa.gov"}, {"title": "ESA", "url": "https://www.esa.int/", "description": "Website www.esa.int"}, {"title": "NOAA", "url": "https://www.noaa.gov/", "description": "Website www.noaa.gov"}, {"title": "USGS", "url": "https://www.usgs.gov/", "description": "Website www.usgs.gov"}, {"title": "WHO", "url": "https://www.who.int/", "description": "Website www.who.int"}, {"title": "UNICEF", "url": "https://www.unicef.org/", "description": "Website www.unicef.org"}, {"title": "UN", "url": "https://www.un.org/", "description": "Website www.un.org"}, {"title": "WORLDBANK", "url": "https://www.worldbank.org/", "description": "Website www.worldbank.org"}, {"title": "IMF", "url": "https://www.imf.org/", "description": "Website www.imf.org"}, {"title": "RBI", "url": "https://www.rbi.org.in/", "description": "Website www.rbi.org.in"}, {"title": "SEBI", "url": "https://www.sebi.gov.in/", "description": "Website www.sebi.gov.in"}, {"title": "UGC", "url": "https://www.ugc.gov.in/", "description": "Website www.ugc.gov.in"}, {"title": "AICTE INDIA", "url": "https://www.aicte-india.org/", "description": "Website www.aicte-india.org"}, {"title": "IGNOU", "url": "https://www.ignou.ac.in/", "description": "Website www.ignou.ac.in"}, {"title": "SWAYAM", "url": "https://swayam.gov.in/", "description": "Website swayam.gov.in"}, {"title": "NPTEL", "url": "https://nptel.ac.in/", "description": "Website nptel.ac.in"}, {"title": "KHANACADEMY", "url": "https://www.khanacademy.org/", "description": "Website www.khanacademy.org"}, {"title": "BRITANNICA", "url": "https://www.britannica.com/", "description": "Website www.britannica.com"}, {"title": "EN", "url": "https://en.wikipedia.org/", "description": "Website en.wikipedia.org"}, {"title": "HI", "url": "https://hi.wikipedia.org/", "description": "Website hi.wikipedia.org"}, {"title": "WIKIDATA", "url": "https://www.wikidata.org/", "description": "Website www.wikidata.org"}, {"title": "WIKTIONARY", "url": "https://www.wiktionary.org/", "description": "Website www.wiktionary.org"}, {"title": "GUTENBERG", "url": "https://www.gutenberg.org/", "description": "Website www.gutenberg.org"}, {"title": "OPENSTAX", "url": "https://www.openstax.org/", "description": "Website www.openstax.org"}, {"title": "OCW", "url": "https://ocw.mit.edu/", "description": "Website ocw.mit.edu"}, {"title": "EDX", "url": "https://www.edx.org/", "description": "Website www.edx.org"}, {"title": "COURSERA", "url": "https://www.coursera.org/", "description": "Website www.coursera.org"}, {"title": "FREECODECAMP", "url": "https://www.freecodecamp.org/", "description": "Website www.freecodecamp.org"}, {"title": "DEVELOPER", "url": "https://developer.mozilla.org/", "description": "Website developer.mozilla.org"}, {"title": "DOCS", "url": "https://docs.python.org/", "description": "Website docs.python.org"}, {"title": "NODEJS", "url": "https://nodejs.org/", "description": "Website nodejs.org"}, {"title": "W3", "url": "https://www.w3.org/", "description": "Website www.w3.org"}, {"title": "RUST LANG", "url": "https://www.rust-lang.org/", "description": "Website www.rust-lang.org"}, {"title": "GO", "url": "https://go.dev/", "description": "Website go.dev"}, {"title": "KOTLINLANG", "url": "https://kotlinlang.org/", "description": "Website kotlinlang.org"}, {"title": "DEVELOPER", "url": "https://developer.android.com/", "description": "Website developer.android.com"}, {"title": "REACT", "url": "https://react.dev/", "description": "Website react.dev"}, {"title": "VUEJS", "url": "https://vuejs.org/", "description": "Website vuejs.org"}, {"title": "ANGULAR", "url": "https://angular.dev/", "description": "Website angular.dev"}, {"title": "TYPESCRIPTLANG", "url": "https://www.typescriptlang.org/", "description": "Website www.typescriptlang.org"}, {"title": "GITHUB", "url": "https://github.com/", "description": "Website github.com"}, {"title": "GITLAB", "url": "https://gitlab.com/", "description": "Website gitlab.com"}, {"title": "STACKOVERFLOW", "url": "https://stackoverflow.com/", "description": "Website stackoverflow.com"}, {"title": "KERNEL", "url": "https://www.kernel.org/", "description": "Website www.kernel.org"}, {"title": "DEBIAN", "url": "https://www.debian.org/", "description": "Website www.debian.org"}, {"title": "UBUNTU", "url": "https://ubuntu.com/", "description": "Website ubuntu.com"}, {"title": "MOZILLA", "url": "https://www.mozilla.org/", "description": "Website www.mozilla.org"}, {"title": "MICROSOFT", "url": "https://www.microsoft.com/", "description": "Website www.microsoft.com"}, {"title": "APPLE", "url": "https://www.apple.com/", "description": "Website www.apple.com"}, {"title": "GOOGLE", "url": "https://www.google.com/", "description": "Website www.google.com"}, {"title": "BBC", "url": "https://www.bbc.com/", "description": "Website www.bbc.com"}, {"title": "REUTERS", "url": "https://www.reuters.com/", "description": "Website www.reuters.com"}, {"title": "APNEWS", "url": "https://apnews.com/", "description": "Website apnews.com"}, {"title": "THEHINDU", "url": "https://www.thehindu.com/", "description": "Website www.thehindu.com"}, {"title": "INDIANEXPRESS", "url": "https://indianexpress.com/", "description": "Website indianexpress.com"}, {"title": "HINDUSTANTIMES", "url": "https://www.hindustantimes.com/", "description": "Website www.hindustantimes.com"}, {"title": "NDTV", "url": "https://www.ndtv.com/", "description": "Website www.ndtv.com"}, {"title": "PIB", "url": "https://www.pib.gov.in/", "description": "Website www.pib.gov.in"}, {"title": "BCCI", "url": "https://www.bcci.tv/", "description": "Website www.bcci.tv"}, {"title": "IPLT20", "url": "https://www.iplt20.com/", "description": "Website www.iplt20.com"}, {"title": "ICC CRICKET", "url": "https://www.icc-cricket.com/", "description": "Website www.icc-cricket.com"}, {"title": "ESPNCRICINFO", "url": "https://www.espncricinfo.com/", "description": "Website www.espncricinfo.com"}, {"title": "FIFA", "url": "https://www.fifa.com/", "description": "Website www.fifa.com"}, {"title": "OLYMPICS", "url": "https://olympics.com/", "description": "Website olympics.com"}, {"title": "NBA", "url": "https://www.nba.com/", "description": "Website www.nba.com"}, {"title": "FORMULA1", "url": "https://www.formula1.com/", "description": "Website www.formula1.com"}, {"title": "MINECRAFT", "url": "https://www.minecraft.net/", "description": "Website www.minecraft.net"}, {"title": "FF", "url": "https://ff.garena.com/", "description": "Website ff.garena.com"}, {"title": "NINTENDO", "url": "https://www.nintendo.com/", "description": "Website www.nintendo.com"}, {"title": "PLAYSTATION", "url": "https://www.playstation.com/", "description": "Website www.playstation.com"}, {"title": "XBOX", "url": "https://www.xbox.com/", "description": "Website www.xbox.com"}, {"title": "AMAZON", "url": "https://www.amazon.in/", "description": "Website www.amazon.in"}, {"title": "FLIPKART", "url": "https://www.flipkart.com/", "description": "Website www.flipkart.com"}, {"title": "MYNTRA", "url": "https://www.myntra.com/", "description": "Website www.myntra.com"}, {"title": "AJIO", "url": "https://www.ajio.com/", "description": "Website www.ajio.com"}, {"title": "IKEA", "url": "https://www.ikea.com/", "description": "Website www.ikea.com"}, {"title": "IRCTC", "url": "https://www.irctc.co.in/", "description": "Website www.irctc.co.in"}, {"title": "INCREDIBLEINDIA", "url": "https://www.incredibleindia.gov.in/", "description": "Website www.incredibleindia.gov.in"}, {"title": "AIRINDIA", "url": "https://www.airindia.com/", "description": "Website www.airindia.com"}, {"title": "INDIGO", "url": "https://www.indigo.in/", "description": "Website www.indigo.in"}, {"title": "METMUSEUM", "url": "https://www.metmuseum.org/", "description": "Website www.metmuseum.org"}, {"title": "SI", "url": "https://www.si.edu/", "description": "Website www.si.edu"}, {"title": "NATIONALGEOGRAPHIC", "url": "https://www.nationalgeographic.com/", "description": "Website www.nationalgeographic.com"}, {"title": "SCIENTIFICAMERICAN", "url": "https://www.scientificamerican.com/", "description": "Website www.scientificamerican.com"}, {"title": "NATURE", "url": "https://www.nature.com/", "description": "Website www.nature.com"}, {"title": "SCIENCE", "url": "https://www.science.org/", "description": "Website www.science.org"}, {"title": "ARXIV", "url": "https://arxiv.org/", "description": "Website arxiv.org"}, {"title": "CERN", "url": "https://www.cern.ch/", "description": "Website www.cern.ch"}, {"title": "IMD", "url": "https://www.imd.gov.in/", "description": "Website www.imd.gov.in"}, {"title": "INDIAPOST", "url": "https://www.indiapost.gov.in/", "description": "Website www.indiapost.gov.in"}, {"title": "DIGILOCKER", "url": "https://www.digilocker.gov.in/", "description": "Website www.digilocker.gov.in"}, {"title": "OX", "url": "https://www.ox.ac.uk/", "description": "Website www.ox.ac.uk"}, {"title": "CAM", "url": "https://www.cam.ac.uk/", "description": "Website www.cam.ac.uk"}, {"title": "MIT", "url": "https://www.mit.edu/", "description": "Website www.mit.edu"}, {"title": "STANFORD", "url": "https://www.stanford.edu/", "description": "Website www.stanford.edu"}, {"title": "HARVARD", "url": "https://www.harvard.edu/", "description": "Website www.harvard.edu"}, {"title": "IITB", "url": "https://www.iitb.ac.in/", "description": "Website www.iitb.ac.in"}, {"title": "IITD", "url": "https://www.iitd.ac.in/", "description": "Website www.iitd.ac.in"}, {"title": "IITK", "url": "https://www.iitk.ac.in/", "description": "Website www.iitk.ac.in"}, {"title": "IITM", "url": "https://www.iitm.ac.in/", "description": "Website www.iitm.ac.in"}, {"title": "IISC", "url": "https://www.iisc.ac.in/", "description": "Website www.iisc.ac.in"}, {"title": "DU", "url": "https://www.du.ac.in/", "description": "Website www.du.ac.in"}, {"title": "JNU", "url": "https://www.jnu.ac.in/", "description": "Website www.jnu.ac.in"}, {"title": "BHU", "url": "https://www.bhu.ac.in/", "description": "Website www.bhu.ac.in"}, {"title": "NIT", "url": "https://www.nit.ac.in/", "description": "Website www.nit.ac.in"}, {"title": "PYTHON", "url": "https://www.python.org/", "description": "Website www.python.org"}, {"title": "POSTGRESQL", "url": "https://www.postgresql.org/", "description": "Website www.postgresql.org"}, {"title": "SQLITE", "url": "https://www.sqlite.org/", "description": "Website www.sqlite.org"}, {"title": "REDIS", "url": "https://redis.io/", "description": "Website redis.io"}, {"title": "DOCKER", "url": "https://www.docker.com/", "description": "Website www.docker.com"}, {"title": "KUBERNETES", "url": "https://kubernetes.io/", "description": "Website kubernetes.io"}, {"title": "APACHE", "url": "https://www.apache.org/", "description": "Website www.apache.org"}, {"title": "GNU", "url": "https://www.gnu.org/", "description": "Website www.gnu.org"}, {"title": "BLENDER", "url": "https://www.blender.org/", "description": "Website www.blender.org"}, {"title": "GIMP", "url": "https://www.gimp.org/", "description": "Website www.gimp.org"}, {"title": "INKSCAPE", "url": "https://inkscape.org/", "description": "Website inkscape.org"}, {"title": "LIBREOFFICE", "url": "https://www.libreoffice.org/", "description": "Website www.libreoffice.org"}, {"title": "CANVA", "url": "https://www.canva.com/", "description": "Website www.canva.com"}, {"title": "FIGMA", "url": "https://www.figma.com/", "description": "Website www.figma.com"}, {"title": "ADOBE", "url": "https://www.adobe.com/", "description": "Website www.adobe.com"}, {"title": "AUTODESK", "url": "https://www.autodesk.com/", "description": "Website www.autodesk.com"}, {"title": "INTEL", "url": "https://www.intel.com/", "description": "Website www.intel.com"}, {"title": "AMD", "url": "https://www.amd.com/", "description": "Website www.amd.com"}, {"title": "NVIDIA", "url": "https://www.nvidia.com/", "description": "Website www.nvidia.com"}, {"title": "SAMSUNG", "url": "https://www.samsung.com/", "description": "Website www.samsung.com"}, {"title": "SONY", "url": "https://www.sony.com/", "description": "Website www.sony.com"}, {"title": "DELL", "url": "https://www.dell.com/", "description": "Website www.dell.com"}, {"title": "HP", "url": "https://www.hp.com/", "description": "Website www.hp.com"}, {"title": "LENOVO", "url": "https://www.lenovo.com/", "description": "Website www.lenovo.com"}, {"title": "ASUS", "url": "https://www.asus.com/", "description": "Website www.asus.com"}, {"title": "ACER", "url": "https://www.acer.com/", "description": "Website www.acer.com"}, {"title": "LOGITECH", "url": "https://www.logitech.com/", "description": "Website www.logitech.com"}, {"title": "CLOUDFLARE", "url": "https://www.cloudflare.com/", "description": "Website www.cloudflare.com"}, {"title": "DIGITALOCEAN", "url": "https://www.digitalocean.com/", "description": "Website www.digitalocean.com"}, {"title": "RAILWAY", "url": "https://railway.com/", "description": "Website railway.com"}, {"title": "RENDER", "url": "https://render.com/", "description": "Website render.com"}, {"title": "VERCEL", "url": "https://vercel.com/", "description": "Website vercel.com"}, {"title": "NETLIFY", "url": "https://netlify.com/", "description": "Website netlify.com"}, {"title": "RASPBERRYPI", "url": "https://www.raspberrypi.com/", "description": "Website www.raspberrypi.com"}, {"title": "ARDUINO", "url": "https://www.arduino.cc/", "description": "Website www.arduino.cc"}, {"title": "TED", "url": "https://www.ted.com/", "description": "Website www.ted.com"}, {"title": "CK12", "url": "https://www.ck12.org/", "description": "Website www.ck12.org"}, {"title": "DESMOS", "url": "https://www.desmos.com/", "description": "Website www.desmos.com"}, {"title": "GEOGEBRA", "url": "https://www.geogebra.org/", "description": "Website www.geogebra.org"}, {"title": "MATHWORLD", "url": "https://www.mathworld.wolfram.com/", "description": "Website www.mathworld.wolfram.com"}, {"title": "NATIONALARCHIVES", "url": "https://www.nationalarchives.gov.uk/", "description": "Website www.nationalarchives.gov.uk"}, {"title": "LOC", "url": "https://www.loc.gov/", "description": "Website www.loc.gov"}, {"title": "BRITISHMUSEUM", "url": "https://www.britishmuseum.org/", "description": "Website www.britishmuseum.org"}, {"title": "LOUVRE", "url": "https://www.louvre.fr/", "description": "Website www.louvre.fr"}, {"title": "NPS", "url": "https://www.nps.gov/", "description": "Website www.nps.gov"}, {"title": "WWF", "url": "https://www.wwf.org/", "description": "Website www.wwf.org"}, {"title": "IUCN", "url": "https://www.iucn.org/", "description": "Website www.iucn.org"}, {"title": "FAO", "url": "https://www.fao.org/", "description": "Website www.fao.org"}, {"title": "UNESCO", "url": "https://www.unesco.org/", "description": "Website www.unesco.org"}, {"title": "UNDP", "url": "https://www.undp.org/", "description": "Website www.undp.org"}, {"title": "ILO", "url": "https://www.ilo.org/", "description": "Website www.ilo.org"}, {"title": "OECD", "url": "https://www.oecd.org/", "description": "Website www.oecd.org"}, {"title": "WTO", "url": "https://www.wto.org/", "description": "Website www.wto.org"}, {"title": "NHM", "url": "https://www.nhm.ac.uk/", "description": "Website www.nhm.ac.uk"}, {"title": "RSC", "url": "https://www.rsc.org/", "description": "Website www.rsc.org"}, {"title": "ACS", "url": "https://www.acs.org/", "description": "Website www.acs.org"}, {"title": "APS", "url": "https://www.aps.org/", "description": "Website www.aps.org"}, {"title": "IEEE", "url": "https://www.ieee.org/", "description": "Website www.ieee.org"}, {"title": "ACM", "url": "https://www.acm.org/", "description": "Website www.acm.org"}, {"title": "AMS", "url": "https://www.ams.org/", "description": "Website www.ams.org"}, {"title": "JAXA", "url": "https://www.jaxa.jp/", "description": "Website www.jaxa.jp"}, {"title": "CSIRO", "url": "https://www.csiro.au/", "description": "Website www.csiro.au"}, {"title": "NIST", "url": "https://www.nist.gov/", "description": "Website www.nist.gov"}, {"title": "ENERGY", "url": "https://www.energy.gov/", "description": "Website www.energy.gov"}, {"title": "EPA", "url": "https://www.epa.gov/", "description": "Website www.epa.gov"}, {"title": "NHS", "url": "https://www.nhs.uk/", "description": "Website www.nhs.uk"}, {"title": "MEDLINEPLUS", "url": "https://medlineplus.gov/", "description": "Website medlineplus.gov"}, {"title": "CDC", "url": "https://www.cdc.gov/", "description": "Website www.cdc.gov"}, {"title": "MAYOCLINIC", "url": "https://www.mayoclinic.org/", "description": "Website www.mayoclinic.org"}, {"title": "FSSAI", "url": "https://www.fssai.gov.in/", "description": "Website www.fssai.gov.in"}, {"title": "MOHFW", "url": "https://www.mohfw.gov.in/", "description": "Website www.mohfw.gov.in"}, {"title": "EDUCATION", "url": "https://www.education.gov.in/", "description": "Website www.education.gov.in"}, {"title": "MEITY", "url": "https://www.meity.gov.in/", "description": "Website www.meity.gov.in"}, {"title": "MCA", "url": "https://www.mca.gov.in/", "description": "Website www.mca.gov.in"}, {"title": "INCOMETAX", "url": "https://www.incometax.gov.in/", "description": "Website www.incometax.gov.in"}, {"title": "GST", "url": "https://www.gst.gov.in/", "description": "Website www.gst.gov.in"}, {"title": "NCS", "url": "https://www.ncs.gov.in/", "description": "Website www.ncs.gov.in"}, {"title": "SKILLINDIA", "url": "https://www.skillindia.gov.in/", "description": "Website www.skillindia.gov.in"}, {"title": "STARTUPINDIA", "url": "https://www.startupindia.gov.in/", "description": "Website www.startupindia.gov.in"}, {"title": "INVESTINDIA", "url": "https://www.investindia.gov.in/", "description": "Website www.investindia.gov.in"}, {"title": "NABARD", "url": "https://www.nabard.org/", "description": "Website www.nabard.org"}, {"title": "SBI", "url": "https://www.sbi.co.in/", "description": "Website www.sbi.co.in"}, {"title": "NSEINDIA", "url": "https://www.nseindia.com/", "description": "Website www.nseindia.com"}, {"title": "BSEINDIA", "url": "https://www.bseindia.com/", "description": "Website www.bseindia.com"}, {"title": "INDIACULTURE", "url": "https://www.indiaculture.gov.in/", "description": "Website www.indiaculture.gov.in"}, {"title": "ASI", "url": "https://www.asi.nic.in/", "description": "Website www.asi.nic.in"}, {"title": "INDIACODE", "url": "https://www.indiacode.nic.in/", "description": "Website www.indiacode.nic.in"}, {"title": "SUPREMECOURT", "url": "https://www.supremecourt.gov.in/", "description": "Website www.supremecourt.gov.in"}, {"title": "ECI", "url": "https://www.eci.gov.in/", "description": "Website www.eci.gov.in"}, {"title": "ECI", "url": "https://www.eci.nic.in/", "description": "Website www.eci.nic.in"}, {"title": "DATA", "url": "https://www.data.gov.in/", "description": "Website www.data.gov.in"}, {"title": "MOSPI", "url": "https://www.mospi.gov.in/", "description": "Website www.mospi.gov.in"}, {"title": "NITI", "url": "https://www.niti.gov.in/", "description": "Website www.niti.gov.in"}]);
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
    'Who is Shah Rukh Khan?', 'Who is Shubman Gill?', 'Who is Shivaji Maharaj?', 'Who is Shreya Ghoshal?', 'What is artificial intelligence?', 'What is photosynthesis?', 'When did India become independent?', 'How to learn coding?', 'How does the internet work?', 'भारत का इतिहास क्या है?', 'स्मूथ का फाउंडर कौन है?', 'Coding kaise sikhe?', 'Free Fire',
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
    for(const prefix of ["Who is ", "What is ", "How to use ", "When was "]) add(prefix+site.title);
    add(site.title+" क्या है"); add(site.title+" kya hai");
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
  const r = await fetch(u,{signal:AbortSignal.timeout(3500)});
  if (!r.ok) throw new Error('External search unavailable');
  const d = await r.json();
  return (d.results || []).filter(x=>validLink(x.url)).slice(0,30).map(x=>({title:plain(x.title),url:x.url,description:plain(x.content).slice(0,700),source:'SearXNG'}));
}
async function wikiSearch(q) {
  const lang = /[\u0900-\u097f]/.test(q)?'hi':'en';
  const u = new URL(`https://${lang}.wikipedia.org/w/api.php`);
  u.search = new URLSearchParams({action:'query',generator:'search',gsrsearch:q,gsrlimit:'5',prop:'extracts|info',exintro:'1',explaintext:'1',exchars:'900',inprop:'url',format:'json'});
  const r = await fetch(u,{signal:AbortSignal.timeout(2500),headers:{'User-Agent':'SMOOTH Search/2.0 (www.smooth.linkpc.net)'}});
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
  if(founderQuery(q)) return [];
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

let windowStart = Date.now(), requests = 0;
const server = http.createServer(async (req, res) => {
  res.setHeader('X-Content-Type-Options','nosniff');
  res.setHeader('X-Frame-Options','DENY');
  res.setHeader('Referrer-Policy','no-referrer');
  res.setHeader('Content-Security-Policy',"default-src 'self'; script-src 'self' 'sha256-pqgRBY5+fPVgKfbqmtILseQRIc8BXXY98c/g1apZ8Dg='; style-src 'self' 'unsafe-inline'; img-src 'self' https: data:; connect-src 'self' https://commons.wikimedia.org; frame-ancestors 'none'; object-src 'none'; base-uri 'none'; form-action 'self'");
  if (Date.now()-windowStart >= 10000) { windowStart=Date.now(); requests=0; }
  if (++requests > 600) {res.setHeader('Retry-After','10'); return json(res,{error:'Too many requests'},429);}
  if (!req.url || req.url.length > 2048) return json(res,{error:'Request too long'},414);

  try {
    const url = new URL(
      req.url,
      'http://localhost'
    );

    if ((url.searchParams.get('q') || '').length > 200) return json(res,{error:'Query too long'},400);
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
