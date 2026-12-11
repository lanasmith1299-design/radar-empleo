'use strict';
importScripts('public-feed.js');
const VERSION='20261211-media-1';
const BASE=new URL('./',self.registration.scope);
const SCOPE_KEY=encodeURIComponent(BASE.pathname);
const SHELL_PREFIX='radar-pro-shell-'+SCOPE_KEY+'-';
const SHELL_CACHE=SHELL_PREFIX+VERSION;
const PUBLIC_CACHE='radar-pro-public-'+SCOPE_KEY+'-v1';
const ASSETS=['index.html','theme.js','radar-2.css','intelligence.js','intelligence-ui.js','job-evidence.js','shortlist.js','cv-adaptation.js','application-flow.js','catalog-analysis.js','source-status.js','pro-storage.js','pro-privacy.js','app-install.js','public-feed.js','private-media.js','media-ui.js','manifest.webmanifest','icons/radar-192.png','icons/radar-512.png','icons/radar-maskable-512.png','icons/apple-touch-icon.png'];
const URLS=ASSETS.map(path=>new URL(path,BASE).href);
const FEED=new URL('data/vacantes.json',BASE).href;
self.addEventListener('install',event=>event.waitUntil(caches.open(SHELL_CACHE).then(cache=>cache.addAll(URLS.map(url=>new Request(url,{cache:'reload',credentials:'same-origin'}))))));
self.addEventListener('activate',event=>event.waitUntil((async()=>{
  const keys=await caches.keys();await Promise.all(keys.filter(key=>key.startsWith(SHELL_PREFIX)&&key!==SHELL_CACHE).map(key=>caches.delete(key)));
  await self.clients.claim();
})()));
self.addEventListener('message',event=>{if(event.data?.type==='ACTIVATE_RADAR_UPDATE')self.skipWaiting();});
function publicSnapshot(data){
  if(!data||!Array.isArray(data.vacantes)||!data.fuentes||typeof data.fuentes!=='object'||data.vacantes.length>30000)throw Error('Catálogo público no reconocido');
  const fields=['id','puesto','empresa','url','url_original','url_fuente','fuente','fuentes_detectadas','ubicacion','pago_texto','pago_min_hora','pago_max_hora','pago_origen','tipo','publicada','publicada_fuente','publicada_original','vista_primera_vez','vista_ultima_vez','descripcion','descripcion_completa','descripcion_truncada','revision','intelligence','costos','descubrimiento','tipo_oportunidad','restricciones_mercor','ya_no_aparece','solo_historial'];
  const jobs=data.vacantes.filter(item=>item&&typeof item.id==='string'&&typeof item.puesto==='string').map(item=>{
    const copy=Object.fromEntries(fields.filter(key=>Object.hasOwn(item,key)).map(key=>[key,item[key]]));
    copy.perfiles={};for(const pid of ['luz','cristian'])if(item.perfiles?.[pid]){const p=item.perfiles[pid];copy.perfiles[pid]={estado:p.estado,motivo:p.motivo,prioridad:p.prioridad,filtro:p.filtro};}
    return copy;
  });
  return {actualizado:data.actualizado,fuentes:data.fuentes,vacantes:jobs,reanalisis:data.reanalisis,fuentes_candidatas:data.fuentes_candidatas};
}
async function publicFeed(request,event){
  try{
    const response=await fetch(request);
    if(!response.ok)throw Error('Catálogo no disponible');
    const data=publicSnapshot(await RadarPublicFeed.read(response,request.url)),body=JSON.stringify(data);
    event.waitUntil((async()=>{
      try{const cache=await caches.open(PUBLIC_CACHE);await cache.put(FEED,new Response(body,{headers:{'Content-Type':'application/json','X-Radar-Saved-At':new Date().toISOString()}}));}catch{/* Una cuota fallida no impide usar la respuesta online. */}
    })());
    return new Response(body,{headers:{'Content-Type':'application/json'}});
  }catch{
    const cached=await caches.match(FEED,{cacheName:PUBLIC_CACHE});if(!cached)return new Response('{"error":"Sin catálogo público guardado"}',{status:503,headers:{'Content-Type':'application/json'}});
    const headers=new Headers(cached.headers);headers.set('X-Radar-Offline','1');return new Response(await cached.arrayBuffer(),{headers});
  }
}
self.addEventListener('fetch',event=>{
  const request=event.request,url=new URL(request.url);
  if(request.method!=='GET'||url.origin!==BASE.origin||request.headers.has('authorization'))return;
  const clean=url.origin+url.pathname;
  // Nunca intercepta bóvedas, respaldos, APIs de IA, tokens ni otros sitios.
  if(clean===FEED){event.respondWith(publicFeed(request,event));return;}
  if(request.mode==='navigate'&&(url.pathname===BASE.pathname||clean===new URL('index.html',BASE).href)){
    event.respondWith(caches.open(SHELL_CACHE).then(async cache=>(await cache.match(new URL('index.html',BASE).href))||fetch(request)));return;
  }
  if(URLS.includes(clean))event.respondWith(caches.open(SHELL_CACHE).then(async cache=>(await cache.match(clean))||fetch(request)));
});
