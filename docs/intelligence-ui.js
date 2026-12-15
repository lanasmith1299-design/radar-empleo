'use strict';
const intelligenceViews={};
function intelligenceYears(){try{return localStorage.getItem('radar.intel.years.'+S.pid)||'';}catch{return '';}}
function intelligenceState(){return intelligenceViews[S.pid]||(intelligenceViews[S.pid]={country:'DO',source:'',geoStatus:'',experience:'',category:'',currency:'',period:'',minimum:'',unknown:true,years:intelligenceYears(),cv:'',sort:'match'});}
let intelligenceSourceData=null,intelligenceSourceIndex=new Map();
function intelligenceJob(job){if(intelligenceSourceData!==S.data){intelligenceSourceData=S.data;intelligenceSourceIndex=new Map(((S.data&&S.data.vacantes)||[]).map(item=>[item.id,item]));}const original=intelligenceSourceIndex.get(job.id);return Object.assign({},original||{},job,{revision:original?.revision||job.revision,costos:original?.costos||job.costos,url_original:original?.url_original||job.url_original,publicada_fuente:original?.publicada_fuente||original?.publicada||job.publicada_fuente,publicada_original:original?.publicada_original||job.publicada_original,tipo_oportunidad:original?.tipo_oportunidad||job.tipo_oportunidad,ubicacion:original?.ubicacion||job.ubicacion||'',pago_texto:original?.pago_texto||job.pago||'',filtro:original?.perfiles?.[S.pid]?.filtro||job.filtro||[]});}
function intelligenceProfile(){return Object.assign({},P(),{country:intelligenceState().country,years:intelligenceState().years});}
function intelligenceCv(){const usable=S.cvs.filter(item=>String(item.contenido||'').trim());return usable.find(item=>item.id===intelligenceState().cv)||usable.find(item=>item.principal)||usable.find(item=>item.tipo!=='ajustado')||usable[0];}
function intelligenceSelect(key,label,options){const state=intelligenceState();return '<label class="f" for="intel-'+key+'">'+label+'<select id="intel-'+key+'" data-intel="'+key+'">'+options.map(([value,text])=>'<option value="'+esc(value)+'" '+(String(state[key])===value?'selected':'')+'>'+esc(text)+'</option>').join('')+'</select></label>';}
function vIntelligenceFilters(){
  const state=intelligenceState();
  return '<section class="card pad stack" aria-label="Criterios personales vigentes"><strong>Búsqueda personal · criterios del 15 dic 2026</strong><p class="small">Luz y Cristian: remoto desde RD; base fija objetivo US$1,400–2,500 por persona (o más). Llamadas administrativas solo en supervisión o superior; sin atención telefónica de agente. LinkedIn: menos de 25 solicitudes primero, 25–50 después; competencia desconocida aparte.</p><p class="small">'+(S.data?.vacantes?.some(job=>job.criterios_version==="personal-2026-12-15")?'Catálogo evaluado con estos criterios. Cada ficha mantiene los datos que faltan; no son probabilidades de contratación.':'El catálogo guardado aún necesita actualizarse con estos criterios.')+'</p><button class="btn small" type="button" data-radar-feed-refresh>Actualizar catálogo público</button><button class="btn small" type="button" data-act="filtro" data-id="catalogo:recientes">Ver compatibles recientes (7 días)</button><p class="muted small">Esta vista es preliminar: conserva visibles las comprobaciones pendientes. Solo «Listas para decidir» exige la evidencia automática completa.</p></section>'+vCvAdaptationQueue()+'<section class="intelligence-hero"><div><span class="eyebrow">TU PRÓXIMO PASO EMPIEZA AQUÍ</span><h2>Menos ruido.<br>Más oportunidades reales.</h2><p>Radar Intelligence organiza las ofertas; tú verificas y decides.</p></div><div class="privacy-badge"><span aria-hidden="true">◈</span><strong>Tu carrera, tus datos</strong><span>CVs y matching en tu dispositivo.<br>Sin API ni membresía obligatoria.</span></div></section><section class="card pad stack" aria-label="Radar Intelligence"><div class="row between"><div><h2>Radar Intelligence <span class="pill p-acc">2.0</span></h2><p class="muted small">Filtros adicionales a tus reglas. Las regiones amplias no confirman país ni permiso laboral.</p></div><button class="btn small" type="button" data-intel-reset>Restablecer filtros</button></div><div class="intelligence-filters">'+
    intelligenceSelect('country','País / territorio',Object.keys(RadarIntelligence.countries).map(code=>[code,code+' · '+RadarIntelligence.countries[code][0]]))+
    intelligenceSelect('source','Fuente de búsqueda',[['','Todas las fuentes'],...Object.keys(S.data?.fuentes||{}).sort().map(name=>[name,name])])+
    intelligenceSelect('geoStatus','Elegibilidad publicada',[['','Cualquier elegibilidad'],['eligible','País mencionado'],['review','Confirmar región / autorización'],['ineligible','País restringido / excluido'],['unknown','Sin información']])+
    intelligenceSelect('experience','Experiencia',[['','Todos los niveles'],['none','Sin experiencia'],['optional','No obligatoria / deseable'],['1to2','1–2 años mínimos'],['3to5','3–5 años mínimos'],['6plus','Más de 5 años'],['unknown','No indicada']])+
    intelligenceSelect('category','Área de trabajo',[['','Todas las áreas'],...Object.entries(RadarIntelligence.labels)])+
    intelligenceSelect('currency','Moneda publicada',[['','Todas las monedas'],...['USD','EUR','GBP','CAD','AUD','DOP','MXN','BRL'].map(code=>[code,code]),['unknown','No confirmada']])+
    intelligenceSelect('period','Modalidad de remuneración',[['','Todos los períodos'],['hour','Por hora'],['month','Mensual'],['year','Anual'],['week','Semanal'],['unknown','Sin período']])+
    '<label class="f" for="intel-minimum">Mínimo USD/h equivalente<input id="intel-minimum" type="number" min="0" step="0.5" data-intel="minimum" value="'+esc(state.minimum)+'"></label>'+
    intelligenceSelect('sort','Ordenar',[['priority','Prioridad original'],['salary','Mínimo USD/h'],['match','Compatibilidad y evidencia (recomendado)']])+
    '<label class="check"><input type="checkbox" data-intel="unknown" '+(state.unknown?'checked':'')+'> Conservar salario desconocido al filtrar mínimo</label></div><details><summary>Matching privado: CV y experiencia confirmada</summary><div class="grid2 intel-options">'+
    intelligenceSelect('cv','CV para comparar',[['','Base principal'],...S.cvs.map(item=>[item.id,item.nombre||'CV'])])+
    '<label class="f" for="intel-years">Años relevantes confirmados (opcional)<input id="intel-years" type="number" min="0" max="60" step="0.5" data-intel="years" value="'+esc(state.years)+'"></label></div><p class="muted small">La puntuación es orientativa y léxica, no una evaluación de contratación. No infiere años ni valida formación. Los datos desconocidos se muestran aparte.</p></details></section>';
}
function filterIntelligence(jobs){
  const state=intelligenceState();
  const rows=jobs.map(job=>{const raw=intelligenceJob(job);return {job,info:RadarIntelligence.analyze(raw,state.country),raw};}).filter(({info,raw})=>
    (!state.source||raw.fuente===state.source||raw.fuentes_detectadas?.includes(state.source))&&(!state.geoStatus||info.geography.status===state.geoStatus)&&(!state.experience||info.experience.level===state.experience)&&(!state.category||info.category===state.category)&&(!state.currency||info.salary.currency===state.currency)&&(!state.period||info.salary.period===state.period)&&
    (state.minimum===''||(info.salary.hourlyMin==null?state.unknown:info.salary.hourlyMin>=Number(state.minimum))));
  if(state.sort==='salary')rows.sort((first,second)=>(second.info.salary.hourlyMin??-1)-(first.info.salary.hourlyMin??-1));
  if(state.sort==='match'){
    rows.forEach(row=>row.rank=intelligenceRank(row.job));
    rows.sort((a,b)=>a.rank.tier-b.rank.tier||b.rank.points-a.rank.points||b.rank.coverage-a.rank.coverage||b.rank.recency-a.rank.recency||b.rank.recent-a.rank.recent||b.rank.date-a.rank.date||(a.job.prioridad||9)-(b.job.prioridad||9)||String(a.job.id).localeCompare(String(b.job.id)));
  }
  return rows.map(row=>row.job);
}
let intelligenceRankCache=null;
function intelligenceRank(job){
  const state=intelligenceState(),resume=intelligenceCv(),minute=Math.floor(Date.now()/60000);
  if(!intelligenceRankCache||intelligenceRankCache.jobs!==S.jobs||intelligenceRankCache.source!==S.data||intelligenceRankCache.pid!==S.pid||intelligenceRankCache.country!==state.country||intelligenceRankCache.years!==state.years||intelligenceRankCache.resume!==resume?.contenido||intelligenceRankCache.minimum!==P().pagoMin||intelligenceRankCache.minute!==minute)intelligenceRankCache={jobs:S.jobs,source:S.data,pid:S.pid,country:state.country,years:state.years,resume:resume?.contenido,minimum:P().pagoMin,minute,items:new Map()};
  if(intelligenceRankCache.items.has(job.id))return intelligenceRankCache.items.get(job.id);
  const raw=intelligenceJob(job),info=RadarIntelligence.analyze(raw,state.country),recent=shortlistVerification(job).recent;
  const rules=raw.perfiles?.[S.pid]?.estado||job.auto;
  const yearsInsufficient=info.experience.min!=null&&state.years!==''&&Number(state.years)<info.experience.min;
  const payInsufficient=Number(P().pagoMin)>0&&info.salary.hourlyMax!=null&&info.salary.hourlyMax<Number(P().pagoMin);
  const blocked=RadarEvidence.costs(raw).status==='blocked'||['talent_pool','different_or_general'].includes(raw.revision?.application_status)||job.estado==='excluida'||rules==='excluida'||raw.revision?.status==='closed'||info.geography.status==='ineligible'||yearsInsufficient||payInsufficient;
  const result=blocked||!resume?.contenido?null:RadarIntelligence.match(raw,resume.contenido,intelligenceProfile());
  const originalConfirmed=recent&&raw.revision?.location_source==='original'&&raw.revision?.remote_source==='original';
  const yearsConfirmed=info.experience.min==null||state.years!=='';
  const payConfirmed=!(Number(P().pagoMin)>0)||info.salary.hourlyMin!=null&&info.salary.hourlyMin>=Number(P().pagoMin);
  const passes=rules==='cumple'||job.estado==='verificada';
  const tier=blocked?4:info.geography.status!=='eligible'?3:passes&&originalConfirmed&&yearsConfirmed&&payConfirmed?0:passes?1:2;
  const rank={tier,score:result?.score??null,coverage:result?.coverage||0,points:result?.score==null?-1:result.score*result.coverage/100,recent:Number(recent),recency:RadarEvidence.publication(raw).score,date:Date.parse(raw.vista_primera_vez||'')||0,blocked};
  intelligenceRankCache.items.set(job.id,rank);return rank;
}
function vIntelligenceRank(job,index){
  const rank=intelligenceRank(job);
  return '<span class="job-rank"><strong>#'+(index+1)+'</strong><span>'+(rank.blocked?'No elegible para priorizar':rank.score==null?'Compatibilidad sin calcular':rank.score+'% de compatibilidad estimada · Datos comparables '+rank.coverage+'%')+'</span></span>';
}
function vIntelligenceDetails(job){
  const raw=intelligenceJob(job),state=intelligenceState(),info=RadarIntelligence.analyze(raw,state.country),selected=intelligenceCv(),result=RadarIntelligence.match(raw,selected?.contenido||'',intelligenceProfile());
  const bases=S.cvs.filter(item=>item.tipo!=='ajustado'&&String(item.contenido||'').trim());
  const ranked=bases.map(item=>({item,result:RadarIntelligence.match(raw,item.contenido,intelligenceProfile())})).filter(row=>row.result.score!=null).sort((first,second)=>second.result.score-first.result.score);
  const best=ranked[0];
  const original=raw.revision?.status==='accessible'?safeUrl(raw.url_original):'';
  const proof=original?'<p class="small"><a href="'+esc(original)+'" target="_blank" rel="noopener noreferrer">'+(shortlistVerification(job).recent?'Publicación original comprobada recientemente':'Evidencia anterior del anuncio original')+'</a>. El enlace de postulación conserva la procedencia de la oferta.</p>':'';
  const money=info.salary.hourlyMin!=null?'<p class="small">Desde USD '+info.salary.hourlyMin.toFixed(2)+'/h ≈ '+(info.salary.hourlyMin*173.3).toFixed(0)+'/mes ≈ '+(info.salary.hourlyMin*2080).toFixed(0)+'/año. Supuesto: 40 h/semana, 173.3 h/mes, 2080 h/año; no garantiza horas ni convierte divisas.</p>':'<p class="muted small">Sin mínimo USD/h comparable. No se supone que “$” sea USD ni se convierten otras monedas.</p>';
  return vCvAdaptationBanner(job)+'<section class="intel-detail stack" aria-label="Análisis explicable"><div class="row"><span class="pill p-acc">'+esc(info.categoryLabel)+'</span><span class="pill p-mut">'+esc(info.experience.label)+'</span><span class="pill '+(info.geography.status==='ineligible'?'p-bad':'p-warn')+'">'+esc(state.country)+' · '+esc(info.geography.label)+'</span></div><p class="small">Evidencia geográfica: '+esc(info.geography.evidence)+'. Experiencia: '+esc(info.experience.evidence||'no especificada')+'.</p>'+money+
    proof+'<div class="match-heading"><div><span class="eyebrow">COMPATIBILIDAD ORIENTATIVA</span><h3>'+(result.score==null?'Agrega un CV para comparar':result.score+'% · '+esc(selected?.nombre||'CV seleccionado'))+'</h3></div><span class="tag">Cobertura '+result.coverage+'%</span></div>'+
    (result.score!=null?'<meter min="0" max="100" value="'+result.score+'" aria-label="Compatibilidad orientativa">'+result.score+'%</meter>':'')+
    (result.blocked?'<div class="note">Restricción geográfica detectada. Una puntuación alta no habilita la postulación desde este país.</div>':'')+
    '<details><summary>Ver coincidencias, brechas y datos pendientes</summary><ul class="match-reasons">'+result.criteria.map(item=>'<li><strong>'+esc(item.name)+' · '+(item.score==null?'por confirmar':Math.round(item.score*100)+'%')+'</strong><br>'+esc(item.evidence)+'</li>').join('')+'</ul><p class="small">Pesos: herramientas/idiomas 40, experiencia 20, país 20, salario 10, canales 10. El porcentaje usa solo pesos conocidos. “Sin evidencia” no significa que carezcas de esa competencia. También revisa requisitos fuera del vocabulario reconocido.</p></details>'+
    (best?'<p class="small">CV base sugerido por coincidencias: <strong>'+esc(best.item.nombre)+'</strong> ('+best.result.score+'%). Revisa su contenido antes de usarlo.</p>':'')+'</section>';
}
document.addEventListener('change',event=>{const target=event.target;if(!target.dataset.intel)return;intelligenceState()[target.dataset.intel]=target.type==='checkbox'?target.checked:target.value;if(target.dataset.intel==='years'){try{localStorage.setItem('radar.intel.years.'+S.pid,target.value);}catch{}}render();});
document.addEventListener('click',event=>{if(!event.target.closest('[data-intel-reset]'))return;delete intelligenceViews[S.pid];render();});
