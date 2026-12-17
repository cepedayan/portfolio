// Builds the website (dist/index.html) from Contentful's Content Delivery API.
//   npm run build
//
// Environment variables:
//   CONTENTFUL_SPACE_ID, CONTENTFUL_DELIVERY_TOKEN
//   Optional: CONTENTFUL_ENVIRONMENT (default master), PORTFOLIO_SLUG, SITE_URL

const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const OUT = path.join(ROOT, 'dist');

loadDotEnv();

async function main() {
  const page = await fromContentful();
  fs.rmSync(OUT, { recursive: true, force: true });
  fs.mkdirSync(OUT, { recursive: true });
  fs.writeFileSync(path.join(OUT, 'index.html'), render(page));
  fs.writeFileSync(path.join(OUT, '.nojekyll'), '');
  console.log('Built dist/index.html from Contentful.');
}

// ---------- Data ----------

async function fromContentful() {
  const space = need('CONTENTFUL_SPACE_ID');
  const token = need('CONTENTFUL_DELIVERY_TOKEN');
  const env = process.env.CONTENTFUL_ENVIRONMENT || 'master';
  const slug = process.env.PORTFOLIO_SLUG || '';
  const q = new URLSearchParams({ content_type: 'portfolio', include: '3', limit: '1' });
  if (slug) q.set('fields.slug', slug);
  const res = await fetch(`https://cdn.contentful.com/spaces/${space}/environments/${env}/entries?${q}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) throw new Error(`Contentful answered ${res.status}: ${await res.text()}`);
  const json = await res.json();
  if (!json.items.length) throw new Error('No published Portfolio page found. Run the setup first, or check PORTFOLIO_SLUG.');

  const entries = new Map((json.includes?.Entry || []).map((e) => [e.sys.id, e]));
  const assets = new Map((json.includes?.Asset || []).map((a) => [a.sys.id, a]));
  const entry = (l) => entries.get(l?.sys?.id)?.fields;
  const asset = (l) => {
    const a = assets.get(l?.sys?.id);
    if (!a?.fields?.file) return null;
    const d = a.fields.file.details?.image || {};
    return { url: 'https:' + a.fields.file.url, alt: a.fields.description || a.fields.title || '', w: d.width, h: d.height, cdn: true };
  };

  const f = json.items[0].fields;
  return {
    ...f,
    metrics: (f.metrics || []).map(entry).filter(Boolean),
    skills: (f.skills || []).map(entry).filter(Boolean),
    sections: (f.sections || []).map(entry).filter(Boolean).map((s) => ({
      ...s,
      beforeImage: asset(s.beforeImage),
      afterImage: asset(s.afterImage),
    })),
    socialImage: asset(f.socialImage),
  };
}

// ---------- HTML ----------

function render(p) {
  const siteUrl = (process.env.SITE_URL || '').replace(/\/?$/, '/');
  const share = p.socialImage
    ? p.socialImage.cdn ? `${p.socialImage.url}?w=1200&h=630&fit=fill&fm=jpg&q=80` : siteUrl + p.socialImage.url
    : '';
  const year = new Date().getFullYear();

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(p.title)} | ${esc(p.author)}</title>
<meta name="description" content="${esc(p.seoDescription || '')}">
<meta name="author" content="${esc(p.author)}">
<meta property="og:type" content="article">
<meta property="og:title" content="${esc(p.title)}">
<meta property="og:description" content="${esc(p.seoDescription || '')}">
${share ? `<meta property="og:image" content="${esc(share)}">` : ''}
${process.env.SITE_URL ? `<meta property="og:url" content="${esc(siteUrl)}">\n<link rel="canonical" href="${esc(siteUrl)}">` : ''}
<meta name="twitter:card" content="summary_large_image">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,500;9..144,600&family=Inter:wght@400;500;600&display=swap" rel="stylesheet">
<style>${CSS}</style>
</head>
<body>
<a class="skip" href="#main">Skip to content</a>
<header class="masthead">
  <div class="wrap">
    <p class="kicker">${esc(p.author)}${p.subtitle ? ` <span aria-hidden="true">·</span> ${esc(p.subtitle)}` : ''}</p>
    <h1>${esc(p.title)}</h1>
    ${paras(p.intro, 'lede')}
  </div>
</header>
<main id="main">
${p.metrics.length ? `<section class="metrics" aria-label="Project at a glance"><div class="wrap"><ul>
${p.metrics.map((m) => `  <li><span class="value">${esc(m.value)}</span><span class="label">${esc(m.label)}</span></li>`).join('\n')}
</ul></div></section>` : ''}

${p.sections.map((s, i) => `<section class="case" aria-labelledby="s${i + 1}">
  <div class="wrap">
    <h2 id="s${i + 1}"><span class="num">${String(i + 1).padStart(2, '0')}</span>${esc(s.heading)}</h2>
    <div class="pair">
      <div class="col before">${figure(s.beforeImage, s.beforeCaption)}<h3>Before</h3>${paras(s.before)}</div>
      <div class="col after">${figure(s.afterImage, s.afterCaption)}<h3>After</h3>${paras(s.after)}</div>
    </div>
  </div>
</section>`).join('\n')}

${p.skills.length ? `<section class="skills" aria-labelledby="skills-h"><div class="wrap">
  <h2 id="skills-h">${esc(p.skillsHeading || 'Skills demonstrated')}</h2>
  <dl>
${p.skills.map((s) => `    <div><dt>${esc(s.name)}</dt><dd>${esc(s.description)}</dd></div>`).join('\n')}
  </dl>
</div></section>` : ''}

${p.status || p.liveSiteUrl ? `<section class="status" aria-label="Project status"><div class="wrap">
  ${p.status ? `<p><strong>Status:</strong> ${esc(p.status)}</p>` : ''}
  ${p.liveSiteUrl ? `<p><a href="${esc(p.liveSiteUrl)}">Visit the live site: ${esc(p.liveSiteUrl.replace(/^https?:\/\//, '').replace(/\/$/, ''))}</a></p>` : ''}
</div></section>` : ''}
</main>
<footer><div class="wrap">
  <p>© ${year} ${esc(p.author)}${p.linkedinUrl ? ` · <a href="${esc(p.linkedinUrl)}">LinkedIn</a>` : ''}</p>
  <p class="built">Content modeled and managed in Contentful · built and published with GitHub Pages</p>
</div></footer>
</body>
</html>
`;
}

function figure(img, caption) {
  if (!img) return '';
  const src = img.cdn
    ? `src="${esc(img.url)}?w=900&fm=webp&q=80" srcset="${esc(img.url)}?w=600&fm=webp&q=80 600w, ${esc(img.url)}?w=900&fm=webp&q=80 900w, ${esc(img.url)}?w=1400&fm=webp&q=80 1400w" sizes="(min-width: 960px) 540px, 100vw"`
    : `src="${esc(img.url)}"`;
  const dims = img.w && img.h ? ` width="${img.w}" height="${img.h}"` : '';
  return `<figure>
        <a href="${esc(img.url)}"><img ${src}${dims} alt="${esc(img.alt)}" loading="lazy" decoding="async"></a>
        ${caption ? `<figcaption>${esc(caption)}</figcaption>` : ''}
      </figure>`;
}

function paras(t, cls) {
  if (!t) return '';
  return String(t).split(/\n\s*\n/).map((x) => `<p${cls ? ` class="${cls}"` : ''}>${esc(x.trim())}</p>`).join('');
}
function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
function need(k) {
  if (!process.env[k]) throw new Error(`Missing ${k}. Add it as a GitHub secret or in a .env file (see README).`);
  return process.env[k].trim();
}
function loadDotEnv() {
  const f = path.join(ROOT, '.env');
  if (!fs.existsSync(f)) return;
  for (const line of fs.readFileSync(f, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z_]+)\s*=\s*(.*)\s*$/);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '');
  }
}

const CSS = `
:root{--ink:#1d2330;--muted:#5a6272;--line:#e3e0d8;--paper:#fbfaf7;--accent:#8a5a14;--accent-soft:#f3ebdd;--max:1120px}
*{box-sizing:border-box}
html{-webkit-text-size-adjust:100%}
body{margin:0;background:var(--paper);color:var(--ink);font:400 17px/1.65 Inter,system-ui,-apple-system,"Segoe UI",sans-serif}
.wrap{max-width:var(--max);margin:0 auto;padding:0 24px}
a{color:var(--accent);text-underline-offset:3px}
a:focus-visible{outline:3px solid var(--accent);outline-offset:3px;border-radius:2px}
.skip{position:absolute;left:-9999px;top:8px;background:var(--ink);color:#fff;padding:8px 14px;border-radius:4px;z-index:9}
.skip:focus{left:8px}
h1,h2{font-family:Fraunces,Georgia,serif;font-weight:600;letter-spacing:-.01em;line-height:1.15}
.masthead{padding:88px 0 56px;border-bottom:1px solid var(--line)}
.kicker{margin:0 0 18px;font-size:14px;font-weight:600;letter-spacing:.06em;text-transform:uppercase;color:var(--accent)}
.kicker span{color:var(--muted);margin:0 4px}
h1{font-size:clamp(34px,5vw,56px);margin:0 0 24px;max-width:22ch}
.lede{font-size:20px;line-height:1.6;color:#363d4b;max-width:62ch;margin:0}
.metrics{background:#fff;border-bottom:1px solid var(--line)}
.metrics ul{list-style:none;margin:0;padding:36px 0;display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:28px}
.metrics li{display:flex;flex-direction:column;gap:6px;padding-left:16px;border-left:3px solid var(--accent)}
.metrics .value{font-family:Fraunces,Georgia,serif;font-size:38px;font-weight:600;line-height:1}
.metrics .label{font-size:15px;color:var(--muted);line-height:1.4}
.case{padding:72px 0;border-bottom:1px solid var(--line)}
.case h2{font-size:clamp(26px,3.2vw,36px);margin:0 0 32px;display:flex;gap:16px;align-items:baseline}
.num{font-family:Inter,sans-serif;font-size:15px;font-weight:600;color:var(--accent);background:var(--accent-soft);padding:4px 10px;border-radius:99px;letter-spacing:.04em;flex:none}
.pair{display:grid;grid-template-columns:1fr 1fr;gap:24px 32px}
figure{margin:0}
figure img{display:block;width:100%;height:auto;aspect-ratio:16/10;object-fit:cover;object-position:top;border-radius:8px;border:1px solid var(--line);background:#fff;box-shadow:0 1px 2px rgba(29,35,48,.05),0 8px 24px rgba(29,35,48,.06)}
figure a{display:block;border-radius:8px}
figcaption{font-size:13px;font-weight:600;letter-spacing:.05em;text-transform:uppercase;color:var(--muted);margin-top:12px}
.after figcaption,.after h3{color:var(--accent)}
.col h3{font-size:13px;letter-spacing:.08em;text-transform:uppercase;color:var(--muted);margin:24px 0 6px}
.col p{margin:0;max-width:56ch}
.skills{padding:80px 0;background:#fff;border-bottom:1px solid var(--line)}
.skills h2{font-size:clamp(28px,3.4vw,40px);margin:0 0 36px}
.skills dl{display:grid;grid-template-columns:repeat(auto-fit,minmax(320px,1fr));gap:20px 40px;margin:0}
.skills dl div{padding:20px 0;border-top:1px solid var(--line)}
.skills dt{font-weight:600;margin-bottom:6px}
.skills dd{margin:0;color:#3d4452}
.status{padding:48px 0}
.status p{margin:0 0 10px;max-width:70ch}
footer{border-top:1px solid var(--line);padding:32px 0 48px;color:var(--muted);font-size:14px}
footer p{margin:0 0 4px}
.built{font-size:13px}
@media (max-width:760px){
  body{font-size:16px}
  .masthead{padding:56px 0 40px}
  .lede{font-size:18px}
  .pair{grid-template-columns:1fr;gap:44px}
  .case{padding:52px 0}
  .skills dl{grid-template-columns:1fr}
  .metrics ul{grid-template-columns:1fr 1fr;gap:24px 16px}
  .metrics .value{font-size:30px}
}
@media (prefers-reduced-motion:reduce){*{scroll-behavior:auto!important;transition:none!important}}
`;

main().catch((e) => {
  console.error('Build failed:', e.message);
  process.exit(1);
});
