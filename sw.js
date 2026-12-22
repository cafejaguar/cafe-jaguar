// Café Jaguar POS: keeps the app working without internet.
var CACHE="cj-pos-v26";
var CORE=["./","./index.html","./manifest.webmanifest","./icon-180.png","./icon-192.png","./icon-512.png"];
self.addEventListener("install",function(e){e.waitUntil(caches.open(CACHE).then(function(c){return c.addAll(CORE)}).then(function(){return self.skipWaiting()}))});
self.addEventListener("activate",function(e){e.waitUntil(caches.keys().then(function(ks){return Promise.all(ks.filter(function(k){return k!==CACHE}).map(function(k){return caches.delete(k)}))}).then(function(){return self.clients.claim()}))});
self.addEventListener("fetch",function(e){
  var u=new URL(e.request.url);
  if(e.request.method!=="GET"||u.hostname==="script.google.com"||u.hostname.endsWith("googleusercontent.com"))return;
  // The public menu pages and PDFs are not part of the POS: leave them alone.
  if(u.pathname.indexOf("/menu/")>=0||u.pathname.indexOf("/links/")>=0||u.pathname.endsWith(".pdf"))return;
  // Pages: network first so updates arrive; fall back to the saved copy offline.
  if(e.request.mode==="navigate"||u.pathname.endsWith("/")||u.pathname.endsWith(".html")){
    e.respondWith(fetch(e.request.url,{cache:"no-cache"}).then(function(r){var c=r.clone();caches.open(CACHE).then(function(ca){ca.put("./index.html",c)});return r}).catch(function(){return caches.match("./index.html")}));return;
  }
  // Fonts and icons: saved copy first.
  e.respondWith(caches.match(e.request).then(function(hit){return hit||fetch(e.request).then(function(r){if(r.ok||r.type==="opaque"){var c=r.clone();caches.open(CACHE).then(function(ca){ca.put(e.request,c)})}return r})}));
});
