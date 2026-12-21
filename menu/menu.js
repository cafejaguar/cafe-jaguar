(function(){
  var L = document.documentElement.lang === "en" ? "en" : "es";
  var M = window.MENU;
  var T = {
    es: { tag: "Café de especialidad y galería de arte", v: "Vegetariano", vg: "Vegano", gf: "Sin gluten",
          review: "¿Te gustó tu visita? Déjanos una reseña en Google", wa: "WhatsApp +506 8972 9543" },
    en: { tag: "Specialty coffee & art gallery", v: "Vegetarian", vg: "Vegan", gf: "Gluten free",
          review: "Enjoyed your visit? Leave us a Google review", wa: "WhatsApp +506 8972 9543" }
  }[L];

  var ICON = {
    v: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4"><circle cx="12" cy="12" r="10.5"/><path d="M8 16c0-5 3-8 8.5-8.5C16 13 13 16 8 16z"/><path d="M8 16l5-5"/></svg>',
    vg: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4"><circle cx="12" cy="12" r="10.5"/><path d="M7 8l5 9 5-9"/><path d="M12 13c0-3 1.5-5 4.5-5.5"/></svg>',
    gf: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4"><circle cx="12" cy="12" r="10.5"/><path d="M12 18V8"/><path d="M12 11c-2-.5-3-2-3-3.5 2 .3 3 1.6 3 3.5zM12 11c2-.5 3-2 3-3.5-2 .3-3 1.6-3 3.5zM12 15c-2-.5-3-2-3-3.5 2 .3 3 1.6 3 3.5zM12 15c2-.5 3-2 3-3.5-2 .3-3 1.6-3 3.5z"/><path d="M5 19L19 5"/></svg>'
  };
  function esc(s){ return String(s).replace(/[&<>"]/g, function(c){ return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]; }); }
  function crc(n){ return n ? "₡" + n.toLocaleString("en-US") : (L === "es" ? "Gratis" : "Free"); }
  function nm(it){ return it[L] || it.es; }
  function slug(s){ return s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,""); }

  var nav = "", body = "";
  M.sections.forEach(function(sec){
    var items = sec.items.filter(function(i){ return !i.hide; });
    if (!items.length) return;
    var id = slug(sec[L] || sec.es);
    nav += '<a href="#' + id + '">' + esc(sec[L] || sec.es) + '</a>';
    body += '<section id="' + id + '"><h2>' + esc(sec[L] || sec.es) + '</h2>';
    if (sec.note) body += '<p class="note">' + esc(sec.note[L]) + '</p>';
    items.forEach(function(it){
      var d = L === "es" ? it.des : it.den;
      var tags = (it.tags || []).map(function(t){ return '<span title="' + esc(T[t]) + '" aria-label="' + esc(T[t]) + '">' + ICON[t] + '</span>'; }).join("");
      body += '<div class="item"><div class="row"><span class="name">' + esc(nm(it)) +
        (tags ? '<span class="icons">' + tags + '</span>' : '') +
        '</span><span class="dots"></span><span class="price">' + crc(it.p) + '</span></div>' +
        (d ? '<p class="desc">' + esc(d) + '</p>' : '') +
        (it.add ? '<ul class="adds">' + it.add.map(function(a){ return '<li>' + esc(L === "es" ? a[0] : a[1]) + ' · ' + crc(a[2]) + '</li>'; }).join("") + '</ul>' : '') +
        '</div>';
    });
    if (sec.extras) body += '<div class="extras">' + sec.extras.map(function(x){ return '<p><span>' + esc(L === "es" ? x[0] : x[1]) + '</span><b>' + (x[2] ? "+" + crc(x[2]) : crc(0)) + '</b></p>'; }).join("") + '</div>';
    body += '</section>';
  });

  var f = M.footer[L];
  document.getElementById("tag").textContent = T.tag;
  document.getElementById("chips").innerHTML = nav;
  document.getElementById("menu").innerHTML = body +
    '<div class="legend">' + ["v","vg","gf"].map(function(t){ return '<span>' + ICON[t] + esc(T[t]) + '</span>'; }).join("") + '</div>';
  document.getElementById("pay").innerHTML = esc(f[0]) + '<small>' + esc(f[1]) + ' · ' + esc(f[2]) + '</small>';
  document.getElementById("links").innerHTML =
    '<a href="https://search.google.com/local/writereview?placeid=ChIJ0z0juGpFpo8RKcnr7CcrQw8">' + esc(T.review) + '</a>' +
    '<a href="https://www.instagram.com/_cafejaguar_/">Instagram @_cafejaguar_</a>' +
    '<a href="https://api.whatsapp.com/send?phone=50689729543">' + esc(T.wa) + '</a>';

  // highlight the section you're in
  var links = [].slice.call(document.querySelectorAll("nav a"));
  var secs = links.map(function(a){ return document.getElementById(a.getAttribute("href").slice(1)); });
  function onScroll(){
    var y = window.scrollY + 130, cur = 0;
    secs.forEach(function(s, i){ if (s.offsetTop <= y) cur = i; });
    links.forEach(function(a, i){
      var on = i === cur;
      if (on && !a.classList.contains("on")) { var c = a.parentNode; c.scrollTo({ left: a.offsetLeft - c.clientWidth / 2 + a.offsetWidth / 2, behavior: "smooth" }); }
      a.classList.toggle("on", on);
    });
  }
  window.addEventListener("scroll", onScroll, { passive: true });
  onScroll();
})();
