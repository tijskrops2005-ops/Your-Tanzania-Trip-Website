// /sitemap.xml: every indexable page (pages marked noindex are left out), for Google Search Console.
import fs from 'node:fs';
import { blogPostPages } from '../lib/blog-posts.js';
import { isRemoved } from '../lib/scope.js';

export function GET() {
  const pages = JSON.parse(fs.readFileSync(new URL('../../content/pages.json', import.meta.url), 'utf8'));
  const site = 'https://yourtanzaniatrip.com';
  const today = new Date().toISOString().slice(0, 10);
  // Real change dates from git (content/lastmod.json, written by scripts/lastmod.mjs).
  const lastmodFile = new URL('../../content/lastmod.json', import.meta.url);
  const lastmod = fs.existsSync(lastmodFile) ? JSON.parse(fs.readFileSync(lastmodFile, 'utf8')) : {};
  const priority = (p) => (p === '/' ? '1.0' : /^\/(itineraries|tanzania-safari|zanzibar-holiday|climbing-kilimanjaro|tanzania-travel|safari-and-zanzibar|our-partner)\//.test(p) ? '0.8' : /^\/blog\//.test(p) ? '0.6' : '0.5');
  const urls = pages
    .filter((p) => !(p.robots || '').includes('noindex') && !isRemoved(p.path))
    .concat(blogPostPages)
    .concat([{ path: '/trip-care/', slug: 'trip-care' }, { path: '/safari-and-zanzibar/', slug: 'safari-and-zanzibar' }, { path: '/photo-credits/', slug: 'photo-credits' }])
    .map((p) => `  <url><loc>${site}${p.path}</loc><lastmod>${p.lastmod || lastmod[p.slug] || today}</lastmod><priority>${priority(p.path)}</priority></url>`);
  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>\n`;
  return new Response(xml, { headers: { 'Content-Type': 'application/xml; charset=utf-8' } });
}
