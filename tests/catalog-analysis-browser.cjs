const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const origin=process.argv[2]||'http://127.0.0.1:8769';
const now=new Date().toISOString();
const rule=(name,result,detail)=>({regla:name,resultado:result,detalle:detail});
const make=(id,changes={})=>({id,puesto:'Billing Specialist '+id,empresa:'Synthetic Company',ubicacion:'Dominican Republic',descripcion:'Excel billing English Spanish. No experience required.',descripcion_completa:true,pago_texto:'USD 20/hour',pago_min_hora:20,pago_max_hora:20,vista_primera_vez:now,costos:{status:'confirmed',evidence:'No upfront costs'},revision:{status:'accessible',application_status:'listed',identity:'same_posting',checked_at:now,location_source:'original',remote_source:'original'},perfiles:Object.fromEntries(['luz','cristian'].map(pid=>[pid,{estado:'cumple',filtro:[rule('Sin llamadas','cumple','Email and tickets')]}])),...changes});
const data={actualizado:now,fuentes:{},reanalisis:{fecha:now},vacantes:[
  make('ready',{fuente:'Himalayas',url:'https://himalayas.app/jobs/synthetic-ready',url_fuente:'https://himalayas.app/jobs/synthetic-ready',url_original:'https://work.mercor.com/jobs/list_synthetic/billing',publicada_fuente:'2026-12-08',publicada_original:'2026-12-05'}),make('compatible',{revision:{status:'unknown',reason:'Original pendiente'}}),
  make('missing',{ubicacion:'LATAM',revision:{status:'unknown'},perfiles:Object.fromEntries(['luz','cristian'].map(pid=>[pid,{estado:'revisar',motivo:'Falta país y salario',filtro:[rule('Acepta RD','no se sabe','País por confirmar'),rule('Pago','no se sabe','Pago no publicado')]}]))}),
  make('excluded',{perfiles:Object.fromEntries(['luz','cristian'].map(pid=>[pid,{estado:'excluida',motivo:'Llamadas obligatorias'}]))}),
  make('closed',{revision:{status:'closed',checked_at:now,reason:'Original cerrado'}}),make('tracking')
]};
(async()=>{
  const browser=await chromium.launch({channel:'msedge',headless:true});
  try{
    const context=await browser.newContext({viewport:{width:1440,height:1000}}),external=[],errors=[];
    await context.route('**/*',route=>{
      const url=route.request().url();
      if(new URL(url).origin!==origin){external.push(url);return route.abort();}
      if(url.includes('/data/vacantes.json'))return route.fulfill({json:data});
      return route.continue();
    });
    const page=await context.newPage();page.on('pageerror',error=>errors.push(error.message));
    await page.goto(origin);await page.locator('#pro-password').fill('synthetic four long words only');await page.locator('#pro-repeat').fill('synthetic four long words only');await page.getByRole('button',{name:'Proteger mis datos',exact:true}).click();await page.locator('#pro-protection').waitFor();
    await page.evaluate(async()=>{
      for(const pid of ['luz','cristian']){for(let i=0;i<3;i++)STORE.perfiles[pid].cvs['cv'+i]={id:'cv'+i,principal:i===0,tipo:'base',nombre:'Synthetic '+pid+' '+i,contenido:i===0?'':'Excel billing English Spanish'};STORE.perfiles[pid].seguimiento.tracking={etapa:'entrevista'};}
      await guardarStore(true);construir();S.tab='vacantes';render();
    });
    const overview=page.getByRole('region',{name:'Análisis del catálogo por perfil'});
    await overview.waitFor();assert.ok((await overview.innerText()).includes('6 vacantes analizadas'));
    assert.ok((await overview.innerText()).includes('Cristian: 3 CVs (2 con contenido)'));
    for(const id of ['listas','compatibles','datos','excluidas','cerradas','proceso'])assert.equal(await overview.locator('[data-id="catalogo:'+id+'"] .num').innerText(),'1');
    await page.setViewportSize({width:978,height:900});await page.waitForTimeout(250);
    await overview.locator('[data-id="catalogo:datos"]').click();
    const heading=page.locator('#vacancy-results-title');await heading.waitFor();
    assert.ok((await heading.innerText()).includes('Información por confirmar'));
    assert.ok((await heading.innerText()).includes('Luz'));
    assert.ok((await page.locator('#vacancy-results').innerText()).includes('1 resultado con los filtros actuales'));
    const titleBox=await heading.boundingBox();assert.ok(titleBox.y>=0&&titleBox.y<900);
    assert.equal(await page.evaluate(()=>document.activeElement.id),'vacancy-results-title');
    assert.ok((await page.locator('[data-act="selJob"][data-id="missing"] .job-rank').innerText()).includes('#1'));
    await page.locator('[data-act="selJob"][data-id="missing"]').click();
    const result=page.getByRole('region',{name:'Resultado del análisis'});await result.waitFor();
    assert.equal(await page.evaluate(()=>document.activeElement.id),'vacancy-detail');
    assert.ok((await result.innerText()).includes('Pago no publicado'));assert.ok((await result.innerText()).includes('País por confirmar'));
    await result.getByRole('button',{name:'Marcar como verificada por mí',exact:true}).click();
    await page.getByRole('dialog').waitFor();assert.equal(await page.evaluate(()=>STORE.perfiles.luz.seguimiento.missing?.estado),undefined);
    await page.getByRole('dialog').getByRole('button',{name:'Marcar como verificada por mí',exact:true}).click();
    await page.waitForFunction(()=>S.filtro==='verificada'&&STORE.perfiles.luz.seguimiento.missing?.estado==='verificada');
    assert.ok((await result.innerText()).includes('Datos que siguen sin confirmar'));
    assert.equal(await page.evaluate(()=>STORE.perfiles.luz.seguimiento.missing.revisionManual.datosPendientesAceptados.some(item=>item.name==='Pago')),true);
    await page.getByRole('button',{name:'Cristian',exact:true}).click();await overview.waitFor();
    const overviewBox=await overview.boundingBox();assert.ok(overviewBox.y>=0&&overviewBox.y<900);
    assert.equal(await page.evaluate(()=>STORE.perfiles.cristian.seguimiento.missing?.estado),undefined);
    assert.equal(await overview.locator('[data-id="catalogo:datos"] .num').innerText(),'1');
    await page.setViewportSize({width:390,height:844});await page.waitForTimeout(250);
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
    await overview.locator('[data-id="catalogo:listas"]').click();
    await page.locator('[data-act="selJob"][data-id="ready"]').click();
    const direct=page.getByRole('link',{name:'Abrir vacante original ↗',exact:true});
    assert.equal(await direct.getAttribute('href'),'https://work.mercor.com/jobs/list_synthetic/billing');
    const proof=page.getByRole('region',{name:'Procedencia y vigencia'});
    assert.ok((await proof.innerText()).includes('Las fechas difieren'));
    assert.equal(await proof.getByRole('link',{name:'Consultar publicación en la fuente de descubrimiento ↗'}).getAttribute('href'),'https://himalayas.app/jobs/synthetic-ready');
    await page.screenshot({path:'test-results/mercor-evidence-mobile.png',fullPage:false});
    assert.deepEqual(external,[]);assert.deepEqual(errors,[]);
    await context.close();console.log('Catalog browser: both profiles and imported CV counts, complete categories, missing fields, explicit manual confirmation, isolated decisions and mobile layout; no external requests. Synthetic data only.');
  }finally{await browser.close();}
})().catch(error=>{console.error(error.message);process.exitCode=1;});
