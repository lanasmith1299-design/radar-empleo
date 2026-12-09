const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const radar=require('../docs/intelligence.js');
test('experience evidence and unknowns',()=>{
  assert.equal(radar.experience('No prior experience required').level,'none');
  assert.equal(radar.experience('Experience not required').level,'optional');
  assert.equal(radar.experience('1–3 years of experience required').min,1);
  assert.equal(radar.experience('3-5 years of relevant experience').level,'3to5');
  assert.equal(radar.experience('6+ years experience').level,'6plus');
  assert.equal(radar.experience('2 years experience preferred').level,'optional');
  assert.equal(radar.experience('Entry level').level,'unknown');
});
test('specific country / territory, region ambiguity and exclusion precedence',()=>{
  assert.equal(radar.geography('Remote – United States','').status,'ineligible');
  assert.equal(radar.geography('Puerto Rico','','PR').status,'eligible');
  assert.equal(radar.geography('Puerto Rico','','US').status,'ineligible');
  assert.equal(radar.geography('Dominican Republic','').status,'eligible');
  for(const loc of ['Worldwide','LATAM','Caribbean'])assert.equal(radar.geography(loc,'').status,'review');
  assert.equal(radar.geography('','Remote').status,'unknown');
  assert.equal(radar.geography('Worldwide','Must be based in United States').status,'ineligible');
  assert.equal(radar.geography('Dominican Republic','Not available in Dominican Republic').status,'ineligible');
  assert.equal(radar.geography('LATAM: Mexico, Colombia','').status,'ineligible');
  assert.equal(radar.geography('Worldwide (excluding United States)','').status,'review');
  assert.equal(radar.geography('Remote – California only','').status,'ineligible');
  for(const [name,code] of [['Philippines','PH'],['Filipinas','PH'],['South Africa','ZA'],['Sudáfrica','ZA'],['Sri Lanka','LK']]){
    assert.equal(radar.geography(name,'').status,'ineligible');
    assert.equal(radar.geography('Worldwide','Must be based in '+name).status,'ineligible');
    assert.equal(radar.geography(name,'',code).status,'eligible');
    assert.equal(radar.geography('Dominican Republic, '+name,'').status,'eligible');
  }
});
test('currency and payment period do not imply USD or exchange rates',()=>{
  const pay=radar.salary({pago:'USD 48k–50k annually'});
  assert.equal(pay.period,'year');assert.equal(pay.min,48000);assert.equal(pay.hourlyMin,48000/2080);
  assert.equal(radar.salary({pago:'EUR 20/hour'}).hourlyMin,null);
  assert.equal(radar.salary({pago:'$20/hour',pago_min_hora:20}).currency,'unknown');
  assert.equal(radar.salary({pago:'USD 1000/month'}).hourlyMin,1000/173.3);
});
test('local matching requires CV, discloses coverage and geographic blocker',()=>{
  const job={puesto:'Payroll Specialist',ubicacion:'US',descripcion:'Excel, payroll, 2 years of experience required',pago:'USD 20/hour'};
  assert.equal(radar.match(job,'').score,null);
  const result=radar.match(job,'Excel and payroll',{years:3,pagoMin:8});
  assert.equal(result.blocked,true);assert.ok(result.score<100);assert.ok(result.coverage<100);
  assert.ok(result.criteria.some(item=>item.name==='Formación'&&item.score===null));
  assert.equal(radar.analyze(job).category,'payroll');
});
test('decimal commas do not inflate salary and unknown currency or period stay unknown',()=>{
  for(const text of ['USD 35,3k - 52k per year','USD 35.3k - 52k per year','USD 35,300 - 52,000 per year']){
    const pay=radar.salary({pago:text});assert.equal(pay.min,35300);assert.equal(pay.max,52000);assert.equal(pay.hourlyMin,35300/2080);assert.equal(pay.hourlyMax,25);
  }
  assert.equal(radar.salary({pago:'USD 15,50/hour'}).hourlyMin,15.5);
  assert.equal(radar.salary({pago:'EUR 15,50/hour'}).hourlyMin,null);
  assert.equal(radar.salary({pago:'$35,3k - $52k'}).hourlyMin,null);
  assert.equal(radar.salary({pago:'USD 35,3k - 52k'}).period,'unknown');
});
function appContext(privacy=false){
  const memory=new Map();
  const context=vm.createContext({console,URL,Blob,TextEncoder,TextDecoder,Uint8Array,btoa,atob,crypto:require('node:crypto').webcrypto,location:{hash:'',hostname:'localhost',pathname:'/'},navigator:{locks:{request:async(_name,_options,fn)=>fn()}},localStorage:{getItem:key=>memory.get(key)||null,setItem:(key,value)=>memory.set(key,value),removeItem:key=>memory.delete(key)},document:{addEventListener(){},documentElement:{setAttribute(){}},getElementById(){return null;},querySelector(){return null;}},window:{addEventListener(){},innerWidth:1200},setTimeout(){},clearTimeout(){},setInterval(){}});
  if(privacy){vm.runInContext(fs.readFileSync('docs/pro-storage.js','utf8'),context);vm.runInContext(fs.readFileSync('docs/pro-privacy.js','utf8'),context);}
  vm.runInContext(`document.documentElement.removeAttribute=()=>{};`,context);
  vm.runInContext(fs.readFileSync('docs/theme.js','utf8'),context);
  vm.runInContext(fs.readFileSync('docs/intelligence.js','utf8'),context);
  vm.runInContext(fs.readFileSync('docs/intelligence-ui.js','utf8'),context);
  vm.runInContext(fs.readFileSync('docs/job-evidence.js','utf8'),context);
  vm.runInContext(fs.readFileSync('docs/shortlist.js','utf8'),context);
  vm.runInContext(fs.readFileSync('docs/cv-adaptation.js','utf8'),context);
  vm.runInContext(fs.readFileSync('docs/application-flow.js','utf8'),context);
  vm.runInContext(fs.readFileSync('docs/catalog-analysis.js','utf8'),context);
  vm.runInContext(fs.readFileSync('docs/source-status.js','utf8'),context);
  const html=fs.readFileSync('docs/index.html','utf8'),script=html.match(/<script>([\s\S]*?)<\/script>/)[1];
  vm.runInContext(script.replace(/iniciar\(\);\s*$/,''),context);
  return context;
}
test('inline JS parses, v1 backup and vault merge retain private records',()=>{
  const context=appContext();
  vm.runInContext(`const original=storeVacio();original.perfiles.luz.cvs.synthetic={id:'synthetic',contenido:'SYNTHETIC',actualizado:'2026-12-01'};original.perfiles.cristian.seguimiento.test={etapa:'entrevista',actualizada:'2026-12-01'};const roundtrip=normalizarStore(JSON.parse(JSON.stringify(original)));if(roundtrip.perfiles.luz.cvs.synthetic.contenido!=='SYNTHETIC')throw Error('CV lost');const merged=mergeBoveda(roundtrip,storeVacio());if(merged.perfiles.cristian.seguimiento.test.etapa!=='entrevista')throw Error('tracking lost');if(VAULT_BRANCH!=='radar-empleo-2.0')throw Error('production write');`,context);
});
test('render all sections with synthetic data, filters, matching and escaping',()=>{
  const context=appContext();
  vm.runInContext(`S.ready=true;S.data={vacantes:[]};construir();for(const tab of TABS){S.tab=tab[0];if(typeof vVista()!=='string')throw Error('render failed '+tab[0]);}S.jobs=[{id:'test',puesto:'Billing <script>',descripcion:'Excel and billing',pago:'USD 20/hour',estado:'pendiente',etapa:'por_revisar',ubicacion:'Dominican Republic'}];S.filtro='todas';intelligenceState().minimum='30';if(filtrarJobs().length)throw Error('salary filter');intelligenceState().minimum='';if(!vIntelligenceDetails(S.jobs[0]).includes('Agrega un CV'))throw Error('missing CV state');if(!vVacantes().includes('Billing &lt;script&gt;'))throw Error('unsafe render');`,context);
});
test('public JSON remains valid and encrypted vault stays opaque',()=>{
  for(const path of ['config/perfiles.json','docs/data/vacantes.json','docs/data/boveda.json'])assert.ok(JSON.parse(fs.readFileSync(path,'utf8')));
  const html=fs.readFileSync('docs/index.html','utf8');
  assert.ok(!html.includes('/edit/main/'));assert.ok(html.includes("const LS_KEY='radar-libre.v1'"));
});
test('actual encrypted Pro backup strips credentials and confirmed restoration preserves both profiles',async()=>{
  const context=appContext(true);
  await vm.runInContext(`(async()=>{render=()=>{};toast=()=>{};guardarArchivo=(name,blob)=>{globalThis.savedBlob=blob;};await RadarProPrivacy.controller.create('synthetic four long words only','synthetic four long words only');STORE.ia.geminiKey='SYNTHETIC-SECRET';STORE.secretos.vaultToken='SYNTHETIC-TOKEN';STORE.perfiles.luz.cvs.fake={id:'fake',contenido:'SYNTHETIC-CV'};STORE.perfiles.cristian.seguimiento.fake={etapa:'entrevista'};await guardarStore(true);await exportarRespaldo();})()`,context);
  const blob=await context.savedBlob,backup=await blob.text();assert.ok(!backup.includes('SYNTHETIC-CV'));assert.ok(!backup.includes('SYNTHETIC-SECRET'));assert.equal(JSON.parse(backup).app,'radar-pro');context.backup=backup;
  await vm.runInContext(`(async()=>{const decoded=await RadarProPrivacy.controller.vault.read(backup,'synthetic four long words only');if(decoded.state.ia.geminiKey||decoded.state.secretos.vaultToken)throw Error('credential in backup');STORE=storeVacio();await RadarProPrivacy.controller.prepareBackup(backup,'synthetic four long words only');if(STORE.perfiles.luz.cvs.fake)throw Error('restored before confirmation');await RadarProPrivacy.controller.confirmRestore();if(STORE.perfiles.cristian.seguimiento.fake.etapa!=='entrevista')throw Error('import lost tracking');if(STORE.perfiles.luz.cvs.fake.contenido!=='SYNTHETIC-CV')throw Error('import lost CV');})()`,context);
  await vm.runInContext(`(async()=>{const before=JSON.stringify(STORE);await paquete('missing');if(JSON.stringify(STORE)!==before)throw Error('read created unsaved package');await RadarProPrivacy.controller.lock();localStorage.removeItem(RadarProStorage.KEY);localStorage.setItem(RadarProStorage.LEGACY,'damaged old copy');await RadarProPrivacy.controller.prepareBackup(backup,'synthetic four long words only');await RadarProPrivacy.controller.confirmRestore();if(STORE.perfiles.luz.cvs.fake.contenido!=='SYNTHETIC-CV')throw Error('corrupt legacy blocked valid recovery');if(localStorage.getItem(RadarProStorage.LEGACY)!=='damaged old copy')throw Error('old copy deleted');})()`,context);
});
test('vault encryption roundtrip and wrong password rejection without live data',async()=>{
  const context=appContext();
  vm.runInContext(`location.hostname='lanasmith1299-design.github.io';location.pathname='/radar-empleo/';`,context);
  const promise=vm.runInContext(`(async()=>{const data=storeVacio();data.perfiles.luz.cvs.fake={id:'fake',contenido:'SYNTHETIC-CV'};const envelope=await cifrarStore('synthetic password four words only',data);if(JSON.stringify(envelope).includes('SYNTHETIC-CV'))throw Error('plaintext exposed');const restored=await descifrarStore(envelope,'synthetic password four words only');if(restored.perfiles.luz.cvs.fake.contenido!=='SYNTHETIC-CV')throw Error('decrypt lost CV');let rejected=false;try{await descifrarStore(envelope,'incorrect password');}catch{rejected=true;}if(!rejected)throw Error('wrong password accepted');})()`,context);
  await promise;
});
test('recommendations have no arbitrary cap, reject doubts, preserve first-seen dates and tracking',()=>{
  const context=appContext();
  vm.runInContext(`S.ready=true;STORE.perfiles.luz.cvs.fake={id:'fake',contenido:'Excel billing English Spanish',principal:true};S.data={vacantes:[]};construir();S.jobs=Array.from({length:60},(_,index)=>({id:'job-'+index,puesto:'Billing Specialist '+index,empresa:'Synthetic',ubicacion:'Dominican Republic',descripcion:'Excel billing English Spanish. No experience required.',descripcionCompleta:true,pago:'USD 20/hour',pago_min_hora:20,pago_max_hora:20,estado:'pendiente',auto:'cumple',etapa:'por_revisar',canal:'no-voz',filtro:[{regla:'Sin llamadas',resultado:'cumple'}],creada:new Date().toISOString(),costos:{status:'confirmed',equipment:'byod',evidence:'No upfront costs'},revision:{status:'accessible',application_status:'listed',identity:'same_posting',checked_at:new Date().toISOString(),location_source:'original',remote_source:'original'}}));if(shortlistJobs().length!==60)throw Error('arbitrary cap or missing recommendation');S.jobs[0].revision.status='unknown';S.jobs[1].ubicacion='LATAM';S.jobs[2].etapa='entrenamiento';if(shortlistJobs().length!==57)throw Error('doubt leaked');delete S.jobs[3].revision.location_source;S.jobs[4].revision.remote_source='unconfirmed';if(shortlistJobs().length!==55)throw Error('aggregator country or hybrid leaked');if(!EN_PROCESO.includes('entrenamiento'))throw Error('training lost');if(!vRadarDates(S.jobs[3]).includes('En Radar desde:'))throw Error('missing first-seen');S.filtro='entrenamiento';if(filtrarJobs().length!==1)throw Error('training filter');`,context);
});
test('source coverage distinguishes received, verified, partial and failed without unsafe markup',()=>{
  const context=appContext();
  vm.runInContext(`S.data={fuentes:{'Synthetic <source>':{ok:true,vacantes:50,recientes:10,guardadas_hoy:8,verificadas_original:2,parcial:true,perfiles:{luz:{cumple:1,revisar:2,excluida:5}}},'Unavailable':{ok:false,error:'<img src=x>',vacantes:0}}};const html=vSourceCoverage();if(!html.includes('2 fuentes · 1 respondieron')||!html.includes('Parcial')||!html.includes('No disponible')||html.includes('<img src=x>')||!html.includes('Synthetic &lt;source&gt;'))throw Error('invalid coverage rendering');`,context);
});
test('source filter includes duplicate provenance without weakening other filters',()=>{
  const context=appContext();
  vm.runInContext(`S.data={vacantes:[]};S.jobs=[{id:'synthetic',puesto:'Billing Specialist',fuente:'Wing Assistant',fuentes_detectadas:['Remotive','Wing Assistant'],pago:'USD 20/hour',descripcion:'No experience required.',estado:'pendiente'}];S.filtro='todas';intelligenceState().source='Remotive';if(filtrarJobs().length!==1)throw Error('lost provenance');intelligenceState().source='Another source';if(filtrarJobs().length!==0)throw Error('source filter ignored');intelligenceState().source='Wing Assistant';intelligenceState().minimum='30';intelligenceState().unknown=false;if(filtrarJobs().length!==0)throw Error('salary filter bypassed');`,context);
});
test('imported active tracking stays visible when a new feed no longer contains the original job',()=>{
  const context=appContext();
  vm.runInContext(`S.data={vacantes:[]};STORE.perfiles.luz.seguimiento.orphan={etapa:'entrevista',notas:'SYNTHETIC NOTE'};STORE.perfiles.luz.seguimiento.hidden={etapa:'postulada',oculta:true};construir();if(S.jobs.length!==1||S.jobs[0].id!=='orphan'||S.jobs[0].notas!=='SYNTHETIC NOTE'||S.jobs[0].etapa!=='entrevista')throw Error('active tracking lost');if(shortlistAssessment(S.jobs[0]).ready)throw Error('archived tracking recommended');S.data.vacantes=[{id:'orphan',puesto:'Synthetic actual title',perfiles:{luz:{estado:'cumple'}}}];construir();if(S.jobs.length!==1||S.jobs[0].puesto!=='Synthetic actual title')throw Error('duplicate orphan or lost feed title');`,context);
});

function adaptationFixture(context){
  vm.runInContext(`render=()=>{};window.scrollTo=()=>{};S.ready=true;S.data={vacantes:[]};STORE.perfiles.luz.cvs.master={id:'master',nombre:'CV maestro',principal:true,tipo:'base',contenido:'# Synthetic Person\\n## EXPERIENCE\\n### Assistant — Synthetic Company\\n2020–2024\\n- Maintain records.\\n- Excel billing and English.\\n\\n## EDUCATION\\nOriginal studies.'};STORE.perfiles.cristian.cvs.other={id:'other',contenido:'SECOND PROFILE',principal:true};STORE.perfiles.luz.seguimiento.synthetic={etapa:'por_revisar'};construir();S.jobs=[{id:'synthetic',puesto:'Billing Specialist <test>',empresa:'Synthetic <company>',ubicacion:'Dominican Republic',descripcion:'Excel, English and Zendesk. No experience required.',descripcionCompleta:true,pago:'USD 20/hour',pago_min_hora:20,pago_max_hora:20,estado:'pendiente',auto:'cumple',etapa:'por_revisar',canal:'no-voz',filtro:[{regla:'Sin llamadas',resultado:'cumple'}],costos:{status:'confirmed',equipment:'byod',evidence:'No upfront costs'},revision:{status:'accessible',application_status:'listed',identity:'same_posting',checked_at:new Date().toISOString(),location_source:'original',remote_source:'original'}}];`,context);
}
test('manual imported verification stays distinct from a successful automatic original check',()=>{
  const context=appContext();adaptationFixture(context);
  vm.runInContext(`const target=S.jobs[0];target.estado='verificada';target.revision={status:'unknown',reason:'HTTP 403',checked_at:new Date().toISOString()};const before=JSON.stringify(STORE);if(!shortlistAssessment(target).ready)throw Error('manual review lost');const evidence=shortlistVerification(target);if(evidence.recent||!evidence.manual||!evidence.label.includes('Verificada por ti')||evidence.label.includes('original comprobado'))throw Error('manual promoted to automatic');if(etiquetaEstado(target)!=='Verificada por ti')throw Error('ambiguous detail status');const summary=vShortlistSummary();if(!summary.includes('Con comprobación automática reciente: <strong>0</strong>')||!summary.includes('sin comprobación automática reciente: <strong>1</strong>'))throw Error('mixed counters');const dates=vRadarDates(target);if(!dates.includes('Último intento automático:')||!dates.includes('sin confirmar')||dates.includes('Último acceso al original comprobado:'))throw Error('failed attempt shown as success');S.filtro='recomendadas';if(!vVacantes().includes('Historial completo (1)'))throw Error('archive count missing');if(JSON.stringify(STORE)!==before)throw Error('private verification overwritten');`,context);
});
test('automatic verification labels require recent successful evidence and preserve previous manual reviews',()=>{
  const context=appContext();adaptationFixture(context);
  vm.runInContext(`const target=S.jobs[0];if(!shortlistVerification(target).recent||!shortlistVerification(target).label.includes('original comprobado'))throw Error('fresh original missing');if(!vRadarDates(target).includes('Último acceso al original comprobado:'))throw Error('successful date missing');for(const date of ['2020-01-01',new Date(Date.now()+86400000).toISOString(),'invalid']){target.revision.checked_at=date;if(shortlistVerification(target).recent||shortlistAssessment(target).ready)throw Error('stale or future proof accepted');}target.estado='verificada';if(!shortlistVerification(target).manual||shortlistVerification(target).recent)throw Error('manual attribution lost');target.revision.status='closed';if(!shortlistVerification(target).label.includes('cerrada')||shortlistAssessment(target).ready)throw Error('closed job recommended');`,context);
});
test('full catalog categories include both profiles, private imported rows and missing evidence without marking them verified',()=>{
  const context=appContext();adaptationFixture(context);
  vm.runInContext(`S.jobs[0].revision={status:'unknown',reason:'HTTP 403'};const original=JSON.stringify(STORE);if(catalogAssessment(S.jobs[0]).category!=='compatibles')throw Error('compatible archived job hidden');S.jobs.push({...S.jobs[0],id:'excluded',estado:'excluida',motivoEstado:'No cumple: llamadas'}, {...S.jobs[0],id:'incomplete',auto:'revisar',motivoEstado:'Pago no publicado'}, {...S.jobs[0],id:'closed',revision:{status:'closed'}}, {...S.jobs[0],id:'tracking',etapa:'entrevista'});const rows=catalogRows();if(rows.length!==5||new Set(rows.map(row=>row.assessment.category)).size!==5)throw Error('missing category');S.filtro='catalogo:compatibles';if(filtrarJobs().length!==1||shortlistJobs().length)throw Error('preliminary became verified');S.filtro='catalogo:todas';if(filtrarJobs().length!==5)throw Error('old rows lost');const view=vCatalogAnalysis();if(!view.includes('5 vacantes analizadas')||!view.includes('Cristian: 1 CVs')||!view.includes('no son una lista de tareas'))throw Error('incomplete catalog overview');S.pid='cristian';S.jobs=[{...S.jobs[0],id:'second',auto:'revisar'}];if(catalogRows().length!==1||catalogRows()[0].assessment.category!=='datos')throw Error('profile cache leaked');if(JSON.stringify(STORE)!==original)throw Error('private data changed');`,context);
});
test('a blank principal CV does not hide other imported CV contents or produce a false missing-CV warning',()=>{
  const context=appContext();
  vm.runInContext(`STORE.perfiles.cristian.cvs.blank={id:'blank',principal:true,tipo:'base',contenido:''};STORE.perfiles.cristian.cvs.master={id:'master',tipo:'base',contenido:'English Excel billing'};S.pid='cristian';construir();if(intelligenceCv().id!=='master')throw Error('empty principal masked imported CV');if(vShortlistSummary().includes('Guarda tu CV en Mis CVs'))throw Error('false CV warning');`,context);
});
test('absence in an older search does not erase a passing preliminary analysis or imply a closed original',()=>{
  const context=appContext();adaptationFixture(context);
  vm.runInContext(`const target={...S.jobs[0],yaNo:true};if(catalogAssessment(target).category!=='compatibles'||shortlistAssessment(target).ready)throw Error('historical absence misclassified');if(!catalogMissing(target).some(item=>item.name==='Presencia en la fuente'))throw Error('historical uncertainty hidden');`,context);
});
test('fresh public rule analysis is not replaced by stale automatic flags copied in an old private backup',()=>{
  const context=appContext();adaptationFixture(context);
  vm.runInContext(`const target=S.jobs[0];S.data={vacantes:[{...target,perfiles:{luz:{estado:'revisar',filtro:[{regla:'Pago',resultado:'no se sabe',detalle:'Nuevo dato pendiente'}]}}}]};if(catalogAssessment(target).category!=='datos'||shortlistAssessment(target).ready||!catalogMissing(target).some(item=>item.detail==='Nuevo dato pendiente'))throw Error('old automatic state overrides fresh analysis');S.data={vacantes:[{...target,perfiles:{luz:{estado:'excluida',motivo:'Llamadas obligatorias'}}}]};if(catalogAssessment({...target,estado:'verificada'}).category!=='excluidas'||shortlistAssessment({...target,estado:'verificada'}).ready)throw Error('explicit incompatibility hidden');`,context);
});
test('missing fields are visible and accepting them requires an explicit per-profile manual decision',async()=>{
  const context=appContext(true);
  await vm.runInContext(`(async()=>{render=()=>{};await RadarProPrivacy.controller.create('synthetic four long words only','synthetic four long words only');})()`,context);
  adaptationFixture(context);
  await vm.runInContext(`(async()=>{const target=S.jobs[0];target.revision={status:'unknown',reason:'HTTP 403'};target.auto='revisar';target.filtro=[{regla:'Pago',resultado:'no se sabe',detalle:'Pago no publicado'},{regla:'Acepta RD',resultado:'no se sabe',detalle:'País por confirmar'}];const content=vCatalogResult(target);if(!content.includes('Pago no publicado')||!content.includes('Marcar como verificada por mí')||!vCatalogMissingSummary(target).includes('Falta confirmar'))throw Error('missing fields hidden');const other=JSON.stringify(STORE.perfiles.cristian);catalogConfirmManual(target.id);if(STORE.perfiles.luz.seguimiento.synthetic.estado==='verificada')throw Error('accepted before confirmation');await S.modal.fn();const saved=STORE.perfiles.luz.seguimiento.synthetic;if(saved.estado!=='verificada'||!saved.revisionManual.datosPendientesAceptados.some(item=>item.name==='Pago'))throw Error('decision not recorded');if(JSON.stringify(STORE.perfiles.cristian)!==other)throw Error('decision leaked to other profile');if(shortlistVerification({...target,...saved}).recent)throw Error('manual decision became automatic');if(S.filtro!=='verificada')throw Error('not moved to manual verified list');})()`,context);
});
test('manual acceptance is unavailable for closed or explicitly incompatible jobs and rechecks the active profile',()=>{
  const context=appContext();adaptationFixture(context);
  vm.runInContext(`const target=S.jobs[0];for(const patch of [{estado:'excluida'},{revision:{status:'closed'}},{ubicacion:'United States'}]){S.jobs=[{...target,...patch}];let rejected=false;try{catalogConfirmManual(target.id);}catch{rejected=true;}if(!rejected||vCatalogResult(S.jobs[0]).includes('data-catalog-verify'))throw Error('unsafe manual acceptance');}S.jobs=[{...target,auto:'revisar',revision:{status:'unknown'}}];catalogConfirmManual(target.id);S.pid='cristian';toast=()=>{};S.modal.fn();if(STORE.perfiles.cristian.seguimiento.synthetic)throw Error('profile changed during decision');`,context);
});
test('red master CV notice uses verified vacancies and does not invent missing skills',()=>{
  const context=appContext();adaptationFixture(context);
  vm.runInContext(`const assessment=cvAdaptationAssessment(S.jobs[0]);if(assessment.status!=='needed'||assessment.missing.join(',')!=='zendesk')throw Error('missing evidence not detected');if(!vCvAdaptationBanner(S.jobs[0]).includes('cv-adaptation-needed')||!vIntelligenceDetails(S.jobs[0]).includes('Tu CV maestro necesita revisión'))throw Error('missing red banner');const queue=vCvAdaptationQueue();if(queue.includes('<company>')||!queue.includes('&lt;company&gt;'))throw Error('unsafe queue');const master=cvAdaptationMaster(),draft=cvAdaptationDraft(master,assessment);if(draft.includes('Zendesk')||draft.includes('zendesk'))throw Error('invented skill');if(draft.indexOf('- Excel')>draft.indexOf('- Maintain'))throw Error('no useful prioritization');if(draft.split('\\n').sort().join('\\n')!==master.contenido.split('\\n').sort().join('\\n'))throw Error('facts changed');if(draft.indexOf('2020–2024')<0||draft.indexOf('Original studies.')<0)throw Error('facts lost');`,context);
});
test('CV alerts never suggest editing away geography, stale originals, exclusions or application stages',()=>{
  const context=appContext();adaptationFixture(context);
  vm.runInContext(`const original=S.jobs[0];for(const patch of [{ubicacion:'United States'},{auto:'revisar'},{estado:'excluida'},{etapa:'postulada'},{revision:{status:'closed'}},{revision:{...original.revision,location_source:'unconfirmed'}},{revision:{...original.revision,checked_at:'2020-01-01'}}]){if(cvAdaptationAssessment({...original,...patch}).status!=='none')throw Error('unqualified alert '+JSON.stringify(patch));}STORE.perfiles.luz.cvs.master.contenido+=' Zendesk';construir();if(cvAdaptationAssessment(original).status!=='none')throw Error('unneeded edit notice');`,context);
});
test('local CV draft preserves multiline bullets and nested lists instead of changing their meaning',()=>{
  const context=appContext();
  vm.runInContext(`for(const contenido of ['# Name\\n- First duty.\\n- Excel duty.\\n  Continuation belongs to Excel.','- Parent duty.\\n  - Excel child.\\n- Another duty.']){if(cvAdaptationDraft({contenido},{found:['excel']})!==contenido)throw Error('multiline or nested facts reassociated');}`,context);
});
test('a CV editing notice never treats missing or insufficient years as a wording problem',()=>{
  const context=appContext();adaptationFixture(context);
  vm.runInContext(`S.jobs[0].descripcion='Excel billing English Zendesk. 6 years of experience required.';if(cvAdaptationAssessment(S.jobs[0]).status!=='none')throw Error('unknown years treated as edit');intelligenceState().years='1';if(cvAdaptationAssessment(S.jobs[0]).status!=='none')throw Error('insufficient years treated as edit');intelligenceState().years='6';if(cvAdaptationAssessment(S.jobs[0]).status!=='needed')throw Error('confirmed years ignored');`,context);
});
test('ranking numbers reflect CV fit and evidence, not hiring probability, and calculate each match once',()=>{
  const context=appContext();adaptationFixture(context);
  vm.runInContext(`const original=S.jobs[0];const verified={...original,id:'verified',descripcion:'Excel billing English. No experience required.'};const partial={...verified,id:'partial',descripcion:'Billing.'};const unchecked={...verified,id:'unchecked',revision:{status:'unknown'}};const blocked={...verified,id:'blocked',ubicacion:'United States'};S.jobs=[unchecked,blocked,partial,verified];intelligenceState().sort='match';const match=RadarIntelligence.match;let calls=0;RadarIntelligence.match=(...args)=>{calls++;return match(...args);};const ordered=filterIntelligence(S.jobs);if(ordered.map(job=>job.id).join(',')!=='verified,partial,unchecked,blocked')throw Error('unsafe ranking');const count=calls;ordered.forEach((job,index)=>vIntelligenceRank(job,index));filterIntelligence(S.jobs);if(calls!==count||calls>4)throw Error('repeated expensive comparisons');if(!vIntelligenceRank(verified,0).includes('#1')||!vIntelligenceRank(verified,0).includes('compatibilidad estimada')||!vIntelligenceRank(verified,0).includes('Datos comparables'))throw Error('missing transparent score');if(vIntelligenceRank(blocked,3).includes('%'))throw Error('incompatible job scored as promising');S.filtro='catalogo:datos';const heading=vVacancyResultsHeading(201);if(!heading.includes('Información por confirmar')||!heading.includes('201 resultados')||!heading.includes('no probabilidad de respuesta ni contratación'))throw Error('misleading title');`,context);
});
test('preparing a local version encrypts it, preserves the master and profile separation, and invalidates stale versions',async()=>{
  const context=appContext(true);
  await vm.runInContext(`(async()=>{render=()=>{};window.scrollTo=()=>{};await RadarProPrivacy.controller.create('synthetic four long words only','synthetic four long words only');})()`,context);
  adaptationFixture(context);
  await vm.runInContext(`(async()=>{const target=S.jobs[0],before=JSON.stringify(STORE.perfiles.luz.cvs.master),second=JSON.stringify(STORE.perfiles.cristian);const id=await prepareCvAdaptation(target.id);if(JSON.stringify(STORE.perfiles.luz.cvs.master)!==before||JSON.stringify(STORE.perfiles.cristian)!==second)throw Error('master or second profile changed');const adjusted=STORE.perfiles.luz.cvs[id];if(adjusted.tipo!=='ajustado'||adjusted.baseId!=='master'||adjusted.contenido.toLowerCase().includes('zendesk'))throw Error('unsafe draft');if(localStorage.getItem(RadarProStorage.KEY).includes('Synthetic Person'))throw Error('plaintext persisted');if(STORE.perfiles.luz.seguimiento.synthetic.etapa!=='por_revisar')throw Error('stage changed');if(cvAdaptationAssessment(target).status!=='draft')throw Error('draft not associated');const again=JSON.stringify(STORE);let rejected=false;try{await prepareCvAdaptation(target.id);}catch{rejected=true;}if(!rejected||JSON.stringify(STORE)!==again)throw Error('duplicate copy');STORE.perfiles.luz.cvs.master.contenido+=' A confirmed fact.';construir();if(cvAdaptationAssessment(target).status!=='needed')throw Error('base changes missed');STORE.perfiles.luz.cvs.master.contenido=JSON.parse(before).contenido;construir();if(cvAdaptationAssessment({...target,descripcion:target.descripcion+' Updated requirements.'}).status!=='needed')throw Error('vacancy changes missed');})()`,context);
});


test('application CV copy and review stay local, reuse matching drafts and expire after edits',async()=>{
 const context=appContext(true);
 await vm.runInContext(`(async()=>{render=()=>{};window.scrollTo=()=>{};await RadarProPrivacy.controller.create('synthetic four long words only','synthetic four long words only');})()`,context);
 adaptationFixture(context);
 await vm.runInContext(`(async()=>{toast=()=>{};const target=S.jobs[0],base=STORE.perfiles.luz.cvs.master.contenido;STORE.perfiles.luz.manuales[target.id]=target;const id=await prepareApplicationCv(target.id,'master');if(STORE.perfiles.luz.cvs.master.contenido!==base)throw Error('master changed');await reviewApplicationCv(target.id);if(!applicationCvReviewed(target))throw Error('review not saved');await prepareApplicationCv(target.id,'master');if(Object.values(PS().cvs).filter(c=>c.tipo==='ajustado').length!==1)throw Error('duplicate draft');PS().cvs[id].contenido+=' A verified correction.';construir();if(applicationCvReviewed(target))throw Error('review survived an edit');if(!applicationAlreadySent({etapa:'empleada'}))throw Error('completed hiring can move backwards');if(Object.keys(STORE.perfiles.cristian.cvs).length!==1)throw Error('other profile changed');})()`,context);
});
