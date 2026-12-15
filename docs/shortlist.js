'use strict';
function shortlistVerification(job){
  const raw=intelligenceJob(job),revision=raw.revision||{},checked=Date.parse(revision.checked_at||''),age=Date.now()-checked;
  const recent=revision.status==='accessible'&&['accepting','listed'].includes(revision.application_status)&&revision.identity==='same_posting'&&Number.isFinite(checked)&&age>=-300000&&age<=48*3600000;
  const manual=job.estado==='verificada';
  const label=revision.status==='closed'?'El original indica que está cerrada':recent?(manual?'Verificada por ti · original comprobado':'Preseleccionada · original comprobado'):manual?'Verificada por ti · sin comprobación automática reciente':'Sin comprobación automática reciente';
  const detail=recent?'Radar identificó el anuncio original y aplicó tus filtros. El formulario no se ha probado automáticamente.':manual?'Se conserva tu verificación manual importada. Radar no ha confirmado automáticamente su vigencia actual.':'Falta una comprobación automática reciente del anuncio original.';
  return {recent,manual,label,detail};
}
function shortlistAssessment(job,options={}){
  if(['postulada','evaluacion','entrevista','oferta','contratada','entrenamiento','empleada','rechazada','descartada'].includes(job.etapa))return {ready:false,reason:'Ya pertenece al seguimiento'};
  if(job.estado==='excluida'||job.yaNo)return {ready:false,reason:'Excluida o ya no aparece en la fuente'};
  const raw=intelligenceJob(job),info=RadarIntelligence.analyze(raw,intelligenceState().country);
  if(raw.perfiles?.[S.pid]?.estado==='excluida')return {ready:false,reason:raw.perfiles[S.pid].motivo||'Incompatibilidad explícita en el análisis actual'};
  if(raw.revision?.status==='closed')return {ready:false,reason:'El anuncio original está cerrado, aunque antes estuviera verificado'};
  const cost=RadarEvidence.costs(raw);
  if(cost.status==='blocked')return {ready:false,reason:'Requiere gastos adelantados del candidato'};
  if(['talent_pool','different_or_general'].includes(raw.revision?.application_status))return {ready:false,reason:'El destino es otro puesto o un banco de talento'};
  if(job.estado!=='verificada'&&cost.status!=='confirmed')return {ready:false,reason:'Cero gastos iniciales sin confirmar'};
  if(raw.criterios_version==='personal-2026-12-15'&&job.estado!=='verificada'){
    const published=Date.parse(raw.publicada_original||raw.revision?.date_posted||raw.publicada_fuente||raw.publicada||'');
    if(!Number.isFinite(published))return {ready:false,reason:'Fecha original de publicación sin confirmar para la búsqueda urgente'};
    if(published>Date.now()+300000)return {ready:false,reason:'Fecha de publicación futura; necesita confirmación'};
    if(Date.now()-published>7*86400000)return {ready:false,reason:'Fuera del lote reciente de 7 días; conservada con su fecha real'};
    if(/linkedin/i.test(raw.fuente||'')||/linkedin\.com\//i.test(raw.url_fuente||raw.url||'')){
      const count=raw.competencia?.cantidad;
      const observed=Date.parse(raw.competencia?.observado_en||'');
      if(!Number.isInteger(count)||!Number.isFinite(observed)||observed>Date.now()+300000||Date.now()-observed>86400000)return {ready:false,reason:'Competencia en LinkedIn no verificable o desactualizada; fuera del lote principal'};
      if(count>50)return {ready:false,reason:'Más de 50 solicitudes visibles; fuera del lote principal'};
    }
  }
  const first=Date.parse(raw.vista_primera_vez||job.creada||'');
  if(Number.isFinite(first)&&Date.now()-first>10*86400000&&job.estado!=='verificada')return {ready:false,reason:'Fuera de la ventana de novedades; conservada en historial'};
  if(info.geography.status!=='eligible')return {ready:false,reason:info.geography.label};
  if(job.estado!=='verificada'){
    if(raw.revision?.status!=='accessible')return {ready:false,reason:raw.revision?.reason||'Anuncio original aún no comprobable automáticamente'};
    if(!shortlistVerification(job).recent)return {ready:false,reason:'Comprobación del anuncio necesita actualizarse'};
    if(raw.revision.location_source!=='original')return {ready:false,reason:'País del candidato sin confirmar en la publicación original'};
    if(raw.revision.remote_source!=='original')return {ready:false,reason:'Modalidad totalmente remota sin confirmar en la publicación original'};
    if((raw.perfiles?.[S.pid]?.estado||job.auto)!=='cumple')return {ready:false,reason:'Las reglas individuales aún tienen dudas'};
    if(!job.descripcionCompleta||job.descripcionTruncada)return {ready:false,reason:'Descripción insuficiente para preseleccionar'};
    if(!['no-voz','administrativo'].includes(job.canal))return {ready:false,reason:'Canales de trabajo no confirmados'};
    if(raw.criterios_version==='personal-2026-12-15'&&!(raw.perfiles?.[S.pid]?.filtro||[]).some(rule=>rule.regla==='Base fija mensual'&&rule.resultado==='cumple'))return {ready:false,reason:'Base fija objetivo de US$1,400/mes sin confirmar'};
    if(Number(P().pagoMin)>0&&(info.salary.hourlyMin==null||info.salary.hourlyMin<Number(P().pagoMin)))return {ready:false,reason:'Mínimo salarial no confirmado'};
  }
  if(info.experience.min!=null&&intelligenceState().years==='')return {ready:false,reason:'Falta confirmar años relevantes para este requisito'};
  if(info.experience.min!=null&&Number(intelligenceState().years)<info.experience.min)return {ready:false,reason:'Experiencia confirmada inferior al requisito'};
  if(options.withoutCv)return {ready:true,reason:'Anuncio y reglas comprobables; falta evaluar el CV'};
  const resume=intelligenceCv();
  if(!resume?.contenido)return {ready:false,reason:'Se necesita un CV guardado localmente para evaluar el encaje real'};
  const result=RadarIntelligence.match(raw,resume.contenido,intelligenceProfile());
  if(result.score==null||result.score<75||result.coverage<60)return {ready:false,reason:'Matching insuficiente o poca evidencia en el CV'};
  return {ready:true,score:result.score,reason:'País, reglas y encaje comprobables. '+(job.estado==='verificada'?'Verificada por ti.':'Anuncio identificado automáticamente; confirma el formulario al decidir postular.')};
}
function shortlistJobs(){
  const unique=new Set();
  return S.jobs.map(job=>({job,assessment:shortlistAssessment(job)})).filter(row=>row.assessment.ready).sort((first,second)=>String(intelligenceJob(second.job).vista_primera_vez||second.job.creada||'').localeCompare(String(intelligenceJob(first.job).vista_primera_vez||first.job.creada||''))||second.assessment.score-first.assessment.score).filter(({job})=>{const key=(job.empresa+'|'+job.puesto).toLowerCase().trim();if(unique.has(key))return false;unique.add(key);return true;}).map(row=>row.job);
}
function vShortlistSummary(){
  const recommended=shortlistJobs(),waiting=S.jobs.filter(job=>!shortlistAssessment(job).ready&&job.estado!=='excluida'&&!EN_PROCESO.includes(job.etapa));
  const automatic=recommended.filter(job=>shortlistVerification(job).recent).length,manualOnly=recommended.filter(job=>!shortlistVerification(job).recent&&shortlistVerification(job).manual).length;
  const cvMessage=intelligenceCv()?.contenido?'Tu CV está disponible para el matching privado. Las ofertas que aún tienen dudas permanecen fuera de esta bandeja.':'Guarda tu CV en Mis CVs para que Radar pueda evaluar tu encaje sin enviarlo fuera del dispositivo.';
  const reasons={};waiting.forEach(job=>{const reason=shortlistAssessment(job).reason;reasons[reason]=(reasons[reason]||0)+1;});
  return '<section class="card pad stack"><div class="row between"><div><span class="eyebrow">RADAR FILTRA POR TI</span><h2>'+recommended.length+' oportunidades preseleccionadas</h2></div><span class="pill p-acc">Sin límite de recomendaciones</span></div><p class="small">Con comprobación automática reciente: <strong>'+automatic+'</strong> · Con tu verificación manual conservada, sin comprobación automática reciente: <strong>'+manualOnly+'</strong>.</p><p class="muted small">Esta bandeja aplica el matching a originales comprobados automáticamente y a tus verificaciones manuales guardadas. Conservar una revisión manual no confirma de nuevo la vigencia del anuncio. Las ofertas automáticas con dudas quedan fuera; aquí decides cuáles te interesan.</p>'+(recommended.length?'':'<div class="note">Hoy no hay ofertas con evidencia suficiente. No rellenamos la selección con vacantes dudosas. '+cvMessage+'</div>')+'<details><summary>Diagnóstico automático · archivo secundario, sin borrar datos</summary><ul class="small">'+Object.entries(reasons).map(([reason,count])=>'<li>'+esc(reason)+' ('+count+')</li>').join('')+'</ul><p class="muted small">La comprobación se realiza durante las búsquedas del servidor; no se ejecuta al abrir esta pantalla. Si un sitio bloquea el acceso automático, su oferta no se presenta como comprobada por Radar. Tus revisiones manuales permanecen identificadas aparte.</p></details></section>';
}
function vRadarDates(job){const raw=intelligenceJob(job),first=raw.vista_primera_vez||job.creada,last=raw.revision?.checked_at;const format=value=>Number.isFinite(Date.parse(value||''))?new Date(value).toLocaleString('es-DO',{timeZone:'America/Santo_Domingo',dateStyle:'medium',timeStyle:'short'}):'No registrada';const checked=raw.revision?.status==='accessible',label=checked?'Último acceso al original comprobado:':'Último intento automático:';const pub=RadarEvidence.publication(raw);return '<div class="radar-dates small"><span><strong>Publicada:</strong> '+esc(pub.original||pub.source?(pub.original||pub.source).toLocaleDateString('es-DO',{timeZone:'America/Santo_Domingo',dateStyle:'medium'}):'Fecha desconocida')+' · '+esc(pub.label)+'</span><span><strong>En Radar desde:</strong> '+esc(format(first))+'</span><span><strong>'+label+'</strong> '+esc(format(last))+(last&&!checked?' · sin confirmar':'')+'</span>'+(job.estado==='verificada'?'<span>Verificación manual guardada por ti.</span>':'')+'</div>';}
