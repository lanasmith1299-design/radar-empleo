'use strict';
(function(root){
  function date(value){
    if(value==null||value==='')return null;
    const n=Number(value),v=typeof value==='number'||/^\d{9,13}$/.test(String(value))?(n<1e12?n*1000:n):/^\d{4}-\d{2}-\d{2}$/.test(value)?value+'T12:00:00-04:00':value;
    const d=new Date(v);return Number.isFinite(d.getTime())?d:null;
  }
  function publication(job,now=Date.now()){
    const original=date(job.publicada_original||job.revision?.date_posted),source=date(job.publicada_fuente||job.publicada);
    const chosen=original||source,valid=chosen&&chosen.getTime()<=now+300000;
    const days=valid?Math.max(0,Math.floor((now-chosen.getTime())/86400000)):null;
    return {original,source,days,score:days==null?0:days<=1?100:days<=3?85:days<=7?65:days<=14?40:days<=30?15:5,label:!chosen?'Fecha desconocida':!valid?'Fecha futura por confirmar':days===0?'Hoy':days===1?'Ayer':'Hace '+days+' días',different:!!(original&&source&&original.toISOString().slice(0,10)!==source.toISOString().slice(0,10))};
  }
  function destination(raw,fallback=''){
    const r=raw.revision||{},blocked=r.status==='closed'||['closed','talent_pool','different_or_general'].includes(r.application_status);
    const original=r.status==='accessible'&&r.identity==='same_posting'&&(raw.url_original||r.url);
    // Legacy originals remain available as evidence, without a new verification label.
    const url=original||raw.url_original||raw.url_fuente||raw.url||fallback;
    let safe='';try{const u=new URL(url);if(u.protocol==='https:'&&!u.username&&!u.password)safe=u.href;}catch{}
    return {url:safe,blocked,official:!!original,label:blocked?'Consultar destino · vacante no confirmada':original?'Abrir vacante original ↗':'Abrir publicación · destino sin confirmar ↗'};
  }
  function costs(job){
    if(job.costos)return job.costos;
    const rules=Object.values(job.perfiles||{}).flatMap(p=>p.filtro||[]),rule=rules.find(r=>r.regla==='Cero gastos adelantados');
    if(rule)return {status:rule.resultado==='no cumple'?'blocked':rule.resultado==='cumple'?'confirmed':'unknown',equipment:'unspecified',evidence:rule.detalle};
    const text=String(job.descripcion_txt||job.descripcion||'').toLowerCase(),clauses=text.split(/[.!?;\n]+|\bbut\b|\bhowever\b|\bpero\b/);
    const bad=clauses.find(c=>!/\b(?:do(?:es)? not|never) (?:charge|ask|require)/.test(c)&&/(?:equipment|laptop|software|training|background check|shipping|customs|onboarding|registration)/.test(c)&&/(?:you|candidates?|applicants?)[^.]{0,45}(?:must pay|pay for|purchase|buy|responsible for)|purchase[^.]{0,70}reimburs|(?:send|receive)[^.]{0,40}(?:check|cheque)|(?:security )?deposit|(?:registration|activation|onboarding|training|background check) fee|at your expense/.test(c.replace(/\b(?:no|without)\s+(?:any\s+)?(?:registration |training |onboarding )?fees?\b/g,'')));
    if(bad)return {status:'blocked',equipment:'upfront_cost',evidence:bad.trim().slice(0,240)};
    const free=text.match(/no (?:upfront|initial) (?:costs?|payments?|fees?)|all equipment provided at no cost/);
    return {status:free?'confirmed':'unknown',equipment:'unspecified',evidence:free?.[0]||'Costos y política de equipos aún sin confirmar'};
  }
  root.RadarEvidence={date,publication,destination,costs};
  if(typeof module!=='undefined')module.exports=root.RadarEvidence;
})(globalThis);

function vJobEvidence(job){
  const raw=intelligenceJob(job),r=raw.revision||{},p=RadarEvidence.publication(raw),d=RadarEvidence.destination(raw,job.url),c=RadarEvidence.costs(raw);
  const format=value=>value?value.toLocaleDateString('es-DO',{timeZone:'America/Santo_Domingo',dateStyle:'medium'}):'No publicada';
  const source=safeUrl(raw.url_fuente||raw.descubrimiento?.url||raw.url),status=r.status==='closed'?'Cerrada':r.application_status==='talent_pool'?'Banco de talento · no es esta vacante':r.application_status==='different_or_general'?'Otro puesto o portal general':r.status==='accessible'&&['accepting','listed'].includes(r.application_status)?'Publicación del mismo puesto activa · formulario no enviado':'Aceptación de solicitudes sin confirmar';
  return '<section class="intel-detail stack" aria-label="Procedencia y vigencia"><h3>Publicación, destino y costos</h3><p class="small"><strong>Detectada en:</strong> '+esc(raw.fuente||job.fuente||'No indicada')+' · '+(raw.descubrimiento?.status==='listed'?'Publicada al consultar la fuente':'Estado actual de la fuente sin confirmar')+'</p><p class="small"><strong>Publicada en la fuente:</strong> '+esc(format(p.source))+'<br><strong>Publicada por el empleador:</strong> '+esc(format(p.original))+'<br><strong>Antigüedad:</strong> '+esc(p.label)+(p.different?' · Las fechas difieren; se prioriza la del empleador.':'')+'</p><p class="small"><strong>Estado del destino:</strong> '+esc(status)+'<br>'+esc(r.reason||'Sin comprobación automática')+'</p><p class="small"><strong>Cero gastos adelantados:</strong> '+esc(c.status==='blocked'?'No cumple':c.status==='confirmed'?'Declarado en el anuncio':'Por confirmar')+'<br>'+esc(c.evidence)+'</p>'+(source&&source!==d.url?'<a class="small" href="'+esc(source)+'" target="_blank" rel="noopener noreferrer">Consultar publicación en la fuente de descubrimiento ↗</a>':'')+'<p class="muted small">Una página accesible o un formulario de otro puesto no confirma esta vacante. La comprobación automática no envía solicitudes ni garantiza que el formulario pueda completarse.</p></section>';
}
