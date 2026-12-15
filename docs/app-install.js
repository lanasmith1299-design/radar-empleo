'use strict';
(function(root){
  const state={prompt:null,waiting:null,registration:null,offline:!navigator.onLine,error:'',help:false,updating:false};
  const standalone=()=>root.matchMedia?.('(display-mode: standalone)').matches||navigator.standalone===true;
  const local=()=>['127.0.0.1','localhost','[::1]'].includes(location.hostname);
  function ui(){
    const element=document.getElementById('radar-app-controls');if(!element)return;
    const installed=standalone(),offline=state.offline||state.catalogOffline;
    element.hidden=false;
    element.innerHTML='<div class="row between"><span>'+(offline?(state.offline?'Sin conexión · CVs y seguimiento disponibles localmente':'Sin conexión con el servidor · catálogo guardado'):installed?'Radar Pro instalada':'Radar Pro · acceso desde este dispositivo')+'</span><div class="row">'+(!installed?'<button class="btn small" type="button" data-radar-install>Instalar Radar</button>':'')+(state.waiting?'<button class="btn small" type="button" data-radar-update>Actualizar Radar</button>':'')+'<button class="btn small" type="button" data-radar-install-help aria-expanded="'+state.help+'">'+(state.help?'Cerrar ayuda':'Uso en PC y celular')+'</button></div></div>'+
      (offline?'<p>Buscar novedades, comprobar originales, abrir formularios y usar IA externa requiere conexión. El catálogo guardado conserva su fecha; no es una búsqueda nueva.</p>':'')+
      (state.waiting?'<p>Hay una versión nueva preparada. Guarda tus cambios y bloquea tus datos antes de activarla.</p>':'')+
      (state.error?'<p role="status">'+state.error+'</p>':'')+
      (state.help?'<div class="stack"><p>PC: abre esta dirección en Edge o Chrome y usa «Instalar Radar» o la opción de instalar aplicación del navegador. Android: usa Chrome y «Instalar aplicación». iPhone/iPad: abre la dirección en Safari, pulsa Compartir y «Añadir a pantalla de inicio».</p>'+(local()?'<p>Esta dirección 127.0.0.1 funciona solo en esta PC. Para instalarla en el teléfono hace falta una dirección HTTPS de Pro; todavía no se ha publicado esa versión.</p>':'')+'<p>Cada navegador y dispositivo mantiene su copia cifrada. Instalar no sincroniza CVs. Para trasladarlos, descarga un respaldo cifrado en el dispositivo de origen y recupéralo en Ajustes del destino con su contraseña. No compartas el archivo ni la contraseña en el chat.</p><p>La instalación conserva los datos de este origen cuando el navegador comparte su almacenamiento; si abre una copia separada, importa el respaldo. Guarda también copias periódicas: instalar no sustituye el respaldo.</p></div>':'');
  }
  root.addEventListener('beforeinstallprompt',event=>{event.preventDefault();state.prompt=event;ui();});
  root.addEventListener('appinstalled',()=>{state.prompt=null;ui();});
  root.addEventListener('online',()=>{state.offline=false;ui();});
  root.addEventListener('offline',()=>{state.offline=true;ui();});
  document.addEventListener('click',async event=>{
    if(event.target.closest('[data-radar-install-help]')){state.help=!state.help;ui();}
    if(event.target.closest('[data-radar-install]')){
      if(state.prompt){const prompt=state.prompt;state.prompt=null;await prompt.prompt();await prompt.userChoice;ui();}
      else{state.help=true;ui();}
    }
    if(event.target.closest('[data-radar-update]')&&state.waiting){
      const privacy=root.RadarProPrivacy?.controller?.state;
      if(privacy?.open||privacy?.busy||privacy?.pending||privacy?.prepared||privacy?.text||[...document.querySelectorAll('input[type="password"]')].some(input=>input.value.length)){ state.error='Guarda tus cambios y usa «Bloquear mis datos» antes de actualizar.';ui();return;}
      state.error='';state.updating=true;state.waiting.postMessage({type:'ACTIVATE_RADAR_UPDATE'});
    }
  });
  async function start(){
    ui();if(!('serviceWorker' in navigator)||!root.isSecureContext){state.error='La instalación necesita HTTPS o el servidor local. Puedes seguir usando Radar y sus respaldos.';ui();return;}
    try{
      const registration=await navigator.serviceWorker.register(new URL('sw.js',document.baseURI),{updateViaCache:'none'});state.registration=registration;
      const waiting=()=>{state.waiting=registration.waiting;ui();};waiting();
      registration.addEventListener('updatefound',()=>{const worker=registration.installing;worker?.addEventListener('statechange',()=>{if(['installed','activated','redundant'].includes(worker.state))waiting();});});
      navigator.serviceWorker.addEventListener('controllerchange',()=>{if(state.updating)location.reload();else waiting();});
    }catch{state.error='No se pudo preparar el uso sin conexión. Tus datos guardados no se han modificado.';ui();}
  }
  root.RadarAppInstall={state,refresh:ui};
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start,{once:true});else start();
})(globalThis);
