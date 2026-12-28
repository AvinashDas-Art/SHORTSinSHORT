// One place for everything a film page tells Google, used both by the live
// app (App.jsx) and by scripts/prerender-film-pages.mjs at build time, so the
// first HTML response and the rendered page always say the same thing.
import { filmPath } from './slug.js';
import { cleanFilmTitle, cleanEditorialText } from './editorialText.js';

export const SITE_URL = 'https://www.shortsinshort.com';

// Google rejects a VideoObject without uploadDate. publishedAt is the real
// YouTube publish time (saved by the daily audit); the production year is
// only a stand-in for a film the audit has not reached yet.
export function filmUploadDate(film) {
  if (film?.publishedAt) return film.publishedAt;
  const year = String(film?.year || '').match(/\b(?:19|20)\d{2}\b/)?.[0];
  return year ? `${year}-01-01T00:00:00+05:30` : null;
}

const withArticle = (word) => `${/^[aeiou]/i.test(word) ? 'an' : 'a'} ${word}`;

export function filmSeo(film, lang = 'en') {
  const title = cleanFilmTitle(film.title, lang) || 'Short film';
  const language = typeof film.language === 'string' ? film.language.trim() : '';
  const director = typeof film.director === 'string' ? film.director.trim() : '';
  const synopsis = cleanEditorialText(film.descriptionHi || film.description, lang)
    || `${title} is ${withArticle(language || 'curated')} short film${director ? ` by ${director}` : ''}.`;
  const url = SITE_URL + filmPath(film);
  const image = film.thumbnail || film.thumbnailUrl || '';
  const uploadDate = filmUploadDate(film);

  return {
    url,
    image,
    pageTitle: language
      ? `${title} - ${language} Short Film | SHORTSinSHORT`
      : `${title} - Short Film | SHORTSinSHORT`,
    description: language
      ? `Watch "${title}", ${withArticle(language)} short film, on SHORTSinSHORT. ${synopsis}`
      : synopsis,
    // No date or no picture means Google would mark the item invalid, so
    // leave it out until the next audit fills the gap.
    jsonLd: uploadDate && image ? {
      '@context': 'https://schema.org',
      '@type': 'VideoObject',
      name: title,
      description: synopsis,
      thumbnailUrl: [image],
      uploadDate,
      duration: Number.isFinite(film.durationSeconds) ? `PT${film.durationSeconds}S` : undefined,
      embedUrl: film.youtubeVideoId ? `https://www.youtube.com/embed/${film.youtubeVideoId}` : undefined,
      url
    } : null
  };
}
