'use strict';
const catalogCategories={listas:'Listas para decidir',compatibles:'Pasan reglas preliminares',datos:'Información por confirmar',manuales:'Revisión manual guardada',excluidas:'Descartadas con motivo',cerradas:'Original cerrado',talento:'Bancos de talento',proceso:'En seguimiento'};
let catalogAnalysisCache=null;
function catalogRecentCompatible(row){
  if(!['listas','compatibles'].includes(row.assessment.category))return false;
  const raw=intelligenceJob(row.job),published=Date.parse(raw.publicada_original||raw.revision?.date_posted||raw.publicada_fuente||raw.publicada||'');
  return Number.isFinite(published)&&published<=Date.now()+300000&&Date.now()-published<=7*86400000;
}
const catalogDefaults=new Set();
function scrollVacancySection(id,focus=false){
  const element=document.getElementById(id);if(!element)return;
  if(focus&&element.focus)element.focus({preventScroll:true});
  const top=element.getBoundingClientRect().top+window.scrollY-(document.querySelector('.top')?.getBoundingClientRect().height||0)-16;
  window.scrollTo(0,Math.max(0,top));
}
function focusVacancyResults(){
  const list=document.querySelector('[data-keep="jobs"]');if(list)list.scrollTop=0;
  scrollVacancySection('vacancy-results-title',true);
}
function vVacancyResultsHeading(count){
  const legacy={recomendadas:'Preseleccionadas',verificada:'Verificadas por ti',pendiente:'Información pendiente',excluida:'Descartadas',proceso:'Mis postulaciones',entrenamiento:'En entrenamiento',todas:'Historial completo'};
  const label=S.filtro==='catalogo:recientes'?'Compatibles recientes · comprobaciones pendientes':S.filtro.startsWith('catalogo:')?(catalogCategories[S.filtro.slice(9)]||'Catálogo completo'):(legacy[S.filtro]||'Vacantes');
  return '<div class="row between results-heading"><div><h2 id="vacancy-results-title" tabindex="-1">'+esc(label)+' · '+esc(nombreP())+'</h2><p class="small" role="status">'+count+' '+(count===1?'resultado':'resultados')+' con los filtros actuales</p></div><button class="btn small" type="button" data-catalog-top>Volver a las categorías</button></div><p class="muted small">El porcentaje indica compatibilidad estimada con tu CV, no probabilidad de respuesta ni contratación. El orden recomendado combina encaje, cobertura de datos, país y comprobación del original.</p>';
}
function catalogAssessment(job){
  const raw=intelligenceJob(job);
  const current=raw.perfiles?.[S.pid];
  if(EN_PROCESO.includes(job.etapa))return {category:'proceso',reason:'Se conserva tu etapa y seguimiento guardados.'};
  if(raw.tipo_oportunidad==='talent_pool'||raw.revision?.application_status==='talent_pool')return {category:'talento',reason:'Banco de talento u oportunidad permanente; no confirma una vacante concreta disponible.'};
  if(RadarEvidence.costs(raw).status==='blocked')return {category:'excluidas',reason:'No cumple cero gastos adelantados: '+RadarEvidence.costs(raw).evidence};
  if(raw.revision?.status==='closed')return {category:'cerradas',reason:raw.revision.reason||'El anuncio original indica que está cerrado.'};
  if(job.estado==='excluida'||['rechazada','descartada'].includes(job.etapa))return {category:'excluidas',reason:job.motivoEstado||'Decisión de descarte guardada en este perfil.'};
  if((current?.estado||job.auto)==='excluida')return {category:'excluidas',reason:current?.motivo||job.motivoEstado||'Incompatibilidad explícita con las reglas del perfil.'};
  const ready=shortlistAssessment(job);
  if(ready.ready)return {category:'listas',reason:shortlistVerification(job).detail,score:ready.score};
  if(job.estado==='verificada')return {category:'manuales',reason:'Se conserva tu revisión manual. '+ready.reason+'. Los datos pendientes siguen identificados.'};
  const resume=intelligenceCv(),info=RadarIntelligence.analyze(raw,intelligenceState().country);
  const match=resume?.contenido?RadarIntelligence.match(raw,resume.contenido,intelligenceProfile()):null;
  if(info.geography.status==='ineligible')return {category:'excluidas',reason:info.geography.label+' · '+info.geography.evidence,score:match?.score};
  const rules=current?.estado||job.auto||((job.filtro||[]).some(rule=>rule.resultado==='no cumple')?'excluida':(job.filtro||[]).length&&(job.filtro||[]).every(rule=>rule.resultado==='cumple')?'cumple':'revisar');
  if(rules==='excluida')return {category:'excluidas',reason:(job.filtro||[]).filter(rule=>rule.resultado==='no cumple').map(rule=>rule.regla+': '+rule.detalle).join('; ')};
  if(rules==='cumple'&&info.geography.status==='eligible')return {category:'compatibles',score:match?.score,reason:'Pasa las reglas preliminares del perfil. '+ready.reason+'. El matching y la comprobación del original son pasos separados; no se presenta como verificada.'};
  const reason=!resume?.contenido?'No hay un CV con contenido disponible en este perfil para calcular el matching.':rules==='revisar'?(job.motivoEstado||'Faltan datos del anuncio para confirmar sus requisitos.'):ready.reason;
  return {category:'datos',reason,score:match?.score,coverage:match?.coverage};
}
function catalogRows(){
  const state=intelligenceState(),resume=intelligenceCv(),minute=Math.floor(Date.now()/60000);
  if(catalogAnalysisCache&&catalogAnalysisCache.minute===minute&&catalogAnalysisCache.source===S.data&&catalogAnalysisCache.jobs===S.jobs&&catalogAnalysisCache.pid===S.pid&&catalogAnalysisCache.country===state.country&&catalogAnalysisCache.years===state.years&&catalogAnalysisCache.resume===resume?.contenido&&catalogAnalysisCache.minimum===P().pagoMin)return catalogAnalysisCache.rows;
  const rows=S.jobs.map(job=>({job,assessment:catalogAssessment(job)}));
  catalogAnalysisCache={jobs:S.jobs,minute,source:S.data,pid:S.pid,country:state.country,years:state.years,resume:resume?.contenido,minimum:P().pagoMin,rows};return rows;
}
function catalogActivateDefault(){
  if(!S.data?.reanalisis||catalogDefaults.has(S.pid)||!intelligenceCv()?.contenido)return;
  const rows=catalogRows();catalogDefaults.add(S.pid);
  if(S.filtro==='recomendadas'&&!rows.some(row=>row.assessment.category==='listas'))S.filtro=rows.some(row=>row.assessment.category==='compatibles')?'catalogo:compatibles':'catalogo:datos';
}
function vCatalogAnalysis(){
  const rows=catalogRows(),counts=Object.fromEntries(Object.keys(catalogCategories).map(key=>[key,0]));rows.forEach(row=>counts[row.assessment.category]++);
  const cvCounts=PERFILES.map(profile=>{const cvs=Object.values(STORE.perfiles[profile.id]?.cvs||{});return esc(profile.nombre)+': '+cvs.length+' CVs ('+cvs.filter(cv=>String(cv.contenido||'').trim()).length+' con contenido)';}).join(' · ');
  return '<section class="card pad stack" id="catalog-overview" aria-label="Análisis del catálogo por perfil"><div><span class="eyebrow">CATÁLOGO ANTERIOR Y BÚSQUEDAS NUEVAS</span><h2>'+rows.length+' vacantes analizadas para '+esc(nombreP())+'</h2></div><p class="small">'+cvCounts+'. El matching utiliza el CV de este perfil únicamente en el navegador.</p><p class="muted small">Las compatibles preliminares siguen en comprobación: un buen encaje no confirma que el anuncio original esté abierto. Las categorías muestran el resultado del análisis; no son una lista de tareas para que filtres las ofertas.</p><div class="catalog-categories">'+Object.entries(catalogCategories).map(([key,label])=>'<button class="tile" type="button" data-act="filtro" data-id="catalogo:'+key+'" aria-pressed="'+(S.filtro==='catalogo:'+key)+'"><span class="lbl">'+label+'</span><strong class="num">'+counts[key]+'</strong></button>').join('')+'</div><button class="btn small" type="button" data-act="filtro" data-id="catalogo:todas">Ver todas las analizadas ('+rows.length+')</button></section>';
}
function catalogMissing(job){
  const raw=intelligenceJob(job),items=(raw.perfiles?.[S.pid]?.filtro||job.filtro||[]).filter(rule=>rule.resultado==='no se sabe').map(rule=>({name:rule.regla,detail:rule.detalle||'Dato no publicado'}));
  if(RadarEvidence.costs(raw).status==='unknown')items.push({name:'Cero gastos adelantados',detail:RadarEvidence.costs(raw).evidence});
  if(!['accepting','listed'].includes(raw.revision?.application_status))items.push({name:'Aceptación de solicitudes',detail:raw.revision?.reason||'No hay evidencia de que acepte postulaciones para el mismo puesto.'});
  if(!shortlistVerification(job).recent)items.push({name:'Vigencia del original',detail:raw.revision?.reason||'No hay comprobación automática reciente del original.'});
  if(job.yaNo)items.push({name:'Presencia en la fuente',detail:'No figuraba en una búsqueda anterior. Esto no confirma que el original esté cerrado; se conserva hasta comprobarlo.'});
  if(raw.revision?.location_source!=='original')items.push({name:'País en el original',detail:'La ubicación de la bolsa no confirma por sí sola la elegibilidad en el anuncio original.'});
  if(raw.revision?.remote_source!=='original')items.push({name:'Modalidad remota en el original',detail:'No se ha confirmado automáticamente que el trabajo sea totalmente remoto.'});
  const info=RadarIntelligence.analyze(raw,intelligenceState().country),resume=intelligenceCv();
  if(info.experience.min!=null&&intelligenceState().years==='')items.push({name:'Experiencia confirmada',detail:'El anuncio menciona '+info.experience.min+' años mínimos; Radar no los infiere del CV.'});
  if(!resume?.contenido)items.push({name:'CV para matching',detail:'Este perfil no tiene un CV con contenido disponible.'});
  const unique=new Map();items.forEach(item=>unique.set(item.name,item));return [...unique.values()];
}
function vCatalogMissingSummary(job){
  if(catalogAssessment(job).category!=='datos')return '';
  const missing=catalogMissing(job);return '<span class="small">Falta confirmar: '+missing.slice(0,3).map(item=>esc(item.name)).join(', ')+(missing.length>3?' y '+(missing.length-3)+' datos más':'')+'.</span>';
}
function vCatalogResult(job){
  const assessment=catalogAssessment(job),missing=['datos','compatibles','manuales'].includes(assessment.category)?catalogMissing(job):[];
  return '<section class="note" aria-label="Resultado del análisis"><strong>'+catalogCategories[assessment.category]+'</strong><p class="small">'+esc(assessment.reason)+(assessment.score!=null?' · Matching orientativo: '+assessment.score+'%.':'')+'</p>'+(missing.length?'<strong class="small">Datos que siguen sin confirmar</strong><ul class="small">'+missing.map(item=>'<li><strong>'+esc(item.name)+':</strong> '+esc(item.detail)+'</li>').join('')+'</ul>':'')+(['datos','compatibles'].includes(assessment.category)&&!['talent_pool','different_or_general'].includes(intelligenceJob(job).revision?.application_status)?'<button class="btn" type="button" data-catalog-verify="'+esc(job.id)+'">Marcar como verificada por mí</button>':'')+(job.revisionManual?'<p class="small">Guardaste una decisión manual sobre estos datos pendientes. No se ha convertido en comprobación automática.</p>':'')+'</section>';
}
function catalogConfirmManual(jobId){
  const pid=S.pid,job=S.jobs.find(item=>item.id===jobId);
  if(!job||['talent_pool','different_or_general'].includes(intelligenceJob(job).revision?.application_status)||!['datos','compatibles'].includes(catalogAssessment(job).category))throw new Error('Esta oferta no admite esta acción: revisa su clasificación actual.');
  const missing=catalogMissing(job);
  confirmar('Decidir con información pendiente','Siguen sin confirmar: '+missing.map(item=>item.name).join(', ')+'. Al continuar guardas tu decisión de aceptar esas incertidumbres para este perfil. El anuncio no se marcará como comprobado automáticamente ni se enviará una postulación.','Marcar como verificada por mí',()=>{
    const current=S.jobs.find(item=>item.id===jobId);
    if(S.pid!==pid||!current||!['datos','compatibles'].includes(catalogAssessment(current).category)){toast('El perfil o la vacante cambiaron; revisa la decisión.','bad');return;}
    const accepted=catalogMissing(current);
    return guardarJob(jobId,{estado:'verificada',revisionManual:{fecha:nowISO(),datosPendientesAceptados:accepted},motivoEstado:'Revisión manual: decidiste continuar con los datos pendientes indicados.'}).then(()=>{if(S.pid===pid){S.filtro='verificada';S.selJob=jobId;render();}}).catch(()=>{});
  });
}
document.addEventListener('click',event=>{const button=event.target.closest('[data-catalog-verify]');if(!button)return;event.preventDefault();try{catalogConfirmManual(button.dataset.catalogVerify);}catch(error){toast(error.message||String(error),'bad');}});
document.addEventListener('click',event=>{if(!event.target.closest('[data-catalog-top]'))return;event.preventDefault();scrollVacancySection('catalog-overview');});
