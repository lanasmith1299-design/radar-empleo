'use strict';
const cvAdaptationBusy=new Set();
function cvAdaptationStamp(value){
  // Identificador de cambios para la interfaz, no un mecanismo criptográfico.
  let hash=2166136261;const text=String(value||'');
  for(let i=0;i<text.length;i++){hash^=text.charCodeAt(i);hash=Math.imul(hash,16777619);}
  return text.length+':'+(hash>>>0).toString(16);
}
function cvAdaptationMaster(){
  const bases=S.cvs.filter(item=>item.tipo!=='ajustado'&&String(item.contenido||'').trim());
  return bases.find(item=>item.principal)||bases[0];
}
function cvAdaptationAssessment(job){
  if(job.auto!=='cumple'&&job.estado!=='verificada')return {status:'none'};
  const master=cvAdaptationMaster();
  if(!master||!shortlistAssessment(job,{withoutCv:true}).ready)return {status:'none'};
  const raw=intelligenceJob(job),result=RadarIntelligence.match(raw,master.contenido,intelligenceProfile());
  if(!result.missing.length)return {status:'none'};
  const baseRevision=cvAdaptationStamp(master.contenido),jobRevision=cvAdaptationStamp(JSON.stringify([raw.puesto,raw.empresa,raw.descripcion,raw.ubicacion]));
  const saved=PS().paquetes[job.id]?.cvAdaptation,adapted=saved&&S.cvs.find(item=>item.id===saved.cvId);
  const current=adapted&&adapted.tipo==='ajustado'&&saved.baseId===master.id&&saved.baseRevision===baseRevision&&saved.jobRevision===jobRevision;
  return {status:current?'draft':'needed',master,missing:result.missing,found:result.found,baseRevision,jobRevision,adapted:current?adapted:null};
}
function vCvAdaptationBanner(job){
  const assessment=cvAdaptationAssessment(job);if(assessment.status==='none')return '';
  const draft=assessment.status==='draft';
  return '<section class="cv-adaptation '+(draft?'cv-adaptation-draft':'cv-adaptation-needed')+'" aria-label="'+(draft?'CV adaptado pendiente de revisión':'Revisión del CV maestro')+'"><strong>'+(draft?'Tu versión para esta vacante está preparada':'Tu CV maestro necesita revisión para esta vacante')+'</strong><p class="small">'+(draft?'Se creó una copia local. Revisa su contenido y las brechas antes de usarla.':'El anuncio menciona términos sin evidencia en tu CV: <strong>'+assessment.missing.map(esc).join(', ')+'</strong>. Esto no significa que no los conozcas: hay que confirmar los datos antes de añadirlos.')+'</p><p class="small">'+(draft?'El CV maestro se conserva íntegro.':'Radar puede ordenar primero las viñetas relacionadas y preparar una copia con las brechas aparte, sin IA ni envíos externos.')+'</p><button class="btn" type="button" data-cv-adapt="'+(draft?'review':'prepare')+'" data-id="'+esc(job.id)+'">'+(draft?'Revisar versión preparada':'Preparar copia para esta vacante')+'</button></section>';
}
function vCvAdaptationQueue(){
  const rows=S.jobs.map(job=>({job,assessment:cvAdaptationAssessment(job)})).filter(row=>row.assessment.status==='needed');
  if(!rows.length)return '';
  return '<section class="cv-adaptation cv-adaptation-needed" aria-label="Avisos del CV maestro"><strong>'+rows.length+' '+(rows.length===1?'vacante comprobada pide':'vacantes comprobadas piden')+' revisar tu CV maestro</strong><p class="small">Radar detectó requisitos sin evidencia en tu CV. Prepara una copia por oferta; las brechas se conservan para revisión.</p><details><summary>Ver avisos y preparar versiones</summary><ul>'+rows.map(({job})=>'<li><span>'+esc(job.puesto)+' · '+esc(job.empresa)+'</span> <button type="button" class="btn small" data-cv-adapt="prepare" data-id="'+esc(job.id)+'">Preparar copia</button></li>').join('')+'</ul></details></section>';
}
function cvAdaptationDraft(master,assessment){
  const terms=assessment.found.map(term=>term.toLowerCase());
  const score=line=>terms.reduce((total,term)=>total+(line.toLowerCase().includes(term)?1:0),0);
  // Solo cambia el orden de viñetas dentro del mismo bloque. No reescribe hechos,
  // secciones, empleos, fechas, contactos ni añade palabras que faltan.
  const lines=String(master.contenido).split('\n');
  for(let start=0;start<lines.length;){
    if(!/^\s*[-*•]\s+/.test(lines[start])){start++;continue;}
    let end=start+1;while(end<lines.length&&/^\s*[-*•]\s+/.test(lines[end]))end++;
    const indent=lines[start].match(/^\s*/)[0].length;
    const mixedIndent=lines.slice(start,end).some(line=>line.match(/^\s*/)[0].length!==indent);
    const continuation=end<lines.length&&lines[end].trim()&&!/^\s*#{1,6}\s/.test(lines[end]);
    if(mixedIndent||continuation){start=end;continue;}
    const ordered=lines.slice(start,end).map((line,index)=>({line,index,score:score(line)})).sort((a,b)=>b.score-a.score||a.index-b.index);
    lines.splice(start,end-start,...ordered.map(item=>item.line));start=end;
  }
  return lines.join('\n');
}
async function prepareCvAdaptation(jobId,options={}){
  if(!RadarProPrivacy.controller?.state.open)throw new Error('Desbloquea tus datos para preparar una copia.');
  const pid=S.pid,job=S.jobs.find(item=>item.id===jobId);let assessment=job&&cvAdaptationAssessment(job);
  if(options.baseId&&job&&(job.estado==='excluida'||intelligenceJob(job).perfiles?.[S.pid]?.estado==='excluida'||intelligenceJob(job).revision?.status==='closed'||intelligenceJob(job).tipo_oportunidad==='talent_pool'||RadarEvidence.costs(intelligenceJob(job)).status==='blocked'||RadarIntelligence.analyze(intelligenceJob(job),intelligenceState().country).geography.status==='ineligible'))throw Error('La oferta tiene una incompatibilidad explícita.');
  if(options.baseId&&job){const master=S.cvs.find(item=>item.id===options.baseId&&item.tipo!=='ajustado');if(master){const raw=intelligenceJob(job),result=RadarIntelligence.match(raw,master.contenido,intelligenceProfile());assessment={status:'needed',master,missing:result.missing,found:result.found,baseRevision:cvAdaptationStamp(master.contenido),jobRevision:applicationJobStamp(job)};}}
  if(!assessment||assessment.status!=='needed')throw new Error('La vacante o el CV cambiaron. Revisa el aviso actualizado.');
  if(S.d['cvc:'+assessment.master.id]!==undefined)throw new Error('Guarda primero los cambios pendientes del CV maestro.');
  const task=pid+':'+jobId;if(cvAdaptationBusy.has(task))throw new Error('La copia de esta vacante ya se está preparando.');
  cvAdaptationBusy.add(task);
  try{
  const profile=PS(pid),id='cv-vacante-'+crypto.randomUUID(),now=nowISO();
  const notes='Borrador local: solo se han priorizado viñetas existentes; no se han añadido habilidades ni reescrito hechos.\n\nSin evidencia en el CV maestro: '+assessment.missing.join(', ')+'. Confirma estos datos antes de añadirlos.\n\nLa preparación no elimina brechas ni garantiza el encaje.';
  profile.cvs[id]={id,nombre:'CV — '+job.empresa+' — '+job.puesto,tipo:'ajustado',baseId:assessment.master.id,vacanteId:job.id,contenido:cvAdaptationDraft(assessment.master,assessment),notas:notes,creado:now,actualizado:now};
  profile.paquetes[job.id]=Object.assign({},profile.paquetes[job.id]||{},{cvAjustadoId:id,cvNotas:notes,actualizado:now,cvAdaptation:{cvId:id,baseId:assessment.master.id,baseRevision:assessment.baseRevision,jobRevision:assessment.jobRevision}});
  await guardarStore(true);construir();
  if(S.pid===pid){S.selCv=id;S.cvPreview=false;S.tab='cvs';ls('tab','cvs');render();window.scrollTo(0,0);}
  return id;
  }finally{cvAdaptationBusy.delete(task);}
}
document.addEventListener('click',event=>{
  const button=event.target.closest('[data-cv-adapt]');if(!button)return;event.preventDefault();
  if(button.dataset.cvAdapt==='review'){
    const job=S.jobs.find(item=>item.id===button.dataset.id),assessment=job&&cvAdaptationAssessment(job);
    if(assessment?.status!=='draft')return;
    S.selCv=assessment.adapted.id;S.cvPreview=false;S.tab='cvs';ls('tab','cvs');render();window.scrollTo(0,0);return;
  }
  button.disabled=true;prepareCvAdaptation(button.dataset.id).catch(error=>{button.disabled=false;toast(error.message||String(error),'bad');});
});
