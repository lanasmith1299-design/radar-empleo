'use strict';
(function(){
  const button=document.getElementById('repair'),status=document.getElementById('status');
  button.addEventListener('click',async()=>{
    button.disabled=true;status.textContent='Comprobando la copia del inicio…';
    try{
      const registration=await navigator.serviceWorker.getRegistration(new URL('./',location.href).href);
      if(!registration){status.textContent='Este navegador no tiene una copia instalada que reparar. Pulsa Abrir Radar Pro e inicia sesión si se solicita.';return;}
      const base=new URL(registration.scope);if(base.origin!==location.origin)throw Error('El inicio no corresponde a este sitio.');
      const index=new URL('index.html',base).href,prefix='radar-pro-shell-'+encodeURIComponent(base.pathname)+'-';let repaired=0;
      for(const name of await caches.keys()){
        if(!name.startsWith(prefix))continue;
        const cache=await caches.open(name),response=await cache.match(index);
        if(!response?.ok||!response.redirected)continue;
        if(!response.headers.get('content-type')?.includes('text/html'))throw Error('La copia del inicio no es una página reconocida.');
        const headers=new Headers(response.headers);for(const name of ['content-length','content-encoding','transfer-encoding'])headers.delete(name);
        await cache.put(index,new Response(await response.arrayBuffer(),{status:response.status,statusText:response.statusText,headers}));repaired++;
      }
      // Download a fix, but never force activation/reload of other open CV sessions.
      registration.update().catch(()=>{});
      status.textContent=repaired?'Inicio reparado. Pulsa Abrir Radar Pro; después puedes volver a abrir el icono instalado.':'La copia del inicio ya está comprobada. Pulsa Abrir Radar Pro. Si aparece Actualizar Radar, guarda y bloquea tus datos antes de activarla.';
    }catch(error){status.textContent='No se pudo reparar el inicio: '+error.message+' Conserva tus datos; no borres el almacenamiento de Chrome.';}
    finally{button.disabled=false;}
  });
})();
