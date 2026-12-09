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
  vm.runInContext(fs.readFileSync('docs/shortlist.js','utf8'),context);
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
  vm.runInContext(`S.ready=true;STORE.perfiles.luz.cvs.fake={id:'fake',contenido:'Excel billing English Spanish',principal:true};S.data={vacantes:[]};construir();S.jobs=Array.from({length:60},(_,index)=>({id:'job-'+index,puesto:'Billing Specialist '+index,empresa:'Synthetic',ubicacion:'Dominican Republic',descripcion:'Excel billing English Spanish. No experience required.',descripcionCompleta:true,pago:'USD 20/hour',pago_min_hora:20,pago_max_hora:20,estado:'pendiente',auto:'cumple',etapa:'por_revisar',canal:'no-voz',filtro:[{regla:'Sin llamadas',resultado:'cumple'}],creada:new Date().toISOString(),revision:{status:'accessible',checked_at:new Date().toISOString(),location_source:'original',remote_source:'original'}}));if(shortlistJobs().length!==60)throw Error('arbitrary cap or missing recommendation');S.jobs[0].revision.status='unknown';S.jobs[1].ubicacion='LATAM';S.jobs[2].etapa='entrenamiento';if(shortlistJobs().length!==57)throw Error('doubt leaked');delete S.jobs[3].revision.location_source;S.jobs[4].revision.remote_source='unconfirmed';if(shortlistJobs().length!==55)throw Error('aggregator country or hybrid leaked');if(!EN_PROCESO.includes('entrenamiento'))throw Error('training lost');if(!vRadarDates(S.jobs[3]).includes('En Radar desde:'))throw Error('missing first-seen');S.filtro='entrenamiento';if(filtrarJobs().length!==1)throw Error('training filter');`,context);
});
test('source coverage distinguishes received, verified, partial and failed without unsafe markup',()=>{
  const context=appContext();
  vm.runInContext(`S.data={fuentes:{'Synthetic <source>':{ok:true,vacantes:50,recientes:10,guardadas_hoy:8,verificadas_original:2,parcial:true,perfiles:{luz:{cumple:1,revisar:2,excluida:5}}},'Unavailable':{ok:false,error:'<img src=x>',vacantes:0}}};const html=vSourceCoverage();if(!html.includes('2 fuentes · 1 respondieron')||!html.includes('Parcial')||!html.includes('No disponible')||html.includes('<img src=x>')||!html.includes('Synthetic &lt;source&gt;'))throw Error('invalid coverage rendering');`,context);
});
test('source filter includes duplicate provenance without weakening other filters',()=>{
  const context=appContext();
  vm.runInContext(`S.data={vacantes:[]};S.jobs=[{id:'synthetic',puesto:'Billing Specialist',fuente:'Wing Assistant',fuentes_detectadas:['Remotive','Wing Assistant'],pago:'USD 20/hour',descripcion:'No experience required.',estado:'pendiente'}];S.filtro='todas';intelligenceState().source='Remotive';if(filtrarJobs().length!==1)throw Error('lost provenance');intelligenceState().source='Another source';if(filtrarJobs().length!==0)throw Error('source filter ignored');intelligenceState().source='Wing Assistant';intelligenceState().minimum='30';intelligenceState().unknown=false;if(filtrarJobs().length!==0)throw Error('salary filter bypassed');`,context);
});
