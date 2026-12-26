const CATEGORY_LABELS = { tidy: "Tidy Space", cozy: "Cozy Ambience", ritual: "Slow Ritual", green: "Green Corner" };
const esc = (value) => String(value ?? "").replace(/[&<>"']/g, (c) => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" }[c]));
const safeImage = (value) => typeof value === "string" && /^assets\/[a-zA-Z0-9_./% -]+$/.test(value) && !value.includes("..") ? "/" + value : "";
const list = (value) => Array.isArray(value) ? value.filter((x) => typeof x === "string" && x.trim()).map((x) => "<li>" + esc(x) + "</li>").join("") : "";
function render(product, products, url) {
  const title = (typeof product.seo_title === "string" && product.seo_title.trim()) ? product.seo_title.trim() : [product.brand, product.name].filter(Boolean).join(" ") + " | Ohhgood!";
  const fullDescription = String(product.description || "An independent find from Ohhgood!");
  const seoDescription = (typeof product.seo_description === "string" && product.seo_description.trim()) ? product.seo_description.trim() : "";
  const description = seoDescription || (fullDescription.length > 160 ? fullDescription.slice(0, 157).replace(/\s+\S*$/, "") + "…" : fullDescription);
  const canonical = url.origin + "/product/" + product.id;
  const image = safeImage(product.image);
  const category = CATEGORY_LABELS[product.category] || "Find";
  const retailer = (() => { try { const u = new URL(product.retailer_url); return u.protocol === "https:" ? u.href : ""; } catch { return ""; } })();
  const STOP = new Set(["with","that","this","your","warm","evening","evenings","calm","small","large","format","keeps","suits","made","easy","pack","inch","inches","size","design","finish","look"]);
  const tokens = (text) => new Set((String(text || "").toLowerCase().match(/[a-z]{4,}/g) || []).filter((t) => !STOP.has(t)));
  const myName = tokens([product.brand, product.name].filter(Boolean).join(" "));
  const myAll = tokens([product.brand, product.name].filter(Boolean).join(" ") + " " + (Array.isArray(product.benefits) ? product.benefits.join(" ") : ""));
  const related = products.filter((p) => p && p.status === "published" && p.id !== product.id)
    .map((p) => { const name = tokens([p.brand, p.name].filter(Boolean).join(" ")); const all = tokens([p.brand, p.name].filter(Boolean).join(" ") + " " + (Array.isArray(p.benefits) ? p.benefits.join(" ") : ""));
      return { p, score: (p.category === product.category ? 2 : 0) + 3 * [...name].filter((t) => myName.has(t)).length + [...all].filter((t) => myAll.has(t)).length }; })
    .sort((a, b) => b.score - a.score).slice(0, 4).map((x) => x.p);
  const relatedHTML = related.map((p) => {
    const src = safeImage(p.image);
    return '<a class="product-card" href="/product/' + encodeURIComponent(p.id) + '"><div class="product-image-wrap">' + (src ? '<img src="' + esc(src) + '" alt="' + esc([p.brand, p.name].filter(Boolean).join(" ")) + '" loading="lazy" decoding="async">' : "") + '</div><span class="product-name">' + esc([p.brand, p.name].filter(Boolean).join(" ")) + '</span><small class="product-cat">' + esc(CATEGORY_LABELS[p.category] || "Find") + '</small></a>';
  }).join("");
  const track = "if(window.gtag){gtag('event','affiliate_click',{product_id:'" + product.id + "',product_name:'" + esc([product.brand, product.name].filter(Boolean).join(" ")).replace(/'/g, "") + "',category:'" + product.category + "'});}if(window.pintrk){pintrk('track','lead',{product_id:'" + product.id + "'});}";
  const isAmazon = retailer && /(^|\.)amazon\./.test(new URL(retailer).hostname);
  const ctaLabel = isAmazon ? "Check price on Amazon \u2197" : "Check price at retailer \u2197";
  const cta = retailer ? '<a class="cta-below-img" href="' + esc(retailer) + '" target="_blank" rel="nofollow sponsored noopener noreferrer" onclick="' + track + '">' + ctaLabel + '</a><p class="cta-note">(Paid link) Price and availability can change \u2014 check ' + (isAmazon ? "Amazon" : "the retailer") + ' for the latest. Opens in a new tab.</p>' : '<p class="cta-note">A retailer link has not been verified for this find yet.</p>';
  const optional = (heading, value) => {
    const items = Array.isArray(value) ? value : (typeof value === "string" ? value.split("\n").filter(Boolean) : []);
    return items.length ? "<h2>" + heading + "</h2><ul>" + list(items) + "</ul>" : "";
  };
  const faq = Array.isArray(product.faq) ? product.faq.filter((f) => f && typeof f.q === "string" && typeof f.a === "string").map((f) => "<h3>" + esc(f.q) + "</h3><p>" + esc(f.a) + "</p>").join("") : "";
  const categoryHref = CATEGORY_LABELS[product.category] ? "/category/" + product.category : "/#featured";
  const bestFor = typeof product.best_for === "string" && product.best_for.trim() ? '<div class="box"><h2 style="margin-top:0">Best for</h2><p style="margin:0">' + esc(product.best_for.trim()) + '</p></div>' : "";
  const body = '<p class="crumb"><a href="/">Home</a> / <a href="' + categoryHref + '">' + esc(category) + '</a> / ' + esc(product.name) + '</p>' +
    '<p class="eyebrow">' + esc(category) + '</p><h1>' + esc([product.brand, product.name].filter(Boolean).join(" ")) + '</h1>' +
    '<p class="disclosure">(Paid link) As an Amazon Associate I earn from qualifying purchases, at no extra cost to you. Prices and availability can change \u2014 check Amazon for the latest. <a href="/standards.html">Editorial standards &amp; disclosures</a></p>' +
    (image ? '<img class="product-hero" src="' + esc(image) + '" alt="' + esc([product.brand, product.name].filter(Boolean).join(" ")) + '" loading="eager" decoding="async">' : "") + cta +
    '<p class="intro">' + esc(fullDescription) + '</p>' + bestFor +
    (Array.isArray(product.benefits) && product.benefits.length ? '<div class="box"><h2 style="margin-top:0">Why we like it</h2><ul>' + list(product.benefits) + '</ul></div>' : "") +
    optional("How to use it", product.how_to) + optional("Who it may suit", product.who_for) +
    optional("Who may want to skip it", product.who_skip) + optional("What to check before buying", product.check_before) +
    (faq ? "<h2>FAQ</h2>" + faq : "") + (retailer ? cta : "") +
    (relatedHTML ? '<h2>Pairs well with</h2><p>More handpicked finds, and more <a href="' + categoryHref + '">' + esc(category) + '</a> finds:</p><div class="product-grid">' + relatedHTML + '</div>' : "") +
    '<p style="margin-top:28px"><a href="' + categoryHref + '">Browse ' + esc(category) + '</a> \u00b7 <a href="/#featured">Back to all finds</a> \u00b7 <a href="/#journal">Journal guides</a></p>';
  return { title, description, canonical, image: image ? url.origin + image : "", body };
}
export async function onRequest({ request, env }) {
  const url = new URL(request.url);
  const id = url.pathname.split("/").filter(Boolean).pop() || "";
  if (id === "index.html" || id === "index") return Response.redirect(new URL("/", url).toString(), 301);
  if (!/^[a-z0-9-]+$/.test(id)) return new Response("Not found", { status:404 });
  try {
    const [templateResponse, dataResponse] = await Promise.all([
      env.ASSETS.fetch(new Request(new URL("/product.html", url.origin))),
      env.ASSETS.fetch(new Request(new URL("/content/products.json", url.origin)))
    ]);
    if (!templateResponse.ok || !dataResponse.ok) throw new Error("Product assets unavailable");
    const [template, products] = await Promise.all([templateResponse.text(), dataResponse.json()]);
    if (!Array.isArray(products)) throw new Error("Invalid product catalog");
    const product = products.find((p) => p && p.id === id && p.status === "published");
    if (!product) return new Response("Product not found", { status:404, headers:{ "content-type":"text/plain; charset=utf-8" } });
    const meta = render(product, products, url);
    const productSchema = { "@context": "https://schema.org", "@type": "Product",
      name: [product.brand, product.name].filter(Boolean).join(" "),
      description: String(product.description || ""),
      category: CATEGORY_LABELS[product.category] || "Find",
      url: meta.canonical,
      ...(meta.image ? { image: meta.image } : {}),
      ...(product.brand ? { brand: { "@type": "Brand", name: product.brand } } : {}) };
    const jsonLd = '<script type="application/ld+json">' + JSON.stringify(productSchema).replace(/</g, "\\u003c") + '</' + 'script>';
    let output = template
      .replace('href="styles.css"', 'href="/styles.css"')
      .replace('href="index.html"', 'href="/"')
      .replace('href="index.html#categories"', 'href="/#categories"')
      .replace('href="index.html#featured"', 'href="/#featured"')
      .replace('href="index.html#journal"', 'href="/#journal"')
      .replace('href="standards.html"', 'href="/standards.html"')
      .replace('<title>Product - Ohhgood!</title>', '<title>' + esc(meta.title) + '</title>')
      .replace('<meta name="description" content="Independent product finds from Ohhgood!, with useful details and honest considerations.">', '<meta name="description" content="' + esc(meta.description) + '">')
      .replace('<meta property="og:title" content="Product finds — Ohhgood!">', '<meta property="og:title" content="' + esc(meta.title) + '">')
      .replace('<meta property="og:description" content="Independent product finds from Ohhgood!.">', '<meta property="og:description" content="' + esc(meta.description) + '">')
      .replace('<link rel="canonical" href="https://ohhgood.store/product.html">', '<link rel="canonical" href="' + esc(meta.canonical) + '">')
      .replace('</head>', jsonLd + '</head>')
      .replace('<meta property="og:type" content="product">', '<meta property="og:type" content="product"><meta property="og:url" content="' + esc(meta.canonical) + '"><meta property="og:image" content="' + esc(meta.image) + '"><meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="' + esc(meta.title) + '"><meta name="twitter:description" content="' + esc(meta.description) + '"><meta name="twitter:image" content="' + esc(meta.image) + '">')
      .replace('<main class="product-page" id="app"><p style="padding:40px 0;text-align:center">Loading product...</p></main>', '<main class="product-page" id="app">' + meta.body + '</main>');
    return new Response(output, { headers:{ "content-type":"text/html; charset=utf-8", "cache-control":"public, max-age=300, s-maxage=900", "x-content-type-options":"nosniff" } });
  } catch (error) {
    return new Response("Product page temporarily unavailable", { status:503, headers:{ "content-type":"text/plain; charset=utf-8", "cache-control":"no-store" } });
  }
}