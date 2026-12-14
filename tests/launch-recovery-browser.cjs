const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http'),cp=require('node:child_process');
const root=path.resolve('docs'),password='synthetic four long words only';
const oldWorker=cp.execFileSync('git',['show','93b3164bc6270ca52c945265c07c2c91c4421ecd:docs/sw.js'],{encoding:'utf8'});
let fixed=false;
const server=http.createServer((req,res)=>{
 const url=new URL(req.url,'http://localhost');if(req.method!=='GET'){res.writeHead(405);return res.end();}
 if(url.pathname==='/index.html'){res.writeHead(307,{Location:'/'});return res.end();}
 if(url.pathname==='/recuperar.html'){res.writeHead(307,{Location:'/recuperar'});return res.end();}
 if(url.pathname==='/data/vacantes.json'){res.setHeader('Content-Type','application/json');return res.end('{"actualizado":"2026-12-09","fuentes":{},"vacantes":[]}');}
 const file=url.pathname==='/'?'index.html':url.pathname==='/recuperar'?'recuperar.html':url.pathname.slice(1);
 if(!/^(?:[\w-]+\.(?:html|js|css|webmanifest)|icons\/[\w-]+\.png)$/.test(file)||!fs.existsSync(path.join(root,file))){res.writeHead(404);return res.end();}
 res.setHeader('Content-Type',file.endsWith('.js')?'application/javascript':file.endsWith('.png')?'image/png':file.endsWith('.webmanifest')?'application/manifest+json':file.endsWith('.css')?'text/css':'text/html');res.setHeader('Cache-Control','no-store');res.end(file==='sw.js'&&!fixed?oldWorker:fs.readFileSync(path.join(root,file)));
});
(async()=>{
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));const origin='http://127.0.0.1:'+server.address().port,browser=await chromium.launch({channel:'msedge',headless:true});
 try{
  const context=await browser.newContext({viewport:{width:390,height:844}});let page=await context.newPage();await page.goto(origin);await page.waitForFunction(()=>!!navigator.serviceWorker.controller);
  await page.locator('#pro-password').fill(password);await page.locator('#pro-repeat').fill(password);await page.getByRole('button',{name:'Proteger mis datos',exact:true}).click();await page.locator('#pro-protection').waitFor();await page.waitForFunction(()=>S.ready);
  const before=await page.evaluate(async()=>{
   for(const pid of ['luz','cristian']){STORE.perfiles[pid].cvs.synthetic={id:'synthetic',contenido:'PRIVATE SYNTHETIC CV '+pid};STORE.perfiles[pid].seguimiento.synthetic={etapa:'entrevista'};}
   const media=await RadarPrivateMedia.encrypt(new File(['SYNTHETIC AUDIO'],'synthetic.wav',{type:'audio/wav'}),{titulo:'PRIVATE AUDIO',idioma:'es',alcance:'general'},'luz');await new RadarPrivateMedia.Files().put(media.record);STORE.perfiles.luz.medios[media.meta.id]=media.meta;await guardarStore(true);
   await (await caches.open('radar-pro-shell-%2Fother%2F-old')).put(new URL('/other/index.html',location.origin),new Response('other app'));
   return {cipher:localStorage.getItem('radar-pro.encrypted.v1'),media:media.meta,recordHash:media.record.sha256};
  });
  let failure;try{await page.reload({timeout:15000});}catch(error){failure=error.message;}assert.ok(failure?.includes('ERR_FAILED'),'The old worker must reproduce the reported Android failure');
  fixed=true;page=await context.newPage();await page.goto(origin+'/recuperar');await page.getByRole('button',{name:'Reparar apertura de Radar',exact:true}).click();await page.getByText(/Inicio reparado\./).waitFor();
  await page.getByRole('link',{name:'Abrir Radar Pro',exact:true}).click();await page.locator('#pro-password').waitFor();assert.equal(await page.evaluate(()=>localStorage.getItem('radar-pro.encrypted.v1')),before.cipher);
  await page.locator('#pro-password').fill(password);await page.getByRole('button',{name:'Desbloquear mis datos',exact:true}).click();await page.locator('#pro-protection').waitFor();
  assert.deepEqual(await page.evaluate(()=>['luz','cristian'].map(pid=>({cv:STORE.perfiles[pid].cvs.synthetic.contenido,stage:STORE.perfiles[pid].seguimiento.synthetic.etapa}))),[{cv:'PRIVATE SYNTHETIC CV luz',stage:'entrevista'},{cv:'PRIVATE SYNTHETIC CV cristian',stage:'entrevista'}]);
  assert.equal(await page.evaluate(async id=>(await new RadarPrivateMedia.Files().get(id)).sha256,before.media.blobId),before.recordHash);
  assert.ok(await page.evaluate(async()=>(await caches.keys()).includes('radar-pro-shell-%2Fother%2F-old')));
  await page.getByRole('button',{name:'Bloquear mis datos',exact:true}).click();await page.getByRole('button',{name:'Actualizar Radar',exact:true}).waitFor();await page.getByRole('button',{name:'Actualizar Radar',exact:true}).click();await page.waitForFunction(async()=> (await caches.keys()).includes('radar-pro-shell-%2F-20261214-launch-1'));
  await context.setOffline(true);await page.reload();await page.locator('#pro-password').fill(password);await page.getByRole('button',{name:'Desbloquear mis datos',exact:true}).click();await page.locator('#pro-protection').waitFor();assert.equal(await page.evaluate(()=>STORE.perfiles.cristian.cvs.synthetic.contenido),'PRIVATE SYNTHETIC CV cristian');
  await page.screenshot({path:'test-results/android-launch-2026-12-14/recovered-mobile.png'});await context.close();console.log('PASS: reproduced ERR_FAILED from the old redirected cache, recovered through the separate repair page, preserved exact encrypted vault, both profiles/CVs/stages and encrypted media, kept other scopes, then activated the fix and reopened offline. Synthetic data only.');
 }finally{await browser.close();await new Promise(resolve=>server.close(resolve));}
})().catch(error=>{console.error(error.stack);process.exitCode=1;server.close();});
