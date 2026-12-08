const {chromium}=require('playwright');
const assert=require('node:assert/strict');
(async()=>{
  const origin=process.argv[2]||'http://127.0.0.1:8766';
  const browser=await chromium.launch({channel:'msedge',headless:true});
  const page=await browser.newPage(),errors=[],requests=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('request',r=>requests.push(r.url()));
  for(const width of [1440,390]){
    await page.setViewportSize({width,height:900});
    await page.goto(origin);
    await page.waitForFunction(()=>typeof S!=='undefined'&&S.ready);
    assert.equal(await page.evaluate(()=>shortlistJobs().length),2);
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
    assert.equal(await page.locator('input[type="file"],input[type="password"]').count(),0);
    await page.getByLabel('Tema de la interfaz').selectOption('dark');
    await page.reload();
    assert.equal(await page.locator('html').getAttribute('data-theme'),'dark');
    await page.getByLabel('Tema de la interfaz').selectOption('light');
    for(const name of ['Mis CVs','Ajustes','Evaluaciones','Postular','Reclutamiento','Vacantes']){
      await page.getByRole('button',{name,exact:true}).click();
      assert.equal(await page.locator('input[type="file"],input[type="password"]').count(),0);
    }
    await page.locator('#intel-country').selectOption('US');
    assert.equal(await page.evaluate(()=>intelligenceState().country),'US');
    await page.getByRole('button',{name:'Restablecer filtros'}).click();
    await page.getByRole('button',{name:'Perfil B',exact:true}).click();
    assert.equal(await page.evaluate(()=>S.pid),'perfil_b');
    await page.getByRole('button',{name:'Perfil A',exact:true}).click();
    await page.locator('[data-act="selJob"]').first().click();
    await page.locator('[data-act="irPostular"]').first().click();
    await page.getByRole('button',{name:'Simular postulación'}).click();
    assert.equal(await page.evaluate(()=>job(S.post.jobId).etapa),'postulada');
    await page.getByRole('button',{name:'Reclutamiento',exact:true}).click();
    await page.locator('[data-act="selRec"]').first().click();
    await page.locator('select[data-change="etapa"]').selectOption('entrenamiento');
    await page.reload();
    assert.equal(await page.evaluate(()=>S.jobs.some(j=>j.etapa==='entrenamiento')),true);
    assert.equal(await page.evaluate(()=>Object.values(STORE.perfiles.perfil_b.seguimiento).length),0);
    await page.evaluate(()=>{localStorage.clear();location.hash='';});
  }
  assert.deepEqual(errors,[]);
  assert.equal(requests.some(url=>/boveda|api.github|generativelanguage|11434|fonts.googleapis/.test(url)),false);
  assert.equal(requests.some(url=>!url.startsWith(origin)),false);
  await browser.close();
  console.log('Piloto: aislamiento, filtros, temas, perfiles y seguimiento persistente correctos.');
})().catch(e=>{console.error(e);process.exit(1);});
