const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs');
(async()=>{
  const browser=await chromium.launch({channel:process.env.RADAR_BROWSER||'msedge',headless:true});
  const context=await browser.newContext();
  const now=new Date().toISOString();
  const feed={actualizado:now,vacantes:Array.from({length:60},(_,index)=>({id:'community-'+index,puesto:'Asesor administrativo · ejemplo '+(index+1),empresa:'Empresa de prueba',url:'https://jobs.lever.co/example/role',ubicacion:index%2?'Worldwide':'United States, Dominican Republic',descripcion:'Fully remote. Work from anywhere in the world. No experience required. '+('Maintain accurate records and assist customers by email. '.repeat(15)),descripcion_completa:true,descripcion_truncada:false,pago_texto:'USD 25/hour',tipo:'PART_TIME',vista_primera_vez:now,publicada:now,revision:{status:'accessible',location_source:'original',remote_source:'original',checked_at:now}}))};
  await context.route('**/*',route=>{const url=route.request().url();if(url.endsWith('/data/comunidad.json'))return route.fulfill({json:feed});return url.startsWith('http://127.0.0.1:8765/')?route.continue():route.abort();});
  await context.addInitScript(()=>{localStorage.setItem('radar-libre.v1','PRIVATE-PRO-CV-SENTINEL');localStorage.setItem('radar-vault-token.v2-preview','PRIVATE-PRO-TOKEN-SENTINEL');window.storageReads=[];const get=Storage.prototype.getItem;Storage.prototype.getItem=function(key){window.storageReads.push(key);return get.call(this,key);};});
  const page=await context.newPage(),errors=[],requests=[];
  const password='synthetic four long words only';
  async function unlock(){if(await page.locator('#vault-create').isVisible()){await page.locator('#vault-new-password').fill(password);await page.locator('#vault-repeat-password').fill(password);await page.getByRole('button',{name:'Proteger mis datos',exact:true}).click();}else{await page.locator('#vault-open-password').fill(password);await page.getByRole('button',{name:'Desbloquear mis datos',exact:true}).click();}await page.locator('#private-preferences').waitFor({state:'visible'});}
  page.on('pageerror',error=>errors.push(error.message));page.on('request',request=>requests.push(request.url()));
  fs.mkdirSync('test-results',{recursive:true});
  for(const [name,width,height]of [['community-desktop',1440,1000],['community-android',390,844]]){
    await page.setViewportSize({width,height});await page.goto('http://127.0.0.1:8765/community/');
    await unlock();
    await page.getByLabel('¿Desde qué país trabajarías ahora?').selectOption('US');
    await page.getByRole('button',{name:'Guardar mis preferencias'}).click();
    await page.getByRole('heading',{name:'60 oportunidades con anuncio comprobado'}).waitFor();
    assert.equal(await page.locator('.job').count(),20);
    await page.getByRole('button',{name:'Mostrar más (20)',exact:true}).click();assert.equal(await page.locator('.job').count(),40);
    await page.locator('[data-stage]').first().selectOption('entrenamiento');
    await page.getByText('Cambios guardados y cifrados en este dispositivo.',{exact:true}).waitFor();
    await page.getByRole('button',{name:'Mis postulaciones',exact:true}).click();assert.equal(await page.locator('.job').count(),1);
    await page.reload();await unlock();await page.getByRole('button',{name:'Mis postulaciones',exact:true}).click();assert.equal(await page.locator('[data-stage]').first().inputValue(),'entrenamiento');
    await page.getByRole('button',{name:'Ver oportunidades',exact:true}).click();
    await page.getByLabel('Tema de la interfaz').selectOption('dark');await page.reload();await unlock();assert.equal(await page.locator('html').getAttribute('data-theme'),'dark');
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    assert.ok(await page.evaluate(()=>window.storageReads.every(key=>!key.startsWith('radar-libre')&&!key.startsWith('radar-vault'))));
    assert.ok(!(await page.locator('body').innerText()).includes('PRIVATE-PRO'));
    assert.ok(await page.evaluate(()=>{const raw=localStorage.getItem('radar-community.v2');return raw&&!raw.includes('entrenamiento')&&!raw.includes('Asesor administrativo');}));
    await page.screenshot({path:'test-results/'+name+'-dark.png',fullPage:false});
    await page.getByLabel('Tema de la interfaz').selectOption('light');await page.screenshot({path:'test-results/'+name+'.png',fullPage:false});
    console.log(name+': countries, 60 results paginated, training persisted, themes, no Pro data access');
  }
  assert.ok(requests.every(url=>!url.includes('boveda')&&!url.includes('perfiles.json')&&!url.includes('vacantes.json')));
  assert.deepEqual(errors,[]);await browser.close();
})().catch(error=>{console.error(error);process.exit(1);});
