const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const http=require('node:http');
const fs=require('node:fs');
const path=require('node:path');
const crypto=require('node:crypto');
const now=new Date().toISOString(),password='synthetic four long words only';
const master='# Synthetic Person\n## EXPERIENCE\n### Assistant — Synthetic Company\n2020–2024\n- Maintain records.\n- Excel billing and English.\n\n## EDUCATION\nOriginal studies.';
const make=pid=>({id:'synthetic-'+pid,puesto:'Billing Specialist',empresa:'Synthetic Company',fuente:'Synthetic',url:'https://example.invalid/'+pid,ubicacion:'Dominican Republic',descripcion:'Excel billing English Zendesk. No experience required. No upfront costs. Work by email and tickets.',descripcion_completa:true,pago_texto:'USD 20/hour',pago_min_hora:20,pago_max_hora:20,vista_primera_vez:now,publicada:now,costos:{status:'confirmed',evidence:'No upfront costs'},revision:{status:'accessible',application_status:'listed',identity:'same_posting',checked_at:now,location_source:'original',remote_source:'original'},perfiles:{[pid]:{estado:'cumple',filtro:[{regla:'Sin llamadas',resultado:'cumple',detalle:'Email and tickets'}]}}});
const feed={actualizado:now,fuentes:{Synthetic:{ok:true,vacantes:2}},vacantes:[make('luz'),make('cristian')],cvs:'SYNTHETIC_PRIVATE_CV_NOT_FOR_CACHE'};
const chunks=feed.vacantes.map((job,i)=>{const body=JSON.stringify({vacantes:[job]});return {body,archivo:'catalogo-abcdef012345-'+String(i+1).padStart(3,'0')+'.json',sha256:crypto.createHash('sha256').update(body).digest('hex')};});
let update=false;const served=[];
const root=path.resolve('docs');
const version=fs.readFileSync(path.join(root,'sw.js'),'utf8').match(/const VERSION='([^']+)'/)[1],nextVersion=version+'-test-update';
const server=http.createServer((req,res)=>{
  const u=new URL(req.url,'http://localhost');served.push({method:req.method,path:u.pathname});
  if(!(req.headers.cookie||'').includes('radar_test=allowed')){res.writeHead(401);res.end('Synthetic private site');return;}
  if(req.method!=='GET'){res.writeHead(405);res.end();return;}
  if(u.pathname==='/pilot/index.html'){res.writeHead(307,{Location:'/pilot/'});res.end();return;}
  if(u.pathname==='/pilot/data/vacantes.json'){const body=JSON.stringify({...feed,vacantes:undefined,radar_catalogo:1,total:2,partes:chunks.map(({archivo,sha256})=>({archivo,sha256}))});res.writeHead(200,{'Content-Type':'application/json','Content-Length':Buffer.byteLength(body)});res.end(body);return;}
  const chunk=chunks.find(c=>u.pathname==='/pilot/data/'+c.archivo);if(chunk){res.writeHead(200,{'Content-Type':'application/json'});res.end(chunk.body);return;}
  if(u.pathname==='/pilot/data/boveda.json'){res.writeHead(u.searchParams.has('probe')?200:404,{'Content-Type':'application/json'});res.end('{"private":"SYNTHETIC_VAULT_NOT_FOR_CACHE"}');return;}
  const relative=u.pathname.replace(/^\/pilot\//,'')||'index.html';
  if(!/^(?:[\w-]+\.(?:html|js|css|webmanifest)|icons\/[\w-]+\.png)$/.test(relative)){res.writeHead(404);res.end();return;}
  const file=path.join(root,relative);if(!fs.existsSync(file)){res.writeHead(404);res.end();return;}
  let body=fs.readFileSync(file);if(relative==='sw.js'&&update)body=Buffer.from(body.toString().replace("'"+version+"'","'"+nextVersion+"'"));
  const mime=relative.endsWith('.png')?'image/png':relative.endsWith('.js')?'application/javascript':relative.endsWith('.css')?'text/css':relative.endsWith('.webmanifest')?'application/manifest+json':'text/html';
  res.writeHead(200,{'Content-Type':mime,'Cache-Control':'no-store'});res.end(body);
});
(async()=>{
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  const origin='http://127.0.0.1:'+server.address().port,url=origin+'/pilot/';
  const browser=await chromium.launch({channel:'msedge',headless:true});
  try{
    const context=await browser.newContext({viewport:{width:1440,height:1000}}),page=await context.newPage(),errors=[],external=[];
    await context.addCookies([{name:'radar_test',value:'allowed',url:origin}]);
    page.on('pageerror',error=>errors.push(error.message));context.on('request',request=>{if(/^https?:/.test(request.url())&&new URL(request.url()).origin!==origin)external.push(request.url());});
    await page.goto(url);await page.waitForFunction(()=>!!navigator.serviceWorker.controller);
    const session=await context.newCDPSession(page),manifest=await session.send('Page.getAppManifest');
    assert.deepEqual(manifest.errors,[]);assert.equal(JSON.parse(manifest.data).display,'standalone');
    await page.reload();await page.waitForFunction(()=>S.ready);
    await page.locator('#pro-password').fill(password);await page.locator('#pro-repeat').fill(password);await page.getByRole('button',{name:'Proteger mis datos',exact:true}).click();await page.locator('#pro-protection').waitFor();
    await page.evaluate(async master=>{for(const pid of ['luz','cristian'])STORE.perfiles[pid].cvs.master={id:'master',principal:true,tipo:'base',nombre:'Synthetic master '+pid,contenido:master};await guardarStore(true);construir();render();},master);
    for(const pid of ['luz','cristian']){
      await page.getByRole('button',{name:pid==='luz'?'Luz':'Cristian',exact:true}).click();
      await page.getByRole('button',{name:'Postular',exact:true}).click();
      await page.locator('#post-job').selectOption('synthetic-'+pid);
      await page.getByRole('button',{name:'Preparar copia local',exact:true}).click();
      await page.waitForFunction(()=>S.tab==='cvs'&&S.cvs.some(c=>c.tipo==='ajustado'));
      assert.equal(await page.evaluate(()=>PS().cvs.master.contenido),master);
      const copy=await page.evaluate(()=>S.cvs.find(c=>c.tipo==='ajustado'));
      assert.ok(!copy.contenido.toLowerCase().includes('zendesk'));assert.ok(copy.notas.includes('zendesk'));
      await page.getByRole('button',{name:'Confirmar CV revisado',exact:true}).click();
      await page.waitForFunction(()=>applicationCvReviewed(job('synthetic-'+S.pid)));
      const download=page.waitForEvent('download');await page.getByRole('button',{name:'Descargar texto',exact:true}).click();assert.ok((await download).suggestedFilename().endsWith('.txt'));
      await page.getByRole('button',{name:'Volver a esta postulación',exact:true}).click();
      await page.getByRole('button',{name:'Marcar como postulada',exact:true}).click();
      await page.waitForFunction(()=>PS().seguimiento['synthetic-'+S.pid]?.etapa==='postulada');
      await page.evaluate(async()=>{for(const etapa of ['evaluacion','entrevista','oferta','contratada','entrenamiento','empleada'])await guardarJob('synthetic-'+S.pid,{etapa});});
      await page.getByRole('button',{name:/Postulación registrada el/}).click();
      assert.equal(await page.evaluate(()=>PS().seguimiento['synthetic-'+S.pid].etapa),'empleada');
    }
    await page.setViewportSize({width:390,height:844});await page.waitForTimeout(300);assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    await page.getByRole('button',{name:'Uso en PC y celular',exact:true}).click();assert.ok((await page.locator('#radar-app-controls').innerText()).includes('127.0.0.1 funciona solo en esta PC'));
    await page.evaluate(()=>fetch('data/boveda.json?probe=private',{cache:'no-store'}));
    await page.waitForFunction(async()=>!!(await caches.open('radar-pro-public-%2Fpilot%2F-v1')).match(new URL('data/vacantes.json',document.baseURI).href));
    const snapshot=await page.evaluate(async()=>{const names=await caches.keys();const entries=[];for(const name of names)for(const request of await (await caches.open(name)).keys())entries.push(request.url);const response=await (await caches.open('radar-pro-public-%2Fpilot%2F-v1')).match(new URL('data/vacantes.json',document.baseURI).href);return {names,entries,body:await response.text(),local:localStorage.getItem('radar-pro.encrypted.v1')};});
    assert.ok(!snapshot.entries.some(u=>u.includes('boveda')));assert.ok(!snapshot.body.includes('SYNTHETIC_PRIVATE_CV_NOT_FOR_CACHE'));assert.ok(!snapshot.local.includes('Synthetic Person'));
    await context.setOffline(true);await page.reload();await page.locator('#pro-password').fill(password);await page.getByRole('button',{name:'Desbloquear mis datos',exact:true}).click();await page.locator('#pro-protection').waitFor();
    assert.equal(await page.evaluate(()=>S.feedOffline),true);assert.ok((await page.locator('#radar-app-controls').innerText()).includes('Sin conexión'));
    assert.deepEqual(await page.evaluate(()=>['luz','cristian'].map(pid=>({cvs:Object.keys(STORE.perfiles[pid].cvs).length,stage:STORE.perfiles[pid].seguimiento['synthetic-'+pid].etapa}))),[{cvs:2,stage:'empleada'},{cvs:2,stage:'empleada'}]);
    const backupEvent=page.waitForEvent('download');await page.getByRole('button',{name:'Descargar respaldo cifrado',exact:true}).click();assert.ok((await backupEvent).suggestedFilename().includes('cifrado'));
    await context.setOffline(false);update=true;await page.evaluate(()=>RadarAppInstall.state.registration.update());
    await page.getByRole('button',{name:'Actualizar Radar',exact:true}).waitFor();await page.getByRole('button',{name:'Actualizar Radar',exact:true}).click();assert.ok((await page.locator('#radar-app-controls').innerText()).includes('Bloquear mis datos'));assert.equal(await page.evaluate(()=>RadarProPrivacy.controller.state.open),true);
    await page.getByRole('button',{name:'Bloquear mis datos',exact:true}).click();await page.locator('#pro-password').waitFor();
    await page.getByRole('button',{name:'Actualizar Radar',exact:true}).click();await page.waitForFunction(async({version,nextVersion})=>((await caches.keys()).includes('radar-pro-shell-%2Fpilot%2F-'+nextVersion))&&!((await caches.keys()).includes('radar-pro-shell-%2Fpilot%2F-'+version)),{version,nextVersion});
    await page.locator('#pro-password').fill(password);await page.getByRole('button',{name:'Desbloquear mis datos',exact:true}).click();await page.locator('#pro-protection').waitFor();
    assert.equal(await page.evaluate(()=>STORE.perfiles.cristian.seguimiento['synthetic-cristian'].etapa),'empleada');
    fs.mkdirSync('test-results',{recursive:true});await page.screenshot({path:'test-results/pro-pwa-mobile.png'});
    assert.deepEqual(errors,[]);assert.deepEqual(external,[]);await context.close();
    console.log('PWA + flujo personal: manifiesto bajo subruta, ambos perfiles, copia/revisión/descarga local del CV, seguimiento hasta incorporación, cifrado y respaldo offline, actualización bloqueada con datos abiertos, sin caché de bóvedas ni solicitudes externas. Solo datos ficticios.');
  }finally{await browser.close();await new Promise(resolve=>server.close(resolve));}
})().catch(error=>{console.error(error.stack);process.exitCode=1;server.close();});
