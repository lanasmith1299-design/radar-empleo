const {test}=require('node:test');
const assert=require('node:assert/strict');
const evidence=require('../docs/job-evidence.js');
test('publication dates distinguish original, source and first seen without inventing freshness',()=>{
  const now=Date.parse('2026-12-09T18:00:00Z');
  const result=evidence.publication({publicada:'2026-12-08T18:00:00Z',publicada_original:'2026-11-01T18:00:00Z',vista_primera_vez:'2026-12-09'},now);
  assert.equal(result.days,38);assert.equal(result.different,true);assert.equal(result.score,5);
  assert.equal(evidence.publication({vista_primera_vez:'2026-12-09'},now).label,'Fecha desconocida');
  assert.equal(evidence.publication({publicada:'2026-12-12'},now).score,0);
  assert.equal(evidence.publication({publicada:1796832000000},now).days,0);
});
test('original employer destination beats discovery URL; talent pools never get a verified label',()=>{
  const job={url:'https://himalayas.app/jobs/copy',url_fuente:'https://himalayas.app/jobs/copy',url_original:'https://work.mercor.com/jobs/id/role',revision:{status:'accessible',identity:'same_posting',application_status:'listed'}};
  assert.equal(evidence.destination(job).url,job.url_original);assert.equal(evidence.destination(job).official,true);
  job.revision.application_status='talent_pool';assert.equal(evidence.destination(job).blocked,true);
  assert.ok(!evidence.destination(job).label.includes('Abrir vacante original'));
  assert.equal(evidence.destination({url:'javascript:alert(1)'}).url,'');
});
test('legacy private adverts are checked locally for explicit costs without uploading their contents',()=>{
  assert.equal(evidence.costs({descripcion:'Candidates must pay for the background check.'}).status,'blocked');
  assert.equal(evidence.costs({descripcion:'Purchase equipment and receive reimbursement.'}).status,'blocked');
  assert.equal(evidence.costs({descripcion:'We do not charge training fees.'}).status,'unknown');
  assert.equal(evidence.costs({descripcion:'No registration fees. No upfront costs. BYOD.'}).status,'confirmed');
  assert.equal(evidence.costs({descripcion:'Company equipment provided.'}).status,'unknown');
});
