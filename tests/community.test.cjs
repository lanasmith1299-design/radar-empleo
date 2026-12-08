const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const community=require('../docs/community/eligibility.js');
function job(overrides={}){return {id:'synthetic',puesto:'Senior Billing Manager',empresa:'Synthetic',ubicacion:'United States, Dominican Republic',descripcion:'Fully remote. No experience required. '+('Maintain billing records accurately. '.repeat(25)),descripcion_completa:true,descripcion_truncada:false,pago_texto:'USD 25/hour',tipo:'PART_TIME',revision:{status:'accessible',checked_at:new Date().toISOString(),location_source:'original',remote_source:'original'},...overrides};}
test('current country is required and remote US only never promises relocation to RD',()=>{
  assert.equal(community.assess(job(),{country:''}).status,'setup');
  assert.equal(community.assess(job({ubicacion:'United States'}),{country:'US'}).status,'excluded');
  assert.equal(community.assess(job({ubicacion:'Dominican Republic'}),{country:'US'}).status,'excluded');
});
test('both countries and worldwide advertising are not employer relocation approval',()=>{
  const both=community.assess(job(),{country:'US'});
  assert.equal(both.status,'both_countries');assert.equal(both.relocation,'not_confirmed');
  const worldwide=community.assess(job({ubicacion:'Worldwide'}),{country:'US'});
  assert.equal(worldwide.status,'global_advertised');assert.equal(worldwide.relocation,'not_confirmed');
  assert.equal(community.assess(job({ubicacion:'LATAM'}),{country:'US'}).status,'unverified');
  assert.equal(community.assess(job({ubicacion:'Worldwide',descripcion:'Work from anywhere except in the USA.'}),{country:'US'}).status,'unverified');
});
test('only fresh original evidence, not feed tags or pro filters, determines community listing',()=>{
  assert.equal(community.assess(job({revision:{status:'accessible',checked_at:new Date().toISOString()}}),{country:'US'}).status,'unverified');
  assert.equal(community.assess(job({revision:{status:'accessible',location_source:'original',remote_source:'original',checked_at:'2020-01-01'}}),{country:'US'}).status,'unverified');
  assert.equal(community.assess(job({perfiles:{luz:{estado:'excluida'},cristian:{estado:'excluida'}}}),{country:'US'}).status,'both_countries');
  assert.equal(community.assess(job({descripcion:'Worldwide. Must be based in United States.'}),{country:'US'}).status,'excluded');
});
test('preferences are not age or pension exclusions and unknown pay is not assumed',()=>{
  assert.equal(community.assess(job(),{country:'US',partTime:true,minimum:'20'}).status,'both_countries');
  assert.equal(community.assess(job({pago_texto:'Not published'}),{country:'US',minimum:'20'}).status,'filtered');
  assert.equal(community.assess(job({tipo:'FULL_TIME'}),{country:'US',partTime:true}).status,'filtered');
  assert.equal(community.assess(job({descripcion:'5 years of experience. Fully remote.'}),{country:'US',years:'2'}).status,'filtered');
  assert.equal(community.assess(job(),{country:'US',age:80,pension:true}).status,'both_countries');
});
test('community frontend never imports Pro storage, vault, tokens or AI integrations',()=>{
  const app=fs.readFileSync('docs/community/community.js','utf8'),html=fs.readFileSync('docs/community/index.html','utf8');
  const storage=fs.readFileSync('docs/community/storage.js','utf8');assert.ok(storage.includes("LEGACY='radar-community.v1'"));assert.ok(storage.includes("KEY='radar-community.v2'"));
  for(const forbidden of ['radar-libre.v1','boveda.json','radar-vault-token','generativelanguage.googleapis.com','11434','intelligence-ui.js'])assert.ok(!app.includes(forbidden)&&!html.includes(forbidden));
  assert.ok(html.includes('accept="application/json,.json"'));assert.ok(!html.includes('fonts.googleapis'));
});
