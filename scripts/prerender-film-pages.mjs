import fs from 'node:fs';
import path from 'node:path';
import { filmSeo } from '../src/utils/filmSeo.js';

// build के बाद चलता है। हर फ़िल्म के पते पर वही app खुलता है, बस शुरुआती HTML में
// उस फ़िल्म का अपना title, description, canonical और VideoObject पहले से लिखा
// होता है। दर्शक और Google, दोनों को एक ही फ़ाइल मिलती है।

const dist = path.join(process.cwd(), 'dist');
const template = fs.readFileSync(path.join(dist, 'index.html'), 'utf8');
const films = JSON.parse(fs.readFileSync(path.join(process.cwd(), 'src/data/films.json'), 'utf8'));

const escapeHtml = (value) => String(value ?? '').replace(/[&<>"]/g, (char) => (
  { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[char]
));

// index.html में कोई tag बदल जाए तो रोज़ की publishing न रुके, बस log में दिखे।
const missing = new Set();
const replaceOnce = (html, pattern, replacement) => {
  if (!pattern.test(html)) {
    missing.add(String(pattern));
    return html;
  }
  return html.replace(pattern, () => replacement);
};
const meta = (html, attr, key, content) => replaceOnce(
  html,
  new RegExp(`<meta ${attr}="${key}" content="[^"]*"\\s*/?>`),
  `<meta ${attr}="${key}" content="${escapeHtml(content)}" />`
);

let written = 0;
for (const film of films) {
  if (film.availability === 'unavailable' || !(film.id || film.youtubeVideoId)) continue;
  const seo = filmSeo(film);
  let html = replaceOnce(template, /<title>[^<]*<\/title>/, `<title>${escapeHtml(seo.pageTitle)}</title>`);
  html = meta(html, 'name', 'title', seo.pageTitle);
  html = meta(html, 'name', 'description', seo.description);
  html = meta(html, 'property', 'og:url', seo.url);
  html = meta(html, 'property', 'og:title', seo.pageTitle);
  html = meta(html, 'property', 'og:description', seo.description);
  html = meta(html, 'name', 'twitter:url', seo.url);
  html = meta(html, 'name', 'twitter:title', seo.pageTitle);
  html = meta(html, 'name', 'twitter:description', seo.description);
  if (seo.image) {
    html = meta(html, 'property', 'og:image', seo.image);
    html = meta(html, 'property', 'og:image:secure_url', seo.image);
    html = meta(html, 'name', 'twitter:image', seo.image);
    html = html.replace(/\s*<meta property="og:image:(?:type|width|height)"[^>]*>/g, '');
  }
  const jsonLd = seo.jsonLd
    ? `\n    <script type="application/ld+json" id="film-jsonld">${JSON.stringify(seo.jsonLd).replace(/</g, '\\u003c')}</script>`
    : '';
  html = replaceOnce(html, /<\/head>/, `  <link rel="canonical" href="${escapeHtml(seo.url)}" />${jsonLd}\n  </head>`);

  const folder = path.join(dist, decodeURIComponent(new URL(seo.url).pathname));
  if (!folder.startsWith(path.join(dist, 'film') + path.sep)) throw new Error(`ग़लत पता: ${seo.url}`);
  fs.mkdirSync(folder, { recursive: true });
  fs.writeFileSync(path.join(folder, 'index.html'), html);
  written += 1;
}
for (const pattern of missing) console.warn(`चेतावनी: index.html में नहीं मिला: ${pattern}`);
console.log(`फ़िल्मों के ${written} पन्ने लिखे गये।`);
