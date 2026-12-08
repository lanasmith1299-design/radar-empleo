const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs');
(async()=>{
  const browser=await chromium.launch({channel:process.env.RADAR_BROWSER||'msedge',headless:true});
  const context=await browser.newContext();
  await context.route('**/*',route=>route.request().url().startsWith('http://127.0.0.1:8765/')?route.continue():route.abort());
  const page=await context.newPage(),errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  fs.mkdirSync('test-results',{recursive:true});
  for(const [name,width,height] of [['desktop',1440,1000],['android',390,844]]){
    await page.setViewportSize({width,height});
    await page.goto('http://127.0.0.1:8765');
    await page.getByRole('heading',{name:'Menos ruido.'}).waitFor();
    await page.locator('#intel-category').selectOption('billing');
    await page.getByRole('button',{name:'Restablecer filtros'}).click();
    for(const name of ['Mis CVs','Ajustes','Vacantes'])await page.getByRole('button',{name,exact:true}).click();
    await page.screenshot({path:'test-results/'+name+'.png',fullPage:false});
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'horizontal overflow '+name);
    await page.getByLabel('Tema de la interfaz').selectOption('dark');
    await page.reload();
    assert.equal(await page.locator('html').getAttribute('data-theme'),'dark');
    await page.screenshot({path:'test-results/'+name+'-dark.png',fullPage:false});
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'dark overflow '+name);
    await page.getByLabel('Tema de la interfaz').selectOption('light');
    await page.reload();
    assert.equal(await page.locator('html').getAttribute('data-theme'),'light');
    await page.getByLabel('Tema de la interfaz').selectOption('system');
    await page.emulateMedia({colorScheme:'dark'});
    assert.equal(await page.locator('html').getAttribute('data-theme'),null);
    assert.equal(await page.evaluate(()=>getComputedStyle(document.documentElement).getPropertyValue('--bg').trim()),'#111423');
    await page.emulateMedia({colorScheme:'light'});
    console.log(name+': render, filters, navigation, no horizontal overflow');
  }
  assert.deepEqual(errors,[]);
  await browser.close();
})().catch(error=>{console.error(error);process.exit(1);});
