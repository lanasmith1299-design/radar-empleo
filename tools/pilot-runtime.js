/* Se inserta únicamente en la exportación ficticia, nunca en la app original. */
const pilotNotice='<section class="card pad stack"><h2>Prueba con datos ficticios</h2><p>Esta copia permite probar filtros, temas y seguimiento. La carga de CVs, respaldos, claves y conexiones de IA está desactivada. No introduzcas información personal.</p></section>';
const pilotProtected=!!globalThis.RadarProPrivacy?.controller;
const pilotProtectionActions=new Set(['proCreate','proOpen','proExport','proLock','proCleanup','proCheckBackup','proCheckLegacy','proCheckPrevious','proConfirmRestore','proCancelRestore']);
vPerfil=()=>pilotNotice;
vCvs=()=>pilotNotice+'<section class="card pad"><h2>CV FICTICIO DE PRUEBA</h2><pre style="white-space:pre-wrap">'+esc(cvPrincipal())+'</pre></section>';
vEval=()=>pilotNotice;
vBanner=()=>'';
const pilotFilters=vIntelligenceFilters;
vIntelligenceFilters=()=>pilotFilters().replace('Radar Intelligence organiza las ofertas; tú verificas y decides.','Simulación de filtros y selección. Aquí pruebas tu decisión final.').replace('CVs y matching en tu dispositivo.','CV ficticio y matching de prueba.');
vPostular=()=>pilotNotice+(job(S.post.jobId)?'<section class="card pad stack"><h2>'+esc(job(S.post.jobId).puesto)+'</h2><p>Simula tu decisión. No se contactará a ninguna empresa.</p><button class="btn primary" data-act="marcarPostulada">Simular postulación</button></section>':'');
const pilotActions=new Set(['perfil','tab','filtro','razonExclusion','subFiltroPendiente','selJob','irPostular','marcarPostulada','selRec','recTipo']);
Object.keys(ACT).forEach(key=>{if(!pilotActions.has(key)&&!(pilotProtected&&pilotProtectionActions.has(key)))ACT[key]=()=>toast('Esta acción está desactivada en la prueba ficticia.');});
const pilotChanges=new Set(['etapa','postJob','postCv']);
Object.keys(CHANGE).forEach(key=>{if(!pilotChanges.has(key)&&!(pilotProtected&&key==='proRestoreFile'))CHANGE[key]=()=>toast('Solo se permiten cambios de demostración.');});
preguntar=async()=>{toast('Las conexiones de IA están desactivadas en esta prueba.');return null;};
const pilotSave=guardarStore;
if(!pilotProtected)guardarStore=function(){STORE.pilot=true;return pilotSave(true);};
const pilotRender=render;
vShortlistSummary=()=>'<section class="card pad stack"><h2>'+shortlistJobs().length+' ejemplos preseleccionados</h2><p>SIMULACIÓN. Los ejemplos con país no confirmado, pago insuficiente o anuncio cerrado quedan fuera de esta bandeja. Ningún anuncio fue comprobado en una empresa real. Puedes probar filtros y simular tu decisión de postularte.</p></section>';
render=function(){
  pilotRender();
  if(pilotProtected)document.getElementById('app').insertAdjacentHTML('afterbegin','<aside class="banner">PRUEBA DE CIFRADO · Solo perfiles y CVs ficticios. Usa una contraseña de prueba; no introduzcas información personal.</aside>');
  document.querySelectorAll('input,textarea').forEach(el=>{if(!el.matches('[data-intel],input[type="search"]')&&!(pilotProtected&&el.id.startsWith('pro-'))){el.disabled=true;el.setAttribute('aria-label','Campo desactivado en el piloto');}});
  document.querySelectorAll('button[data-act]').forEach(el=>{if(!pilotActions.has(el.dataset.act)&&!(pilotProtected&&pilotProtectionActions.has(el.dataset.act)))el.disabled=true;});
  document.querySelectorAll('input[type="file"]').forEach(el=>{if(!(pilotProtected&&el.id.startsWith('pro-')))el.closest('label')?.remove();});
};
document.addEventListener('click',event=>{
  const link=event.target.closest('a');if(!link)return;
  const localBackup=pilotProtected&&link.hasAttribute('download')&&/^respaldo-radar-cifrado-\d{4}-\d{2}-\d{2}\.json$/.test(link.download)&&link.href.startsWith('blob:'+location.origin+'/');
  if(!localBackup){event.preventDefault();event.stopImmediatePropagation();toast('Enlace ficticio: no se abre ninguna postulación real.');}
},true);
document.addEventListener('input',event=>{if(event.target.disabled){event.preventDefault();event.stopImmediatePropagation();}},true);
document.addEventListener('change',event=>{if(event.target.disabled){event.preventDefault();event.stopImmediatePropagation();}},true);
S.pid=PERFILES.some(p=>p.id===S.pid)?S.pid:'perfil_a';
if(!TABS.some(t=>t[0]===S.tab))S.tab='vacantes';
PERFILES.forEach(p=>intelligenceViews[p.id]={country:'DO',source:'',geoStatus:'',experience:'',category:'',currency:'',period:'',minimum:'',unknown:true,years:'3',cv:'demo',sort:'priority'});
