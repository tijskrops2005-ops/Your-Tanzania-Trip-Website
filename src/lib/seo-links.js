// Topic clusters (SEO, 2026-11-29). The competitor research (Semrush, November 2026) showed that the
// sites that win in search organise their content as hub pages with many linked guides around them
// (Kilimanjaro, each national park, Zanzibar, planning). Our site had the guides (330 articles) but
// almost no links between them and the main pages, and about 70 older articles were linked from
// nowhere. This module adds, at build time:
//   1. a "Keep reading" block on every page that belongs to a topic: the topic's main pages first,
//      then a rotating set of related articles, so every article receives links from its siblings;
//   2. on /blog/, a list of every article that the overview did not link yet, grouped by topic.
// Called from polishBody() in polish.js. Titles come from content/seo/*.json or the page itself.
import fs from 'node:fs';
import path from 'node:path';
import { pages } from './site.js';
import { blogPostPages } from './blog-posts.js';

const SEO_DIR = path.resolve('content/seo');
const SEO = Object.assign({}, ...(fs.existsSync(SEO_DIR) ? fs.readdirSync(SEO_DIR) : [])
  .filter(f => f.endsWith('.json')).map(f => JSON.parse(fs.readFileSync(path.join(SEO_DIR, f), 'utf8'))));

// Pages built as .astro files (not in content/pages.json).
// Category pages whose title is set by hand in polish.js (CATEGORY) use the same wording here.
const EXTRA = {
  '/safari-and-zanzibar/': 'Safari and Zanzibar in One Trip',
  '/trip-care/': 'Trip Care, included in every trip',
  '/tanzania-safari/': 'Private Tanzania Safaris With a Local Team',
  '/tanzania-travel/': 'Tanzania Trips and Sample Itineraries',
  '/climbing-kilimanjaro/': 'Climb Kilimanjaro With a Local Crew',
  '/zanzibar-holiday/': 'Zanzibar Beach Holidays, Tailor-Made',
};

const decode = s => String(s || '').replace(/&#0?39;|&#8217;|&rsquo;/g, '’').replace(/&#8211;|&ndash;/g, '–')
  .replace(/&quot;/g, '"').replace(/&amp;|&#038;/g, '&').replace(/<[^>]+>/g, '');
const escape = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const cleanTitle = t => decode(t)
  .replace(/\s*(?:\||\sl\s|–|-)\s*(?:A blog from\s+)?Your Tanzania Trip\s*$/i, '')
  .replace(/\s+/g, ' ').trim();

/** Indexable pages and their link text. */
const LABEL = new Map();
for (const p of pages) {
  if ((p.robots || '').includes('noindex')) continue;
  LABEL.set(p.path, cleanTitle(SEO[p.path]?.linkText || SEO[p.path]?.title || p.title));
}
for (const p of blogPostPages) LABEL.set(p.path, cleanTitle(SEO[p.path]?.linkText || SEO[p.path]?.title || p.title));
for (const [p, t] of Object.entries(EXTRA)) LABEL.set(p, t);
const BLOG = [...LABEL.keys()].filter(p => /^\/blog\/[^/]+\/$/.test(p));
const b = slug => `/blog/${slug}/`;

// Topic clusters: `lead` = the main pages of the topic (always shown first), `members` = the guides.
// A page belongs to the first cluster that lists it; patterns add the remaining articles of a topic.
const CLUSTERS = [
  {
    id: 'kilimanjaro', title: 'More about climbing Kilimanjaro',
    lead: ['/climbing-kilimanjaro/', '/national-parks/mount-kilimanjaro/'],
    members: ['best-kilimanjaro-route-for-you', 'kilimanjaro-cost-explained', 'best-time-to-climb-kilimanjaro',
      'kilimanjaro-packing-list', 'climbing-kilimanjaro-difficulty', 'how-many-days-kilimanjaro', 'kilimanjaro-altitude-sickness',
      'kilimanjaro-training-plan', 'kilimanjaro-success-rate', 'kilimanjaro-faq', 'kilimanjaro-summit-night', 'kilimanjaro-porters-and-crew',
      'kilimanjaro-machame-route-guide', 'kilimanjaro-lemosho-route-guide', 'kilimanjaro-marangu-route-guide', 'kilimanjaro-rongai-route-guide',
      'kilimanjaro-northern-circuit-guide', 'kilimanjaro-umbwe-route-guide', 'kilimanjaro-shira-route-guide', 'kilimanjaro-for-beginners',
      'the-ultimate-beginners-guide-to-kilimanjaro-trekking-have-you-got-what-it-takes', 'preparing-for-kilimanjaro', 'kilimanjaro-climate-zones',
      'kilimanjaro-food-on-the-mountain', 'kilimanjaro-tipping-guide-crew', 'kilimanjaro-travel-insurance', 'safety-on-kilimanjaro',
      'kilimanjaro-porter-welfare', 'mountain-guide-certification', 'climibing-kilimanjaro-without-guide', 'kilimanjaro-over-50',
      'kilimanjaro-with-teenagers', 'kilimanjaro-solo-climb', 'kilimanjaro-rainy-season', 'kilimanjaro-new-year-climb', 'kilimanjaro-glaciers',
      'kilimanjaro-day-hike', 'kilimanjaro-vs-everest-base-camp', 'kilimanjaro-and-safari-combined', 'kilimanjaro-and-zanzibar',
      'mount-meru-before-kilimanjaro', 'mount-meru-climb-guide', 'moshi-town-guide', 'chagga-culture-kilimanjaro', 'materuni-waterfall-coffee-tour',
      'chemka-hot-springs', 'kilimanjaro-marathon', 'mount-kilimanjaro-now-has-high-speed-internet'].map(b),
    pattern: /^\/blog\/[^/]*kilimanjaro[^/]*\/$/,
  },
  {
    id: 'migration', title: 'More about the Great Migration',
    lead: ['/great-wildebeest-migration/', '/national-parks/ndutu/'],
    members: ['great-migration-month-by-month', 'great-migration-river-crossings', 'wildebeest-calving-season', 'ndutu-calving-season',
      'great-migration-january-february', 'great-migration-april-may', 'great-migration-june-grumeti', 'great-migration-july-october',
      'great-migration-november-december', 'great-migration-facts', 'migration-camps-where-to-stay', 'migration-photography-tips',
      'northern-serengeti-kogatende', 'western-corridor-grumeti', 'how-fast-can-wildebeest-run'].map(b),
  },
  {
    id: 'serengeti', title: 'More about the Serengeti',
    lead: ['/national-parks/serengeti/', '/serengeti-safari/'],
    members: ['serengeti-national-park-guide', 'best-time-to-visit-serengeti', 'serengeti-how-many-days', 'serengeti-regions-explained',
      'seronera-central-serengeti', 'serengeti-lodges-and-tented-camps', 'serengeti-balloon-safari', 'serengeti-in-the-green-season',
      'serengeti-faq', 'serengeti-vs-masai-mara', 'serengeti-antelope', 'bush-dinner-serengeti', 'mourning-the-world-renown-scarface'].map(b)
      .concat(['/national-parks/masai-mara-national-reserve/']),
  },
  {
    id: 'ngorongoro', title: 'More about the Ngorongoro area',
    lead: ['/national-parks/ngorongoro/'],
    members: ['ngorongoro-crater-guide', 'ngorongoro-rhinos', 'ngorongoro-highlands-empakaai', 'ngorongoro-vs-serengeti', 'karatu-guide',
      'olduvai-gorge-guide', 'lake-eyasi-guide', 'hadzabe-visit-ethics'].map(b).concat(['/national-parks/lake-eyasi/', '/activity/olduvai-gorge/']),
  },
  {
    id: 'tarangire-manyara', title: 'More about Tarangire and Lake Manyara',
    lead: ['/national-parks/tarangire/', '/national-parks/lake-manyara/'],
    members: ['tarangire-national-park-guide', 'baobab-trees', 'lake-manyara-guide', 'tree-climbing-lions-manyara', 'mto-wa-mbu-village',
      'elephant-facts', 'lake-natron-guide', 'flamingos-tanzania'].map(b).concat(['/national-parks/lake-natron/', '/national-parks/makuyuni-wildlife-park/']),
  },
  {
    id: 'arusha', title: 'More about Arusha',
    lead: ['/national-parks/arusha-national-park/'],
    members: ['arusha-city-guide', 'arusha-national-park-guide', 'best-things-to-do-in-arusha', 'best-lodges-in-arusha', 'arrival-day-arusha',
      'canoe-safari-arusha', 'why-a-local-partner-matters', 'west-kilimanjaro-safari'].map(b),
  },
  {
    id: 'south', title: 'More about southern Tanzania',
    lead: ['/national-parks/nyerere-national-park/', '/national-parks/ruaha-national-park/', '/national-parks/mikumi-national-park/'],
    members: ['southern-circuit-tanzania', 'nyerere-national-park-guide', 'boat-safari-nyerere', 'ruaha-national-park-guide',
      'mikumi-national-park-guide', 'udzungwa-mountains-hiking', 'wild-dogs-tanzania', 'iringa-guide', 'mufindi-highlands', 'kitulo-plateau-flowers',
      'katavi-national-park-guide', 'saadani-bush-meets-beach', 'fly-in-safari'].map(b).concat(['/national-parks/udzungwa-mountains-national-park/',
      '/national-parks/katavi-national-park/', '/national-parks/kitulo-national-park/', '/national-parks/mufindi-highlands/',
      '/national-parks/saadani-national-park/']),
  },
  {
    id: 'west', title: 'More about chimpanzees and western Tanzania',
    lead: ['/national-parks/gombe-stream-national-park/', '/national-parks/mahale-mountains-national-park/'],
    members: ['gombe-chimpanzees', 'mahale-mountains-chimpanzees', 'rubondo-island-national-park', 'lake-victoria-tanzania'].map(b)
      .concat(['/national-parks/kigoma/', '/national-parks/rubondo-island-national-park/', '/national-parks/mwanza/']),
  },
  {
    id: 'safari-zanzibar', title: 'More about combining safari and beach',
    lead: ['/safari-and-zanzibar/'],
    members: ['beach-and-safari-holiday-tanzania', 'safari-to-zanzibar-flight', 'how-many-days-zanzibar', 'zanzibar-east-vs-north-coast',
      'tanzania-itinerary-14-days', 'ferry-dar-es-salaam-zanzibar'].map(b),
  },
  {
    id: 'honeymoon', title: 'More about a honeymoon in Tanzania',
    lead: ['/tanzania-honeymoon/', '/honeymoon-faq/'],
    members: ['tanzania-honeymoon-guide', 'honeymoon-tanzania-5-romantic-locations', 'safari-and-beach-honeymoon', 'zanzibar-honeymoon',
      'romantic-safari-experiences', 'tanzania-holiday-for-couples', 'luxury-tanzania-resorts-to-visit', 'luxury-hotels-in-zanzibar-you-must-consider-for-your-escape'].map(b),
  },
  {
    id: 'family', title: 'More about travelling with children',
    lead: ['/family-tours/', '/families-faq/'],
    members: ['tanzania-with-kids', 'family-safari-itinerary', 'kids-safari-checklist', 'safari-tanzania-met-kinderen', 'school-holiday-safari',
      'multi-generational-safari', 'zanzibar-with-kids'].map(b),
  },
  {
    id: 'zanzibar', title: 'More about Zanzibar and the islands',
    lead: ['/zanzibar-holiday/', '/islands/zanzibar-island/'],
    members: ['zanzibar-travel-guide', 'things-to-do-in-zanzibar', 'zanzibar-weather-by-month', 'zanzibar-faq', 'zanzibar-excursions',
      'best-zanzibar-excursions-by-interest', 'stone-town-walking-guide', 'stone-town-food-guide', 'zanzibar-food', 'zanzibar-restaurants',
      'jambiani', 'nungwi-and-kendwa', 'michamvi-sunsets', 'kitesurfing-paje', 'zanzibar-sandbanks', 'safari-blue-zanzibar', 'mnemba-atoll-snorkelling',
      'swimming-with-turtles-zanzibar', 'zanzibar-dolphins-responsibly', 'jozani-forest-red-colobus', 'zanzibar-spice-tour', 'zanzibar-cooking-class',
      'forodhani-night-market', 'sunset-dhow-cruise', 'zanzibar-scuba-diving-sites', 'diving-in-tanzania', 'zanzibar-history-swahili-coast',
      'zanzibar-dress-code', 'zanzibar-rainy-season', 'zanzibar-entry-requirements', 'pilau-and-biryani-zanzibar', 'sauti-za-busara-festival',
      'tanzania-travel-news-the-new-and-improved-zanzibar-airport', 'pemba-island-guide', 'mafia-island-whale-sharks', 'chumbe-island-coral-park',
      'best-beaches-in-tanzania', 'amazing-islands-in-tanzania-for-your-luxury-adventure', 'tanzania-coast-beyond-zanzibar', 'surfing-in-tanzania'].map(b)
      .concat(['/islands/', '/islands/pemba/', '/islands/mafia/', '/islands/mnemba-island/', '/islands/chumbe-island/', '/islands/fanjove-island/',
        '/national-parks/pangani/', '/national-parks/tanga/']),
    pattern: /^\/blog\/[^/]*(zanzibar|stone-town)[^/]*\/$/,
  },
  {
    id: 'when', title: 'More about when to go',
    lead: ['/practical-information/when-to-visit-tanzania/', '/practical-information/tanzania-weather/'],
    members: ['best-time-to-visit-tanzania', 'tanzania-weather-by-month', 'tanzania-dry-season', 'tanzania-green-season-benefits',
      'tanzania-in-july-and-august', 'tanzania-at-christmas', 'tanzania-at-easter', 'tanzania-public-holidays', 'when-to-book-safari'].map(b)
      .concat(['/a-safari-in-tanzania-in-july-and-august/', '/safari-in-tanzania-in-october/', '/safari-in-tanzania-in-november/',
        '/safari-in-tanzania-in-december-and-january/']),
  },
  {
    id: 'before', title: 'More practical information',
    lead: ['/practical-information/', '/practical-information/visa-tanzania/', '/practical-information/tanzania-travel-advice/'],
    members: ['tanzania-visa-guide', 'tanzania-visa-information-and-advice', 'tanzania-vaccinations', 'malaria-tanzania', 'safari-health-tips',
      'drinking-water-tanzania', 'tanzania-safe', 'tanzania-safety-tips', 'is-tanzania-safe-for-solo-female-travelers-a-guide', 'money-tanzania',
      'tanzania-money-and-cards', 'tipping-tanzania', 'tanzania-sim-card-esim', 'tanzania-travel-insurance', 'flights-to-tanzania',
      'flying-from-the-netherlands', 'airports-tanzania', 'domestic-flights-luggage', 'tanzania-travel-checklist', 'tanzania-travel-tips',
      'tanzania-facts-and-useful-tips', 'last-day-before-flight', 'lgbtq-travel-tanzania', 'tanzania-with-dietary-needs', 'tanzania-plastic-bag-ban',
      'drones-in-tanzania', 'tanzania-solo-travel-guide'].map(b)
      .concat(['/practical-information/tanzania-yellow-fever-requirements/', '/practical-information/travel-insurance/', '/faqs/tanzania/',
        '/practical-information/easy-payments/', '/practical-information/flying-doctors/', '/faqs/', '/traveller-guide/']),
  },
  {
    id: 'planning', title: 'More about planning your safari',
    lead: ['/tanzania-safari/', '/tanzania-travel/'],
    members: ['how-to-plan-tanzania-trip', 'how-to-plan-your-first-safari-vacation', 'preparing-your-first-safari-in-tanzania', 'first-safari-questions',
      'safari-cost-tanzania', 'safari-cost-components', 'how-long-safari-tanzania', 'safari-packing-list', 'what-to-wear-on-a-tanzania-safari',
      'safari-packing-mistakes', 'tanzania-itinerary-7-days', 'tanzania-itinerary-10-days', 'tanzania-itinerary-3-weeks', 'short-safari-3-days',
      'private-vs-group-safari', 'choosing-a-safari-operator', 'questions-to-ask-safari-company', 'how-a-tailor-made-trip-works', 'lodge-or-tented-camp',
      'safari-lodges-tanzania', 'what-is-a-mobile-camp', 'safari-vehicles-explained', 'what-is-a-game-drive', 'safari-day-schedule',
      'long-drives-on-safari', 'meet-your-safari-guide', 'safari-guide-training', 'safari-rules-and-etiquette', 'walking-safari-tanzania',
      'night-game-drives', 'northern-circuit-tanzania', 'tanzania-or-kenya', 'tanzania-and-kenya-combined', 'best-safari-country',
      'second-safari-ideas', 'solo-traveller-safari', 'safari-for-seniors', 'accessible-safari', 'friends-group-safari',
      'discover-tanzania-with-friends', 'tanzania-for-introverts', 'fitness-for-safari', 'tanzania-road-trip-realities', 'off-the-beaten-track-tanzania'].map(b)
      .concat(['/what-to-expect/', '/vehicles/tanzania/', '/travel-times-and-distances/tanzania/', '/diamond-luxury/', '/trip-care/',
        '/travel-quiz/', '/tanzania-travel/private-tours/', '/tanzania-travel/multi-day/', '/tanzania-travel/adventure/',
        '/adventure-trips-tanzania/', '/exceptional-travel-tanzania/']),
  },
  {
    id: 'wildlife', title: 'More about Tanzania’s wildlife',
    lead: ['/national-parks-tanzania/', b('big-five-explained')],
    members: ['big-five-destination-tanzania', 'most-seen-animals-and-where-to-spot-them-on-your-tanzania-safari', 'lion-facts', 'leopard-facts',
      'rhino-facts', 'buffalo-facts', 'giraffe-facts', 'hippo-facts', 'hyena-facts', 'zebra-stripes', 'cheetah-vs-leopard', 'east-african-cheetah',
      'crocodiles-tanzania', 'gazelle-vs-antelope', 'are-giraffes-friendly', 'why-lions-do-not-attack-tourists-while-on-jeep', 'nocturnal-animals',
      'safari-animal-behaviour', 'birds-of-tanzania', 'birdwatching-tanzania', 'lilac-breasted-roller', 'mkomazi-rhino-sanctuary',
      'five-simple-tips-to-improve-your-safari-photography', 'safari-photography-gear', 'tanzania-for-photographers', 'conservation-in-tanzania',
      'anti-poaching-tanzania'].map(b).concat(['/national-parks/mkomazi-national-park/']),
  },
  {
    id: 'culture', title: 'More about Tanzanian culture and food',
    lead: ['/discover-tanzania/'],
    members: ['maasai-culture-guide', 'visiting-maasai-respectfully', 'what-to-expect-when-visiting-a-masaai-village-in-tanzania', 'tribes-in-tanzania',
      'language-in-tanzania', 'say-hello-in-swahili', 'swahili-phrases-for-safari', 'swahili-language-history', 'religion-in-tanzania',
      'tanzanian-traditional-food', 'ugali-guide', 'nyama-choma', 'chipsi-mayai', 'tanzanian-coffee', 'tanzanian-weddings',
      'clothing-in-tanzania-a-blend-of-tradition-culture-and-fashion', 'bongo-flava-music', 'exploring-tanzanias-tingatinga-art',
      'tingatinga-painting-workshop', 'famous-people-from-tanzania', 'are-tanzanians-friendly-a-tourist-guide', 'photographing-people-tanzania',
      'tanzania-souvenirs', 'tanzanite-guide', 'must-reads-before-travelling-to-tanzania', 'responsible-tourism-tanzania', 'responsible-safari-tips'].map(b)
      .concat(['/practical-information/responsible-travel/']),
  },
  {
    id: 'discover', title: 'More places to discover in Tanzania',
    lead: ['/national-parks-tanzania/', '/discover-tanzania/'],
    members: ['things-to-do-in-tanzania', 'tourist-attractions-tanzania', 'amazing-facts-about-tanzania', 'tanzania-geography', 'mountains-in-tanzania',
      'best-hikes-in-tanzania', 'lakes-in-tanzania', 'rivers-in-tanzania', 'waterfalls-in-tanzania', 'tanzania-unesco-sites', 'kilwa-kisiwani-ruins',
      'bagamoyo-history', 'dar-es-salaam-guide', 'usambara-mountains-lushoto', 'tanzania-trees', 'flowers-tanzania', 'tanzania-wins-world-travel-awards'].map(b)
      .concat(['/national-parks/usambara-mountains/', '/national-parks/dar-es-salaam/', '/national-parks/bagamoyo/', '/national-parks/kilwa-kisiwani/',
        '/national-parks/nairobi/']),
  },
];

// Resolve: only indexable pages, each page in one cluster, patterns fill in the rest of a topic.
const OWNER = new Map();
for (const c of CLUSTERS) {
  c.lead = c.lead.filter(p => LABEL.has(p));
  const listed = c.members.filter(p => LABEL.has(p) && !c.lead.includes(p));
  const extra = c.pattern ? BLOG.filter(p => c.pattern.test(p) && !listed.includes(p)) : [];
  c.members = [...listed, ...extra].filter(p => !OWNER.has(p) || OWNER.get(p) === c);
  for (const p of [...c.lead, ...c.members]) if (!OWNER.has(p)) OWNER.set(p, c);
  c.members = c.members.filter(p => OWNER.get(p) === c);
}

const HUB_LINKS = 12;   // links on a topic's main page
const SIBLINGS = 5;     // related articles on an article page

function linksFor(pagePath) {
  const c = OWNER.get(pagePath);
  if (!c) return null;
  const leads = c.lead.filter(p => p !== pagePath);
  let rest;
  const i = c.members.indexOf(pagePath);
  if (i === -1) {
    rest = c.members.slice(0, Math.max(0, HUB_LINKS - leads.length));
  } else {
    // The next articles in the list (wrapping around): every article is linked from its neighbours.
    const others = c.members.filter(p => p !== pagePath);
    rest = Array.from({ length: Math.min(SIBLINGS, others.length) }, (_, k) => others[(i + k) % others.length]);
  }
  const items = [...new Set([...leads, ...rest])].filter(p => p !== pagePath);
  return items.length ? { cluster: c, items } : null;
}

const item = (p, lead) => `<li${lead ? ' class="ytt-guides-lead"' : ''}><a href="${p}">${escape(LABEL.get(p))}</a></li>`;

function guidesBlock(pagePath) {
  const found = linksFor(pagePath);
  if (!found) return '';
  const { cluster, items } = found;
  return `<section class="ytt-guides" aria-labelledby="ytt-guides-${cluster.id}"><div class="ytt-guides-inner">
<h2 id="ytt-guides-${cluster.id}">${escape(cluster.title)}</h2>
<ul class="ytt-guides-list">${items.map(p => item(p, cluster.lead.includes(p))).join('')}</ul>
</div></section>`;
}

/** /blog/: every article that the overview does not link yet, grouped by topic. */
function blogIndexBlock(html) {
  const linked = new Set([...html.matchAll(/href="(\/blog\/[^"#?]+\/)"/g)].map(m => m[1]));
  const missing = BLOG.filter(p => !linked.has(p));
  if (!missing.length) return '';
  const groups = new Map();
  for (const p of missing) {
    const c = OWNER.get(p);
    const key = c ? (c.id === 'discover' ? 'Places to discover in Tanzania' : c.title.replace(/^More (about )?/, '').replace(/^./, s => s.toUpperCase())) : 'Other articles';
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(p);
  }
  const sorted = [...groups.entries()].sort((a, b) => (a[0] === 'Other articles') - (b[0] === 'Other articles'));
  return `<section class="ytt-guides ytt-guides-index" aria-labelledby="ytt-guides-index"><div class="ytt-guides-inner">
<h2 id="ytt-guides-index">More articles by topic</h2>
${sorted.map(([name, list]) => `<h3>${escape(name)}</h3><ul class="ytt-guides-list">${list.map(p => item(p)).join('')}</ul>`).join('\n')}
</div></section>`;
}

function insertBeforeEnd(html, block) {
  if (!block) return html;
  const last = html.lastIndexOf('<section class="ytt-care-last"');
  if (last > -1) return html.slice(0, last) + block + html.slice(last);
  const band = html.lastIndexOf('<div class="relative z-10 px-5 mx-auto -mb-1');
  if (band > -1) return html.slice(0, band) + block + html.slice(band);
  const main = html.lastIndexOf('</main>');
  if (main > -1) return html.slice(0, main) + block + html.slice(main);
  return html + block;
}

// Overview pages show 15 cards in the HTML and load the rest with JavaScript; this full list keeps
// every trip and activity reachable for search engines (and for visitors who scroll to the end).
const FULL_LIST = {
  '/tanzania-travel/': { id: 'all-trips', title: 'All sample itineraries', re: /^\/itineraries\/[^/]+\/$/ },
  '/activities/': { id: 'all-activities', title: 'All activities and excursions', re: /^\/activity\/[^/]+\/$/ },
};
function fullListBlock(pagePath) {
  const f = FULL_LIST[pagePath];
  if (!f) return '';
  const days = p => Number((LABEL.get(p).match(/^(\d+)-Day/) || [])[1] || 99);
  const list = [...LABEL.keys()].filter(p => f.re.test(p))
    .sort((a, b) => days(a) - days(b) || LABEL.get(a).localeCompare(LABEL.get(b)));
  return `<section class="ytt-guides" aria-labelledby="ytt-guides-${f.id}"><div class="ytt-guides-inner">
<h2 id="ytt-guides-${f.id}">${f.title}</h2>
<ul class="ytt-guides-list">${list.map(p => item(p)).join('')}</ul>
</div></section>`;
}

/** Adds the topic links to a page body (polishBody). */
export function seoLinks(html, page) {
  if (page.path === '/blog/') return insertBeforeEnd(html, blogIndexBlock(html));
  if ((page.robots || '').includes('noindex')) return html;
  return insertBeforeEnd(html, fullListBlock(page.path) + guidesBlock(page.path));
}

export const seoLinksCss = `
/* ===== Topic links (SEO, 2026-11-29) ===== */
.ytt-guides{padding:56px 0 64px;background:#f4f1e8}
.ytt-guides-inner{width:min(1240px,calc(100% - 40px));margin:0 auto;font-family:Inter,Arial,sans-serif}
.ytt-guides h2{font:700 clamp(24px,2.6vw,32px)/1.2 Inter,Arial,sans-serif!important;letter-spacing:-.01em!important;text-transform:none!important;color:#183e35!important;margin:0 0 24px!important}
.ytt-guides h3{font:600 18px/1.3 Inter,Arial,sans-serif!important;text-transform:none!important;letter-spacing:0!important;color:#183e35!important;margin:32px 0 12px!important}
.ytt-guides-list{list-style:none!important;margin:0!important;padding:0!important;display:grid;grid-template-columns:repeat(auto-fill,minmax(270px,1fr));gap:12px}
.ytt-guides-list li{margin:0!important;padding:0!important}
.ytt-guides-list li::before{content:none!important}
.ytt-guides-list a{display:flex;align-items:center;min-height:100%;padding:14px 18px;background:#fff;border:1px solid #183e3518;border-radius:12px;color:#183e35!important;font:500 16px/1.4 Inter,Arial,sans-serif;text-decoration:none!important;box-shadow:0 10px 24px -22px #0b1f1a66;transition:transform .2s cubic-bezier(.2,.8,.2,1)}
.ytt-guides-list .ytt-guides-lead a{font-weight:700;border-color:#d5a34d}
.ytt-guides-list a:hover{transform:translateY(-2px);text-decoration:underline!important;text-underline-offset:3px}
.ytt-guides-list a:active{transform:translateY(0)}
.ytt-guides-list a:focus-visible{outline:2px solid #d5a34d;outline-offset:3px}
.ytt-guides-index .ytt-guides-list a{padding:12px 16px;font-size:15px}
@media(max-width:640px){.ytt-guides{padding:40px 0 48px}.ytt-guides-inner{width:calc(100% - 32px)}}
@media(prefers-reduced-motion:reduce){.ytt-guides-list a{transition:none}}
`;
