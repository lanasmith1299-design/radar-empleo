const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const http=require('node:http');
const fs=require('node:fs');
const path=require('node:path');
const root=path.resolve('docs');
const stamp=new Date().toISOString();
const make=id=>({id,criterios_version:'personal-2026-12-15',puesto:'Operations Supervisor',empresa:'Synthetic Company',url:'https://example.invalid/'+id,fuente:'Synthetic',ubicacion:'LATAM',descripcion:'Excel English. No experience required. Make administrative calls to vendors and supervise the team. No upfront costs.',descripcion_completa:true,pago_texto:'USD 2000/month',pago_min_hora:2000/173.3,vista_primera_vez:stamp,publicada_original:stamp,costos:{status:'confirmed',evidence:'No upfront costs'},revision:{status:'accessible',identity:'same_posting',application_status:'listed',checked_at:stamp,location_source:'original',remote_source:'original'},perfiles:Object.fromEntries(['luz','cristian'].map(pid=>[pid,{estado:'cumple',filtro:[{regla:'Sin llamadas',resultado:'cumple',detalle:'Llamadas administrativas de supervisión: calls to vendors'},{regla:'Base fija mensual',resultado:'cumple',detalle:'USD 2000/month'}]}]))});
let feed={actualizado:stamp,fuentes:{Synthetic:{ok:true,vacantes:1}},vacantes:[make('first')],reanalisis:{fecha:stamp}};
const server=http.createServer((req,res)=>{
  const u=new URL(req.url,'http://localhost');
  if(u.pathname==='/data/vacantes.json'){res.writeHead(200,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end(JSON.stringify(feed));return;}
  const relative=u.pathname==='/'?'index.html':u.pathname.slice(1);
  const file=path.resolve(root,relative);
  if(!file.startsWith(root+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile()){res.writeHead(404);res.end();return;}
  res.writeHead(200,{'Content-Type':file.endsWith('.js')?'application/javascript':file.endsWith('.json')||file.endsWith('.webmanifest')?'application/json':file.endsWith('.css')?'text/css':file.endsWith('.png')?'image/png':'text/html','Cache-Control':'no-store'});res.end(fs.readFileSync(file));
});
server.listen(0,'127.0.0.1',async()=>{
  let browser;
  try{
    browser=await chromium.launch({channel:'msedge',headless:true});
    const origin='http://127.0.0.1:'+server.address().port;
    const context=await browser.newContext(),errors=[],external=[];
    await context.route('**/*',route=>{if(new URL(route.request().url()).origin!==origin){external.push(route.request().url());return route.abort();}return route.continue();});
    const page=await context.newPage();page.on('pageerror',e=>errors.push(e.message));
    await page.goto(origin);
    await page.evaluate(()=>localStorage.setItem('radar-libre.v1',JSON.stringify({version:1,perfiles:Object.fromEntries(['luz','cristian'].map(pid=>[pid,{perfil:{nombre:'Synthetic '+pid,reglas:'Previous '+pid},cvs:{base:{id:'base',nombre:'Synthetic CV',principal:true,tipo:'base',contenido:'PRIVATE SYNTHETIC '+pid+' Excel English'}},seguimiento:{saved:{etapa:'entrevista',notas:'SYNTHETIC tracking '+pid}},manuales:{},paquetes:{}}]))})));
    await page.reload();
    const password='synthetic four long words only';
    await page.locator('#pro-password').fill(password);await page.locator('#pro-repeat').fill(password);
    await page.getByRole('button',{name:'Proteger mis datos',exact:true}).click();
    await page.locator('#pro-protection').waitFor();
    const before=await page.evaluate(()=>JSON.stringify(STORE));
    const cipher=await page.evaluate(()=>localStorage.getItem('radar-pro.encrypted.v1'));
    assert.ok(!cipher.includes('PRIVATE SYNTHETIC'));
    for(const pid of ['luz','cristian']){
      assert.equal(await page.evaluate(pid=>STORE.perfiles[pid].cvs.base.contenido,pid),'PRIVATE SYNTHETIC '+pid+' Excel English');
      assert.equal(await page.evaluate(pid=>STORE.perfiles[pid].seguimiento.saved.etapa,pid),'entrevista');
      assert.match(await page.evaluate(pid=>STORE.perfiles[pid].perfil.reglas,pid),/USD 1,400-2,500/);
      assert.ok((await page.evaluate(pid=>STORE.perfiles[pid].perfil.reglasAnterioresBusqueda,pid)).includes('Previous '+pid));
    }
    await page.locator('[data-radar-feed-refresh]').first().waitFor();
    assert.equal(await page.evaluate(()=>S.jobs.find(j=>j.id==='first').canal),'administrativo');
    assert.equal(await page.evaluate(()=>shortlistAssessment(S.jobs.find(j=>j.id==='first')).ready),true);
    feed={...feed,vacantes:[make('first'),make('second')]};
    await page.locator('[data-radar-feed-refresh]').first().click();
    await page.waitForFunction(()=>S.jobs.some(j=>j.id==='second'));
    assert.equal(await page.evaluate(()=>JSON.stringify(STORE)),before);
    assert.equal(await page.evaluate(()=>localStorage.getItem('radar-pro.encrypted.v1')),cipher);
    await page.getByRole('button',{name:'Bloquear mis datos',exact:true}).click();
    await page.locator('#pro-password').fill(password);await page.getByRole('button',{name:'Desbloquear mis datos',exact:true}).click();await page.locator('#pro-protection').waitFor();
    assert.equal(await page.evaluate(()=>STORE.perfiles.cristian.cvs.base.contenido),'PRIVATE SYNTHETIC cristian Excel English');
    assert.deepEqual(errors,[]);assert.deepEqual(external,[]);
    console.log('PASS: new criteria migrate once, administrative leadership passes, public refresh preserves exact encrypted CVs and both tracking histories, lock/unlock persists; no external requests.');
  }catch(error){console.error(error);process.exitCode=1;}
  finally{if(browser)await browser.close();server.close();}
});
