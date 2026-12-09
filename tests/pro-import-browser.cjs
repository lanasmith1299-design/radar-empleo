const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const origin=process.argv[2]||'http://127.0.0.1:8768';
const password='synthetic four long words only';
const key='radar-pro.encrypted.v1';
const sample={version:1,perfiles:{
  luz:{perfil:{nombre:'Synthetic A'},cvs:{cv_a:{id:'cv_a',nombre:'Synthetic CV A',contenido:'PRIVATE-SYNTHETIC-A Excel billing English Spanish.',tipo:'base',principal:true}},seguimiento:{sample:{etapa:'entrevista'}},manuales:{},paquetes:{}},
  cristian:{perfil:{nombre:'Synthetic B'},cvs:{cv_b:{id:'cv_b',nombre:'Synthetic CV B',contenido:'PRIVATE-SYNTHETIC-B records data entry English Spanish.',tipo:'base',principal:true}},seguimiento:{sample:{etapa:'entrenamiento'}},manuales:{},paquetes:{}}
}};
(async()=>{
  const browser=await chromium.launch({channel:'msedge',headless:true});
  try{
    const context=await browser.newContext({acceptDownloads:true});
    const external=[],leaks=[],errors=[];
    await context.route('**/*',route=>{
      const request=route.request(),url=request.url();
      if((request.postData()||'').includes('PRIVATE-SYNTHETIC'))leaks.push(url);
      if(new URL(url).origin!==origin){external.push(url);return route.abort();}
      if(url.includes('/data/boveda.json'))return route.fulfill({status:404,body:'{}'});
      return route.continue();
    });
    const page=await context.newPage();page.on('pageerror',error=>errors.push(error.message));
    await page.goto(origin);await page.locator('#pro-recovery').waitFor();
    assert.equal(await page.evaluate(()=>globalThis.isSecureContext&&!!navigator.locks&&!!crypto.subtle),true);
    await page.locator('#pro-recovery > summary').click();
    await page.locator('#pro-restore-file').setInputFiles({name:'respaldo-radar-synthetic.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(sample))});
    await page.getByText('Importar respaldo antiguo sin cifrar',{exact:true}).click();
    await page.locator('#pro-legacy-password').fill(password);await page.locator('#pro-legacy-repeat').fill(password);
    await page.getByRole('button',{name:'Comprobar respaldo antiguo',exact:true}).click();
    await page.locator('#pro-restore-preview').waitFor();
    assert.equal(await page.evaluate(k=>localStorage.getItem(k),key),null);
    await page.locator('#pro-restore-confirm').check();await page.getByRole('button',{name:'Confirmar restauración',exact:true}).click();
    await page.locator('#pro-protection').waitFor();
    assert.equal(await page.evaluate(()=>STORE.perfiles.luz.cvs.cv_a.contenido),sample.perfiles.luz.cvs.cv_a.contenido);
    assert.equal(await page.evaluate(()=>STORE.perfiles.cristian.cvs.cv_b.contenido),sample.perfiles.cristian.cvs.cv_b.contenido);
    assert.equal(await page.evaluate(()=>STORE.perfiles.luz.seguimiento.sample.etapa),'entrevista');
    assert.equal(await page.evaluate(()=>STORE.perfiles.cristian.seguimiento.sample.etapa),'entrenamiento');
    assert.ok(!(await page.evaluate(k=>localStorage.getItem(k),key)).includes('PRIVATE-SYNTHETIC'));
    const event=page.waitForEvent('download');await page.getByRole('button',{name:'Descargar respaldo cifrado',exact:true}).click();
    const download=await event,stream=await download.createReadStream(),chunks=[];
    for await(const part of stream)chunks.push(part);
    const envelope=JSON.parse(Buffer.concat(chunks).toString());
    assert.equal(envelope.app,'radar-pro');assert.ok(!JSON.stringify(envelope).includes('PRIVATE-SYNTHETIC'));
    await page.getByRole('button',{name:'Bloquear mis datos',exact:true}).click();
    await page.getByRole('button',{name:'Desbloquear mis datos',exact:true}).waitFor();
    await page.locator('#pro-password').fill(password);await page.getByRole('button',{name:'Desbloquear mis datos',exact:true}).click();
    await page.locator('#pro-protection').waitFor();
    assert.equal(await page.evaluate(()=>STORE.perfiles.cristian.cvs.cv_b.contenido),sample.perfiles.cristian.cvs.cv_b.contenido);
    assert.deepEqual(errors,[]);assert.deepEqual(external,[]);assert.deepEqual(leaks,[]);
    await context.close();
    console.log('Pro file import: preview and confirmation, two profiles and stages, encrypted download, lock/unlock, zero external requests. Synthetic data in an isolated browser.');
  }finally{await browser.close();}
})().catch(error=>{console.error(error.message);process.exitCode=1;});
