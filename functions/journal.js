// Ohhgood! Good Journal — server-rendered by Cloudflare Pages Functions.
// Route: GET /journal and GET /journal?slug=<slug>
// Why: the static journal.html rendered articles client-side, so crawlers saw
// one generic page (generic title/meta, canonical /journal) for every story.
// This function renders full HTML per article: unique title, meta description,
// canonical, OG/Twitter tags, Article JSON-LD and the article body itself.
// Data source: /content/articles.json from the same deployment (env.ASSETS),
// so publishing an article needs no code change — same source as before.
// Fallback: if the data fetch fails, serve the static journal.html shell
// (old client-side behaviour) instead of an error page.

const SITE = "https://ohhgood.store";
const safeSlug = (value) => /^[a-z0-9-]+$/.test(value || "");
const esc = (value) => String(value ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

// Same cover rules as the old client renderer: local assets/ or Unsplash photo.
function coverURL(value) {
  if (typeof value !== "string") return "";
  const local = /^\/?assets\/[a-zA-Z0-9_./% -]+$/.test(value) && !value.includes("..");
  const unsplash = /^https:\/\/images\.unsplash\.com\/photo-[a-zA-Z0-9-]+(?:\?|$)/.test(value);
  if (local) return value.startsWith("/") ? value : "/" + value;
  if (unsplash) return value;
  return "";
}

// --- Body rendering: mirrors appendSafeRichText() from journal.html ---
// Plain-text blocks separated by blank lines; inline <a>/<strong>/<em> kept
// (sanitized); numbered short lines ("1. Start with the light") become <h2>;
// genuine block HTML (p/h2/h3/ul/ol/blockquote) is kept, sanitized.
const INLINE_TAGS = new Set(["strong", "b", "em", "i"]);
const BLOCK_TAGS = new Set(["p", "h2", "h3", "ul", "ol", "li", "blockquote"]);

function safeHref(raw) {
  try {
    const url = new URL(raw, SITE + "/journal");
    if (url.protocol === "https:" || url.origin === SITE) return url;
  } catch { /* fall through */ }
  return null;
}

// Escape everything, then re-allow a small tag whitelist.
function sanitizeInline(html) {
  return String(html || "").replace(/<(\/?)([a-zA-Z][a-zA-Z0-9]*)((?:\s[^>]*)?)>/g, (match, slash, rawTag, attrs) => {
    const tag = rawTag.toLowerCase();
    if (INLINE_TAGS.has(tag) || BLOCK_TAGS.has(tag)) return "<" + slash + tag + ">";
    if (tag === "br") return "<br>";
    if (tag === "a") {
      if (slash) return "</a>";
      const hrefMatch = /\bhref\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i.exec(attrs || "");
      const url = hrefMatch ? safeHref(hrefMatch[1] || hrefMatch[2] || hrefMatch[3] || "") : null;
      if (!url) return "<a>";
      const href = url.origin === SITE ? url.pathname + url.search + url.hash : url.href;
      const rel = url.origin === SITE ? "" : ' rel="noopener noreferrer"';
      return '<a href="' + esc(href) + '"' + rel + ">";
    }
    return ""; // drop any other tag, keep its text
  }).replace(/&(?!(?:amp|lt|gt|quot|#39|nbsp|mdash|ndash|hellip|rsquo|lsquo|rdquo|ldquo);)/g, "&amp;");
}

function stripTags(html) {
  return String(html || "").replace(/<[^>]*>/g, "").trim();
}

function renderBody(source) {
  return String(source || "")
    .split(/\n\s*\n/)
    .map((part) => part.trim())
    .filter(Boolean)
    .map((block) => {
      // Genuine block HTML: every top-level element is a known block tag.
      if (/^<(p|h2|h3|ul|ol|blockquote)[\s>]/i.test(block)) return sanitizeInline(block);
      const text = stripTags(block);
      // Numbered section lines become headings, like the original stories.
      if (/^\d+\.\s+\S/.test(text) && text.length <= 110 && !/<a[\s>]/i.test(block)) {
        return "<h2>" + esc(text) + "</h2>";
      }
      const inner = sanitizeInline(block.replace(/\n/g, " "));
      return stripTags(inner) ? "<p>" + inner + "</p>" : "";
    })
    .filter(Boolean)
    .join("\n");
}

// --- Page shell: header/footer/typography identical to journal.html ---
const STYLE = `
  .journal-link-list{list-style:none;padding:0;margin:0}
  .journal-link-list li{margin:0 0 22px;line-height:1.6}
  .journal-link-list a{color:#0b57d0;font-weight:700;text-decoration:underline;text-underline-offset:3px}
  .journal-link-list a:hover{color:#000;text-decoration-thickness:2px}
  .journal-header{background:var(--panel);border-bottom:1px solid var(--line)}
  .journal-header-inner{display:flex;align-items:center;justify-content:space-between;gap:20px;min-height:74px}
  .journal-header nav{display:flex;gap:22px;font-weight:700;font-size:14px}
  .journal-header nav a:hover{text-decoration:underline;text-underline-offset:3px}
  /* Article reading experience — same calm measure for old & new stories */
  .journal-article{max-width:760px;margin:0 auto;padding-top:56px;padding-bottom:88px;text-align:left}
  .journal-article .eyebrow{margin:0 0 14px}
  #article-title{font-family:'Nunito','DM Sans',sans-serif;font-size:clamp(34px,5vw,50px);line-height:1.12;letter-spacing:-.03em;margin:0 0 18px;text-align:left}
  #article-summary{font-size:19px;line-height:1.65;color:var(--muted);margin:0 0 10px;text-align:left}
  #article-date{font-size:13px;font-weight:700;letter-spacing:.04em;color:var(--muted);margin:0 0 6px}
  .article-cover-photo{display:block;width:100%;aspect-ratio:4/3;object-fit:cover;border-radius:18px;margin:26px 0 36px;background:var(--soft)}
  #article-body{font-family:'DM Sans',Arial,sans-serif;font-size:17.5px;line-height:1.75;color:var(--ink);text-align:left}
  #article-body p{margin:0 0 22px}
  #article-body h2{font-family:'Nunito','DM Sans',sans-serif;font-size:clamp(23px,3vw,29px);line-height:1.25;letter-spacing:-.02em;margin:42px 0 14px}
  #article-body h3{font-family:'Nunito','DM Sans',sans-serif;font-size:21px;line-height:1.3;margin:32px 0 12px}
  #article-body ul,#article-body ol{margin:0 0 22px;padding-left:24px}
  #article-body li{margin:0 0 9px}
  #article-body li::marker{color:var(--accent)}
  #article-body a{color:#9c4a24;font-weight:700;text-decoration:underline;text-decoration-color:var(--accent);text-decoration-thickness:2px;text-underline-offset:3px}
  #article-body a:hover{color:#000}
  #article-body blockquote{margin:0 0 22px;padding:4px 0 4px 18px;border-left:3px solid var(--accent);color:var(--muted)}
  #article-body strong,#article-body b{font-weight:700}
  .journal-back{display:inline-block;margin-top:48px;font-weight:800;font-size:14px}
  .journal-back:hover{text-decoration:underline;text-underline-offset:3px}
  .journal-footer{border-top:1px solid var(--line);background:var(--panel)}
  .journal-footer-inner{display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:16px;padding:25px 0}
  .journal-footer p{margin:0;color:var(--muted);font-size:12px}
  .journal-footer nav{display:flex;gap:20px;font-size:13px;font-weight:700}
  .journal-footer nav a:hover{text-decoration:underline;text-underline-offset:3px}
  @media(max-width:680px){
    .journal-article{padding-top:40px;padding-bottom:64px}
    #article-body{font-size:17px;line-height:1.72}
    .article-cover-photo{border-radius:14px;margin:22px 0 30px}
    .journal-header nav{gap:14px;font-size:13px}
  }
`;

function page({ title, description, canonical, ogType, ogImage, ogImageAlt, publishedTime, modifiedTime, robots, jsonLd, main }) {
  const year = new Date().getFullYear();
  return `<!doctype html>
<html lang="en" data-theme="light">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="${esc(robots || "index, follow")}">
<meta name="description" content="${esc(description)}">
<link rel="canonical" href="${esc(canonical)}">
<meta property="og:type" content="${esc(ogType || "article")}">
<meta property="og:site_name" content="Ohhgood!">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:url" content="${esc(canonical)}">
${ogImage ? `<meta property="og:image" content="${esc(ogImage)}">\n` : ""}${ogImage && ogImageAlt ? `<meta property="og:image:alt" content="${esc(ogImageAlt)}">\n` : ""}${publishedTime ? `<meta property="article:published_time" content="${esc(publishedTime)}">\n` : ""}${modifiedTime ? `<meta property="article:modified_time" content="${esc(modifiedTime)}">\n` : ""}${ogType === "article" ? `<meta property="article:author" content="Ohhgood!">\n` : ""}<meta name="twitter:card" content="${ogImage ? "summary_large_image" : "summary"}">
<meta name="twitter:title" content="${esc(title)}">
<meta name="twitter:description" content="${esc(description)}">
${ogImage ? `<meta name="twitter:image" content="${esc(ogImage)}">\n` : ""}<title>${esc(title)}</title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;600;700&family=Nunito:wght@800;900&display=swap" rel="stylesheet">
<link rel="stylesheet" href="/styles.css">
<script>
!function(e){if(!window.pintrk){window.pintrk=function(){window.pintrk.queue.push(Array.prototype.slice.call(arguments))};var n=window.pintrk;n.queue=[],n.version="3.0";var t=document.createElement("script");t.async=!0;t.src=e;var r=document.getElementsByTagName("script")[0];r.parentNode.insertBefore(t,r)}}("https://s.pinimg.com/ct/core.js");
pintrk('load','2613721244798');
pintrk('page');
</script>
<noscript><img height="1" width="1" style="display:none;" alt="" src="https://ct.pinterest.com/v3/?tid=2613721244798&amp;event=init&amp;noscript=1"></noscript>
<script src="/pinterest-tag.js" defer></script>
${jsonLd ? `<script type="application/ld+json">${JSON.stringify(jsonLd).replace(/</g, "\\u003c")}</script>\n` : ""}<style>${STYLE}</style>
</head>
<body>
<header class="journal-header">
  <div class="container journal-header-inner">
    <a href="/" class="logo" aria-label="Ohhgood! home"><span class="brand-logo-parts" aria-hidden="true"><img class="brand-cat-head" src="/assets/logo-cat-head.png" alt="" width="72" height="72" decoding="async"><img class="brand-wordmark" src="/assets/logo-wordmark.png" alt="" width="240" height="72" decoding="async"></span></a>
    <nav aria-label="Primary">
      <a href="/#categories">Categories</a>
      <a href="/#featured">Finds</a>
      <a href="/journal">Journal</a>
      <a href="/#about">About</a>
    </nav>
  </div>
</header>
<main>
${main}
</main>
<footer class="journal-footer">
  <div class="container journal-footer-inner">
    <p>Independent discoveries. No pressure, no made-up ratings.</p>
    <nav aria-label="Legal and contact">
      <a href="/standards.html">Editorial standards &amp; disclosures ↗</a>
      <a href="/privacy.html">Privacy</a>
      <a href="/contact.html">Contact</a>
    </nav>
    <p>© ${year} Ohhgood!</p>
  </div>
</footer>
</body>
</html>`;
}

const htmlResponse = (html, status = 200) => new Response(html, {
  status,
  headers: {
    "content-type": "text/html; charset=utf-8",
    "cache-control": status === 200 ? "public, max-age=300, s-maxage=900" : "no-store",
    "x-content-type-options": "nosniff",
  },
});

function renderList(articles) {
  const published = articles
    .filter((a) => a && a.status === "published" && safeSlug(a.slug) && typeof a.title === "string")
    .slice().reverse(); // newest first, same as before
  const items = published.map((a) =>
    `<li><a href="/journal?slug=${encodeURIComponent(a.slug)}">${esc(a.title)} →</a>` +
    (typeof a.summary === "string" && a.summary ? `<p style="margin:4px 0 0">${esc(a.summary)}</p>` : "") +
    `</li>`).join("\n");
  const main = `  <article class="journal-article container">
    <p class="eyebrow">GOOD JOURNAL</p>
    <h1 id="article-title">Good Journal</h1>
    <p id="article-summary">Ideas, tips and little discoveries for calmer everyday living.</p>
    <div id="article-body">${published.length ? `<ul class="journal-link-list">\n${items}\n</ul>` : "<p>New stories are on their way. Please check back soon.</p>"}</div>
    <a class="journal-back" href="/#journal">← Back to the Journal</a>
  </article>`;
  return page({
    title: "Good Journal — Ohhgood!",
    description: "Practical ideas for calmer everyday routines and better-organized spaces.",
    canonical: SITE + "/journal",
    ogType: "website",
    jsonLd: {
      "@context": "https://schema.org", "@type": "CollectionPage",
      name: "Good Journal — Ohhgood!", url: SITE + "/journal",
      mainEntity: {
        "@type": "ItemList",
        itemListElement: published.map((a, i) => ({
          "@type": "ListItem", position: i + 1,
          url: SITE + "/journal?slug=" + a.slug, name: a.title,
        })),
      },
    },
    main,
  });
}

function renderArticle(article) {
  const canonical = SITE + "/journal?slug=" + article.slug;
  const summary = typeof article.summary === "string" ? article.summary : "";
  const description = (summary || article.title).slice(0, 160);
  const cover = coverURL(article.cover_image);
  const coverAbsolute = cover ? new URL(cover, SITE).href : "";
  const dateValue = article.updated_at || article.published_at || "";
  const date = dateValue ? new Date(dateValue) : null;
  const dateText = date && !isNaN(date)
    ? ` · ${article.updated_at ? "Updated " : "Published "}${date.toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric", timeZone: "UTC" })}`
    : "";
  const dateLine = `<p id="article-date">By Ohhgood!${dateText}</p>\n    `;
  const main = `  <article class="journal-article container">
    <p class="eyebrow">GOOD JOURNAL</p>
    <h1 id="article-title">${esc(article.title)}</h1>
    ${dateLine}<p id="article-summary">${esc(summary)}</p>
    ${cover ? `<div id="article-cover"><img class="article-cover-photo" src="${esc(cover)}" alt="${esc(article.title)}" loading="lazy" decoding="async"></div>` : '<div id="article-cover"></div>'}
    <div id="article-body">
${renderBody(article.body)}
    </div>
    <a class="journal-back" href="/journal">← Back to the Journal</a>
  </article>`;
  return page({
    title: article.title + " — Good Journal — Ohhgood!",
    description,
    canonical,
    ogType: "article",
    ogImage: coverAbsolute,
    ogImageAlt: article.title,
    publishedTime: article.published_at || "",
    modifiedTime: article.updated_at || "",
    jsonLd: {
      "@context": "https://schema.org", "@type": "Article",
      headline: article.title,
      description: summary,
      mainEntityOfPage: canonical,
      ...(coverAbsolute ? { image: coverAbsolute } : {}),
      ...(article.published_at ? { datePublished: article.published_at } : {}),
      ...(article.updated_at ? { dateModified: article.updated_at } : {}),
      author: { "@type": "Organization", name: "Ohhgood!" },
      publisher: {
        "@type": "Organization", name: "Ohhgood!", url: SITE + "/",
        logo: { "@type": "ImageObject", url: SITE + "/assets/logo-tagline.webp" },
      },
    },
    main,
  });
}

function renderNotFound() {
  const main = `  <article class="journal-article container">
    <p class="eyebrow">GOOD JOURNAL</p>
    <h1 id="article-title">Story not found.</h1>
    <p id="article-summary"></p>
    <div id="article-body"><p>The story you are looking for could not be found. It may have moved, or the link may have a typo.</p>
    <p><a href="/journal">Browse all Good Journal stories →</a></p></div>
    <a class="journal-back" href="/journal">← Back to the Journal</a>
  </article>`;
  return page({
    title: "Story not found — Good Journal — Ohhgood!",
    description: "The story you are looking for could not be found.",
    canonical: SITE + "/journal",
    ogType: "website",
    robots: "noindex, follow",
    main,
  });
}

export async function onRequestGet({ request, env }) {
  const url = new URL(request.url);
  const slug = url.searchParams.get("slug") || "";
  try {
    const dataResponse = await env.ASSETS.fetch(new Request(new URL("/content/articles.json", url.origin)));
    if (!dataResponse.ok) throw new Error("Journal data unavailable (" + dataResponse.status + ")");
    const articles = await dataResponse.json();
    if (!Array.isArray(articles)) throw new Error("Invalid journal data");
    if (!slug) return htmlResponse(renderList(articles));
    if (!safeSlug(slug)) return htmlResponse(renderNotFound(), 404);
    const article = articles.find((a) => a && a.status === "published" && a.slug === slug && typeof a.title === "string");
    if (!article) return htmlResponse(renderNotFound(), 404);
    return htmlResponse(renderArticle(article));
  } catch (error) {
    // Safe fallback: old static shell (client-side render) beats an error page.
    try {
      const shell = await env.ASSETS.fetch(new Request(new URL("/journal.html", url.origin)));
      if (shell.ok) {
        return new Response(shell.body, {
          status: 200,
          headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store", "x-content-type-options": "nosniff" },
        });
      }
    } catch { /* fall through to 503 */ }
    return new Response("Journal temporarily unavailable. Please refresh in a moment.", {
      status: 503,
      headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store" },
    });
  }
}
