const {test}=require('node:test');
const assert=require('node:assert/strict');
const crypto=require('node:crypto').webcrypto;
const {Vault,KEY,PREVIOUS,LEGACY,parseEnvelope,validateState}=require('../docs/pro-storage.js');
const password='synthetic four long words only';
function state(stage='entrenamiento'){return {version:1,ia:{modo:'copiar',geminiKey:'PRIVATE-API-SENTINEL'},secretos:{vaultToken:'PRIVATE-TOKEN-SENTINEL'},perfiles:{alpha:{perfil:{nombre:'SYNTHETIC-NAME'},cvs:{one:{id:'one',contenido:'PRIVATE-CV-SENTINEL'}},seguimiento:{one:{etapa:stage}},manuales:{},paquetes:{}},beta:{perfil:{nombre:'SYNTHETIC-B'},cvs:{two:{id:'two',contenido:'PRIVATE-SECOND-CV'}},seguimiento:{two:{etapa:'entrevista'}},manuales:{},paquetes:{}}}};}
function environment(){const memory=new Map(),writes=[],reads=[];let tail=Promise.resolve();const storage={getItem:key=>{reads.push(key);return memory.get(key)??null;},setItem:(key,value)=>{writes.push(key);memory.set(key,value);},removeItem:key=>memory.delete(key)};const withLock=fn=>{const result=tail.then(fn);tail=result.catch(()=>{});return result;};const vault=()=>new Vault({storage,crypto,withLock,profileIds:['alpha','beta']});return {memory,writes,reads,storage,withLock,vault};}

test('Pro encrypts both profiles, CVs, stages and credentials with a memory-only key',async()=>{
  const e=environment(),v=e.vault();await v.create(password,state());const raw=e.memory.get(KEY);
  for(const secret of ['PRIVATE-CV-SENTINEL','PRIVATE-TOKEN-SENTINEL','PRIVATE-API-SENTINEL',password])assert.ok(!raw.includes(secret));
  assert.equal(v.session.key.extractable,false);await assert.rejects(crypto.subtle.exportKey('raw',v.session.key));
  await v.save(state('contratada'));assert.equal(e.memory.get(PREVIOUS),raw);assert.notEqual(JSON.parse(raw).iv,JSON.parse(e.memory.get(KEY)).iv);
  v.lock();assert.equal(v.session,null);const opened=await e.vault().open(password);assert.equal(opened.perfiles.alpha.seguimiento.one.etapa,'contratada');assert.equal(opened.perfiles.beta.cvs.two.contenido,'PRIVATE-SECOND-CV');
  assert.ok(e.reads.every(key=>[KEY,PREVIOUS,LEGACY].includes(key)));
});
test('wrong password, authenticated-header tampering and Community files never overwrite Pro',async()=>{
  const e=environment(),v=e.vault();await v.create(password,state());const raw=e.memory.get(KEY),before=e.writes.length;
  await assert.rejects(v.open('wrong password'),/contraseña/);
  const changed=JSON.parse(raw);changed.updated='2020-01-01T00:00:00Z';await assert.rejects(v.read(JSON.stringify(changed),password),/contraseña/);
  changed.iterations=1;assert.throws(()=>parseEnvelope(JSON.stringify(changed)),/formato/);
  assert.throws(()=>parseEnvelope(JSON.stringify({...JSON.parse(raw),app:'radar-community'})),/formato/);
  assert.equal(e.writes.length,before);assert.equal(e.memory.get(KEY),raw);
});
test('v1 migration verifies encrypted persistence before deleting the only plaintext copy',async()=>{
  const e=environment(),v=e.vault();e.memory.set(LEGACY,JSON.stringify(state()));await v.create(password,v.legacyState());assert.equal(e.memory.has(LEGACY),false);assert.deepEqual(await v.open(password),state());
  for(const failure of ['quota','silent']){const x=environment();x.memory.set(LEGACY,JSON.stringify(state()));const set=x.storage.setItem;x.storage.setItem=(key,value)=>{if(key===KEY){if(failure==='quota')throw Error('Quota exceeded');return;}set(key,value);};await assert.rejects(x.vault().create(password,state()));assert.equal(x.memory.get(LEGACY),JSON.stringify(state()));}
});
test('corrupt or concurrently changed legacy copies remain recoverable and are not replaced by defaults',async()=>{
  const e=environment();e.memory.set(LEGACY,'damaged JSON');assert.throws(()=>e.vault().legacyState(),/antiguos/);assert.equal(e.memory.has(KEY),false);
  const x=environment(),v=x.vault();x.memory.set(LEGACY,JSON.stringify(state()));const earlier=v.legacyState();x.memory.set(LEGACY,JSON.stringify(state('oferta')));await assert.rejects(v.create(password,earlier),/antigua cambió/);assert.equal(x.memory.has(KEY),false);assert.equal(JSON.parse(x.memory.get(LEGACY)).perfiles.alpha.seguimiento.one.etapa,'oferta');
});
test('serialized edits and two tabs retain newer ciphertext and export unsaved changes safely',async()=>{
  const e=environment(),a=e.vault(),b=e.vault();await a.create(password,state());await b.open(password);await Promise.all([a.save(state('postulada')),a.save(state('entrevista')),a.save(state('contratada'))]);const raw=e.memory.get(KEY);assert.equal((await a.read(raw,password)).state.perfiles.alpha.seguimiento.one.etapa,'contratada');await assert.rejects(b.save(state('rechazada')),/Otra pestaña/);assert.equal(e.memory.get(KEY),raw);assert.equal((await b.read(await b.export(state('rechazada')),password)).state.perfiles.alpha.seguimiento.one.etapa,'rechazada');
});
test('quota failures keep the saved snapshot and permit a separate encrypted backup',async()=>{
  const e=environment(),v=e.vault();await v.create(password,state());const raw=e.memory.get(KEY),set=e.storage.setItem;e.storage.setItem=(key,value)=>{if(key===KEY)throw Error('Quota exceeded');set(key,value);};await assert.rejects(v.save(state('oferta')),/Quota/);assert.equal(e.memory.get(KEY),raw);assert.equal(v.isSaved(state('oferta')),false);assert.equal((await v.read(await v.export(state('oferta')),password)).state.perfiles.alpha.seguimiento.one.etapa,'oferta');
});
test('recovery from an older encrypted snapshot checks the current version and preserves a valid previous copy',async()=>{
  const e=environment(),v=e.vault();await v.create(password,state('postulada'));await v.save(state('entrevista'));const previous=e.memory.get(PREVIOUS),prepared=await v.read(previous,password);e.memory.set(KEY,'damaged');await v.restore(prepared,'damaged',{previous:true});assert.equal(e.memory.get(PREVIOUS),previous);assert.equal((await v.open(password)).perfiles.alpha.seguimiento.one.etapa,'postulada');const raw=e.memory.get(KEY);await assert.rejects(v.restore(prepared,'stale'),/Otra pestaña/);assert.equal(e.memory.get(KEY),raw);
});
test('unsafe maps, unrelated profiles and missing browser capabilities fail without plaintext fallback',async()=>{
  const bad=state();bad.perfiles.alpha.cvs=JSON.parse('{"__proto__":{"contenido":"hostile"}}');assert.throws(()=>validateState(bad),/campo no admitido/);assert.throws(()=>validateState(state(),['other']),/perfiles/);assert.throws(()=>validateState({version:1,profile:{},tracking:{}}),/Pro/);
  const e=environment();await assert.rejects(new Vault({storage:e.storage,crypto}).create(password,state()),/pestañas/);assert.equal(e.memory.has(KEY),false);await assert.rejects(new Vault({storage:e.storage,withLock:e.withLock}).create(password,state()),/cifrado/);
  e.memory.set(PREVIOUS,'existing backup');await assert.rejects(e.vault().create(password,state()),/anterior recuperable/);
});
test('locking during encryption prevents stale saves and distinct legacy changes are never erased',async()=>{
  const e=environment(),v=e.vault();await v.create(password,state());const raw=e.memory.get(KEY),seal=v.seal.bind(v);let release,entered;const gate=new Promise(resolve=>release=resolve),started=new Promise(resolve=>entered=resolve);v.seal=async(...args)=>{entered();await gate;return seal(...args);};const save=v.save(state('oferta'));await started;v.lock();release();await assert.rejects(save,/bloque/);assert.equal(e.memory.get(KEY),raw);
  await v.open(password);e.memory.set(LEGACY,JSON.stringify(state('rechazada')));await assert.rejects(v.cleanupLegacy(state()),/distintos/);assert.equal(JSON.parse(e.memory.get(LEGACY)).perfiles.alpha.seguimiento.one.etapa,'rechazada');
});
