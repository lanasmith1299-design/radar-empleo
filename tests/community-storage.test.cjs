const {test}=require('node:test');
const assert=require('node:assert/strict');
const crypto=require('node:crypto').webcrypto;
const {Vault,KEY,PREVIOUS,LEGACY,validateState,parseEnvelope}=require('../docs/community/storage.js');
const password='synthetic four long words only';
function state(stage='entrenamiento'){return {version:1,profile:{country:'US',otherCountry:'',category:'',years:'5',minimum:'20',partTime:false},tracking:{synthetic:{stage,job:{id:'synthetic',puesto:'PRIVATE-TRACKING-SENTINEL',url:'https://example.invalid/job'},updated:'2026-12-08T12:00:00Z'}}};}
function environment(){
  const memory=new Map(),reads=[],writes=[];let tail=Promise.resolve();
  const storage={getItem:key=>{reads.push(key);return memory.get(key)??null;},setItem:(key,value)=>{writes.push(key);memory.set(key,value);},removeItem:key=>memory.delete(key)};
  const withLock=operation=>{const promise=tail.then(operation);tail=promise.catch(()=>{});return promise;};
  const vault=()=>new Vault({storage,crypto,withLock});return {memory,reads,writes,storage,withLock,vault};
}
test('authenticated encrypted persistence, backups and non-extractable session key',async()=>{
  const env=environment(),vault=env.vault(),original=state();await vault.create(password,original);
  assert.ok(!env.memory.get(KEY).includes('PRIVATE-TRACKING-SENTINEL'));assert.ok(!env.memory.get(KEY).includes(password));
  assert.equal(vault.session.key.extractable,false);
  const first=JSON.parse(env.memory.get(KEY));await vault.save(state('contratada'));
  assert.equal(env.memory.get(PREVIOUS),JSON.stringify(first));assert.notEqual(JSON.parse(env.memory.get(KEY)).iv,first.iv);
  const exported=await vault.export(state('incorporada')),fresh=env.vault();assert.equal((await fresh.read(exported,password)).state.tracking.synthetic.stage,'incorporada');
  vault.lock();assert.equal(vault.session,null);assert.equal((await fresh.open(password)).tracking.synthetic.stage,'contratada');
  assert.ok(env.reads.every(key=>[KEY,PREVIOUS,LEGACY].includes(key)));
});
test('wrong password, tampering, unsupported format and hostile fields never overwrite data',async()=>{
  const env=environment(),vault=env.vault();await vault.create(password,state());const raw=env.memory.get(KEY),before=env.writes.length;
  await assert.rejects(vault.open('incorrect password'),/contraseña/);
  const changed=JSON.parse(raw);changed.updated='2026-01-01T00:00:00Z';await assert.rejects(vault.read(JSON.stringify(changed),password),/contraseña/);
  changed.iterations=1;assert.throws(()=>parseEnvelope(JSON.stringify(changed)),/Formato/);
  await assert.rejects(vault.read(JSON.stringify({version:1,perfiles:{luz:{}}}),password),/Formato/);
  assert.throws(()=>validateState({...state(),cv:'PRIVATE-CV'}),/ajenos/);
  assert.throws(()=>validateState({...state(),profile:{...state().profile,country:null}}),/preferencia/);
  const poisoned=state();poisoned.tracking=JSON.parse('{"__proto__":{"stage":"contratada","job":{"id":"__proto__"}}}');assert.throws(()=>validateState(poisoned),/seguimiento/);
  assert.equal(env.writes.length,before);assert.equal(env.memory.get(KEY),raw);
});
test('legacy migration verifies before replacing plaintext and does not read Pro keys',async()=>{
  const env=environment(),vault=env.vault();env.memory.set(LEGACY,JSON.stringify(state()));env.memory.set('radar-libre.v1','PRIVATE-PRO');
  await vault.create(password,vault.legacyState());assert.equal(env.memory.has(LEGACY),false);assert.equal(env.memory.get('radar-libre.v1'),'PRIVATE-PRO');assert.ok(!env.reads.includes('radar-libre.v1'));
  const invalid=environment();invalid.memory.set(LEGACY,'invalid JSON');assert.throws(()=>invalid.vault().legacyState(),/antiguos/);assert.equal(invalid.memory.get(LEGACY),'invalid JSON');assert.equal(invalid.memory.has(KEY),false);
});
test('failed migration and quota errors retain the original recoverable snapshot',async()=>{
  const env=environment();env.memory.set(LEGACY,JSON.stringify(state()));const originalSet=env.storage.setItem;
  env.storage.setItem=(key,value)=>{if(key===KEY)throw Error('Quota exceeded');originalSet(key,value);};
  await assert.rejects(env.vault().create(password,state()),/Quota/);assert.equal(env.memory.get(LEGACY),JSON.stringify(state()));assert.equal(env.memory.has(KEY),false);
  env.storage.setItem=originalSet;const vault=env.vault();await vault.create(password,state());const saved=env.memory.get(KEY);
  env.storage.setItem=(key,value)=>{if(key===KEY)throw Error('Quota exceeded');originalSet(key,value);};
  await assert.rejects(vault.save(state('contratada')),/Quota/);assert.equal(env.memory.get(KEY),saved);assert.equal(env.memory.get(PREVIOUS),saved);assert.equal(vault.isSaved(state('contratada')),false);
  assert.equal((await vault.read(await vault.export(state('contratada')),password)).state.tracking.synthetic.stage,'contratada');
});
test('serialized rapid changes and multi-tab conflicts never silently overwrite newer data',async()=>{
  const env=environment(),first=env.vault(),second=env.vault();await first.create(password,state());await second.open(password);
  await Promise.all([first.save(state('postulada')),first.save(state('entrevista')),first.save(state('contratada'))]);
  const saved=env.memory.get(KEY);assert.equal((await first.read(saved,password)).state.tracking.synthetic.stage,'contratada');
  await assert.rejects(second.save(state('rechazada')),/Otra pestaña/);assert.equal(env.memory.get(KEY),saved);
  const external=await second.export(state('rechazada'));assert.equal((await first.read(external,password)).state.tracking.synthetic.stage,'rechazada');
});
test('recovery requires the expected current version and preserves a usable previous copy',async()=>{
  const env=environment(),vault=env.vault();await vault.create(password,state('postulada'));await vault.save(state('entrevista'));
  const previous=env.memory.get(PREVIOUS),prepared=await vault.read(previous,password);env.memory.set(KEY,'damaged snapshot');
  const restored=await vault.restore(prepared,'damaged snapshot',{previous:true});assert.equal(restored.tracking.synthetic.stage,'postulada');assert.equal(env.memory.get(PREVIOUS),previous);assert.equal((await vault.open(password)).tracking.synthetic.stage,'postulada');
  const current=env.memory.get(KEY);await assert.rejects(vault.restore(prepared,'stale version'),/Otra pestaña/);assert.equal(env.memory.get(KEY),current);
  env.memory.set(KEY,'damaged again');await vault.restore(prepared,'damaged again');assert.equal(env.memory.get(PREVIOUS),previous);
});
test('missing safe browser capabilities and changed legacy data fail closed',async()=>{
  const env=environment(),vault=new Vault({storage:env.storage,crypto});await assert.rejects(vault.create(password,state()),/pestañas/);assert.equal(env.memory.has(KEY),false);
  const changed=environment();changed.memory.set(LEGACY,JSON.stringify(state()));const migration=changed.vault(),read=migration.legacyState();changed.memory.set(LEGACY,JSON.stringify(state('contratada')));await assert.rejects(migration.create(password,read),/antigua cambió/);assert.equal(changed.memory.has(KEY),false);assert.equal(JSON.parse(changed.memory.get(LEGACY)).tracking.synthetic.stage,'contratada');
});
test('leftover plaintext cleanup never removes different or unprotected legacy data',async()=>{
  const env=environment(),vault=env.vault();await vault.create(password,state());env.memory.set(LEGACY,JSON.stringify(state()));await vault.cleanupLegacy(state());assert.equal(env.memory.has(LEGACY),false);
  env.memory.set(LEGACY,JSON.stringify(state('contratada')));await assert.rejects(vault.cleanupLegacy(state()),/distintos/);assert.equal(JSON.parse(env.memory.get(LEGACY)).tracking.synthetic.stage,'contratada');
  vault.lock();await assert.rejects(vault.cleanupLegacy(state()),/Desbloquea|desbloquea/);
  env.memory.delete(KEY);env.memory.set(PREVIOUS,'existing encrypted backup');await assert.rejects(env.vault().create(password,state()),/anterior recuperable/);assert.equal(env.memory.has(KEY),false);
});
test('locking while encryption is running prevents a stale save from writing afterward',async()=>{
  const env=environment(),vault=env.vault();await vault.create(password,state());const before=env.memory.get(KEY),seal=vault.seal.bind(vault);let release,entered;
  const gate=new Promise(resolve=>{release=resolve;}),started=new Promise(resolve=>{entered=resolve;});vault.seal=async(value,session)=>{entered();await gate;return seal(value,session);};
  const pending=vault.save(state('contratada'));await started;vault.lock();release();await assert.rejects(pending,/sesión se bloqueó/);assert.equal(env.memory.get(KEY),before);
});
