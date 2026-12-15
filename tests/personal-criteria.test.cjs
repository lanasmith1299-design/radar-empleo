const {test}=require('node:test');
const assert=require('node:assert/strict');
const criteria=require('../docs/personal-criteria.js');
const intel=require('../docs/intelligence.js');
test('criteria migration keeps both CVs, tracking, custom fields and prior rules; only runs once',()=>{
  const store={perfiles:Object.fromEntries(['luz','cristian'].map(pid=>[pid,{perfil:{reglas:'Previous '+pid,custom:pid},cvs:{base:{contenido:'Private '+pid}},seguimiento:{job:{etapa:'entrevista'}}}]))};
  const before=structuredClone(store);criteria.migrate(store);
  for(const pid of ['luz','cristian']){
    assert.deepEqual(store.perfiles[pid].cvs,before.perfiles[pid].cvs);
    assert.deepEqual(store.perfiles[pid].seguimiento,before.perfiles[pid].seguimiento);
    assert.equal(store.perfiles[pid].perfil.reglasAnterioresBusqueda,'Previous '+pid);
    assert.equal(store.perfiles[pid].perfil.custom,pid);
    assert.match(store.perfiles[pid].perfil.reglas,/USD 1,400-2,500/);
  }
  store.perfiles.luz.perfil.reglas+=' New personal preference';
  const migrated=structuredClone(store);criteria.migrate(store);assert.deepEqual(store,migrated);
});
test('regional exception belongs to this personal search; never overrides listed country exclusions',()=>{
  const make=ubicacion=>({criterios_version:criteria.VERSION,puesto:'Operations Supervisor',ubicacion,descripcion:'Fully remote. Coach a team.'});
  assert.equal(intel.analyze(make('LATAM')).geography.status,'eligible');
  assert.equal(intel.analyze(make('LATAM: Mexico, Colombia')).geography.status,'ineligible');
  assert.equal(intel.analyze({...make('Worldwide'),descripcion:'Must be based in United States'}).geography.status,'ineligible');
  assert.equal(intel.analyze({puesto:'Supervisor',ubicacion:'LATAM'}).geography.status,'review');
});
