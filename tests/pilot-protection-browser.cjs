const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs');
(async()=>{
  const origin=process.argv[2]||'http://127.0.0.1:8767';
  const browser=await chromium.launch({channel:'msedge',headless:true});
  const context=await browser.newContext({acceptDownloads:true}),page=await context.newPage(),errors=[],requests=[];
  page.on('pageerror',error=>errors.push(error.message));page.on('request',request=>requests.push(request.url()));
  await page.goto(origin);await page.locator('#pro-password').fill('synthetic four long words only');await page.locator('#pro-repeat').fill('synthetic four long words only');await page.getByRole('button',{name:'Proteger mis datos',exact:true}).click();await page.locator('#pro-protection').waitFor();
  const event=page.waitForEvent('download',{timeout:8000});await page.getByRole('button',{name:'Descargar respaldo cifrado',exact:true}).click();const download=await event;
  assert.match(download.suggestedFilename(),/^respaldo-radar-cifrado-\d{4}-\d{2}-\d{2}\.json$/);
  fs.mkdirSync('test-results',{recursive:true});const path='test-results/pilot-protected-backup.json';await download.saveAs(path);const raw=fs.readFileSync(path,'utf8');assert.equal(JSON.parse(raw).app,'radar-pro');assert.ok(!raw.includes('CV FICTICIO DE PRUEBA'));
  assert.equal(await page.locator('#toast').filter({hasText:'Enlace ficticio'}).count(),0);
  const result=await page.evaluate(async raw=>{const opened=await RadarProPrivacy.controller.vault.read(raw,'synthetic four long words only');return {profiles:Object.keys(opened.state.perfiles).sort(),cv:opened.state.perfiles.perfil_a.cvs.demo.contenido};},raw);
  assert.deepEqual(result.profiles,['perfil_a','perfil_b']);assert.ok(result.cv.includes('CV FICTICIO DE PRUEBA'));
  // Un enlace externo sigue bloqueado, incluso si finge ser un archivo de respaldo.
  await page.evaluate(()=>{const link=document.createElement('a');link.href='https://example.invalid/should-not-open';link.download='respaldo-radar-cifrado-2026-01-01.json';document.body.appendChild(link);link.click();link.remove();});
  await page.getByText('Enlace ficticio: no se abre ninguna postulación real.',{exact:true}).waitFor();
  assert.equal(requests.some(url=>url.startsWith('https://example.invalid')),false);
  await page.getByRole('button',{name:'Bloquear mis datos',exact:true}).click();await page.locator('#pro-recovery summary').first().click();await page.locator('#pro-restore-file').setInputFiles(path);await page.locator('#pro-restore-password').fill('synthetic four long words only');await page.getByRole('button',{name:'Comprobar respaldo cifrado',exact:true}).click();await page.locator('#pro-restore-preview').waitFor();await page.locator('#pro-restore-confirm').check();await page.getByRole('button',{name:'Confirmar restauración',exact:true}).click();await page.locator('#pro-protection').waitFor();assert.equal(await page.evaluate(()=>Object.keys(STORE.perfiles).length),2);
  assert.deepEqual(errors,[]);await browser.close();console.log('Protected pilot: real encrypted download, both profiles, confirmed restore and external-link blocking passed.');
})().catch(error=>{console.error(error);process.exit(1);});
