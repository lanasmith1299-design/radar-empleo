const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const origin=process.argv[2]||'http://127.0.0.1:8769';
(async()=>{
  const browser=await chromium.launch({channel:'msedge',headless:true});
  try{
    const context=await browser.newContext({viewport:{width:1440,height:1000}}),external=[],errors=[];
    await context.route('**/*',route=>{
      if(new URL(route.request().url()).origin!==origin){external.push(route.request().url());return route.abort();}
      return route.continue();
    });
    const page=await context.newPage();page.on('pageerror',error=>errors.push(error.message));
    await page.goto(origin);await page.locator('#pro-password').fill('synthetic four long words only');await page.locator('#pro-repeat').fill('synthetic four long words only');
    await page.getByRole('button',{name:'Proteger mis datos',exact:true}).click();await page.locator('#pro-protection').waitFor();
    await page.evaluate(async()=>{
      STORE.perfiles.luz.cvs.master={id:'master',principal:true,tipo:'base',nombre:'Synthetic master',contenido:'# Synthetic Person\n## EXPERIENCE\n### Assistant — Synthetic Company\n2020–2024\n- Maintain records.\n- Excel billing and English.\n\n## EDUCATION\nOriginal studies.'};
      S.data={actualizado:new Date().toISOString(),fuentes:{},vacantes:[{id:'synthetic',puesto:'Billing Specialist',empresa:'Synthetic Company',ubicacion:'Dominican Republic',descripcion:'Excel, billing, English and Zendesk. No experience required.',descripcion_completa:true,pago_texto:'USD 20/hour',pago_min_hora:20,pago_max_hora:20,revision:{status:'accessible',checked_at:new Date().toISOString(),location_source:'original',remote_source:'original'},perfiles:{luz:{estado:'cumple',filtro:[{regla:'Sin llamadas',resultado:'cumple'}]}}}]};
      await guardarStore(true);construir();S.tab='vacantes';render();
    });
    const queue=page.getByRole('region',{name:'Avisos del CV maestro'});
    await queue.waitFor();assert.ok((await queue.innerText()).includes('revisar tu CV maestro'));
    fs.mkdirSync('test-results',{recursive:true});
    for(const width of [1440,390]){
      await page.setViewportSize({width,height:1000});await page.waitForTimeout(250);
      await page.emulateMedia({colorScheme:'dark'});await page.screenshot({path:'test-results/cv-alert-dark-'+width+'.png',fullPage:true});
      assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
    }
    await queue.locator('summary').click();await queue.getByRole('button',{name:'Preparar copia',exact:true}).click();
    await page.waitForFunction(()=>S.tab==='cvs'&&S.cvs.some(item=>item.tipo==='ajustado'));
    const result=await page.evaluate(()=>({master:STORE.perfiles.luz.cvs.master.contenido,adjusted:S.cvs.find(item=>item.tipo==='ajustado'),cipher:localStorage.getItem('radar-pro.encrypted.v1'),other:Object.keys(STORE.perfiles.cristian.cvs)}));
    assert.equal(result.master,'# Synthetic Person\n## EXPERIENCE\n### Assistant — Synthetic Company\n2020–2024\n- Maintain records.\n- Excel billing and English.\n\n## EDUCATION\nOriginal studies.');
    assert.ok(!result.adjusted.contenido.toLowerCase().includes('zendesk'));assert.ok(result.adjusted.notas.includes('zendesk'));
    assert.ok(!result.cipher.includes('Synthetic Person'));assert.deepEqual(result.other,[]);
    await page.getByRole('button',{name:'Vacantes',exact:true}).click();
    await page.getByRole('region',{name:'CV adaptado pendiente de revisión'}).waitFor();
    assert.deepEqual(external,[]);assert.deepEqual(errors,[]);
    await context.close();console.log('CV alert browser: red notice, desktop/mobile dark layouts, local encrypted draft, unchanged master and second profile; zero external requests. Synthetic data only.');
  }finally{await browser.close();}
})().catch(error=>{console.error(error.message);process.exitCode=1;});
