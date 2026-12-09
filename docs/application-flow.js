'use strict';
function applicationJobStamp(job){const raw=intelligenceJob(job);return cvAdaptationStamp(JSON.stringify([raw.puesto,raw.empresa,raw.descripcion,raw.ubicacion]));}
function applicationCvReviewed(job){
  const p=PS().paquetes[job.id],c=p?.cvAjustadoId&&cv(p.cvAjustadoId),r=p?.cvReviewed,base=c?.baseId&&cv(c.baseId);
  return !!(c&&r&&base&&r.cvId===c.id&&r.cvStamp===cvAdaptationStamp(c.contenido)&&r.baseStamp===cvAdaptationStamp(base.contenido)&&r.jobStamp===applicationJobStamp(job));
}
function applicationAlreadySent(job){return !!job.fechaPostulacion||['postulada','evaluacion','entrevista','oferta','contratada','entrenamiento','empleada','rechazada'].includes(job.etapa);}
async function prepareApplicationCv(jobId,baseId){
  if(!RadarProPrivacy.controller?.state.open)throw Error('Desbloquea tus datos para continuar.');
  const target=job(jobId),base=cv(baseId),raw=target&&intelligenceJob(target);
  if(!target||!base||base.tipo==='ajustado'||!String(base.contenido||'').trim())throw Error('Elige un CV base con contenido.');
  if(raw.revision?.status==='closed'||raw.tipo_oportunidad==='talent_pool'||raw.perfiles?.[S.pid]?.estado==='excluida'||RadarIntelligence.analyze(raw,intelligenceState().country).geography.status==='ineligible'||RadarEvidence.costs(raw).status==='blocked'||target.estado==='excluida')throw Error('La oferta tiene una incompatibilidad explícita; no se prepara como postulación activa.');
  if(S.d['cvc:'+base.id]!==undefined)throw Error('Guarda primero los cambios del CV base.');
  const p=PS().paquetes[jobId],saved=p?.cvAdaptation,current=saved&&cv(saved.cvId);
  if(current&&saved.baseId===base.id&&saved.baseRevision===cvAdaptationStamp(base.contenido)&&saved.jobRevision===applicationJobStamp(target)){
    S.selCv=current.id;S.cvPreview=false;S.tab='cvs';render();return current.id;
  }
  return prepareCvAdaptation(jobId,{baseId});
}
async function reviewApplicationCv(jobId){
  const target=job(jobId),p=PS().paquetes[jobId],c=p?.cvAjustadoId&&cv(p.cvAjustadoId),base=c?.baseId&&cv(c.baseId);
  if(!target||!c||!base)throw Error('Prepara primero una copia del CV para esta oferta.');
  if(S.d['cvc:'+c.id]!==undefined||S.d['cvc:'+base.id]!==undefined)throw Error('Guarda los cambios del CV antes de confirmar la revisión.');
  await guardarPaquete(jobId,{cvReviewed:{cvId:c.id,cvStamp:cvAdaptationStamp(c.contenido),baseStamp:cvAdaptationStamp(base.contenido),jobStamp:applicationJobStamp(target),reviewedAt:nowISO()}});
  toast('Revisión del CV guardada. Esto no confirma las brechas ni envía una solicitud.');
}
function vApplicationLocal(job,baseId){
  const p=PS().paquetes[job.id],copy=p?.cvAjustadoId&&cv(p.cvAjustadoId),reviewed=applicationCvReviewed(job);
  return '<section class="note" aria-label="Preparación local de la postulación"><strong>Preparar sin IA</strong><p>Radar puede priorizar viñetas existentes y guardar una copia por vacante. No añade experiencia ni habilidades. Revisa las brechas antes de usarla.</p><div class="row"><button type="button" class="btn" data-application-prepare="'+esc(job.id)+'" data-base="'+esc(baseId)+'">'+(copy?'Abrir o actualizar copia local':'Preparar copia local')+'</button>'+(copy?'<button type="button" class="btn" data-application-review="'+esc(job.id)+'">'+(reviewed?'CV revisado por ti':'Confirmar CV revisado')+'</button><button type="button" class="btn" data-application-text="'+esc(copy.id)+'">Descargar texto</button>':'')+'</div>'+(copy?'<p>'+esc(reviewed?'Revisión guardada para esta versión.':'Revisa la copia y confirma su contenido. Editar el CV, el maestro o la vacante deja pendiente otra revisión.')+'</p>':'')+'</section>';
}
function vCvApplicationActions(c){
  if(c.tipo!=='ajustado'||!c.vacanteId||!job(c.vacanteId))return '';
  const active=PS().paquetes[c.vacanteId]?.cvAjustadoId===c.id;
  return '<div class="row">'+(active?'<button type="button" class="btn" data-application-review="'+esc(c.vacanteId)+'">Confirmar CV revisado</button>':'<span class="small">Versión anterior; la postulación muestra la copia activa.</span>')+'<button type="button" class="btn" data-act="irPostular" data-id="'+esc(c.vacanteId)+'">Volver a esta postulación</button><button type="button" class="btn" data-application-text="'+esc(c.id)+'">Descargar texto</button></div>';
}
document.addEventListener('click',event=>{
  const prepare=event.target.closest('[data-application-prepare]'),review=event.target.closest('[data-application-review]'),download=event.target.closest('[data-application-text]');
  if(!prepare&&!review&&!download)return;event.preventDefault();
  if(download){const c=cv(download.dataset.applicationText);if(c)guardarArchivo(nombreArchivo(c.nombre)+'.txt',Promise.resolve(new Blob([cvTexto(dv('cvc:'+c.id,c.contenido))],{type:'text/plain;charset=utf-8'})));return;}
  const operation=prepare?()=>prepareApplicationCv(prepare.dataset.applicationPrepare,prepare.dataset.base):()=>reviewApplicationCv(review.dataset.applicationReview);
  operation().catch(error=>toast(error.message||String(error),'bad'));
});
