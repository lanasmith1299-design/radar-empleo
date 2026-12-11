// Private test origin only; the temporary service credential arrives through hidden stdin.
const {chromium,devices}=require('playwright'),assert=require('node:assert/strict');
process.stdin.setRawMode?.(true);process.stdin.resume();let input='';
console.log('Ready for private Android test JSON (input is hidden).');
process.stdin.on('data',function receive(chunk){input+=chunk.toString();if(!/[\r\n]/.test(input))return;process.stdin.off('data',receive);process.stdin.setRawMode?.(false);process.stdin.pause();const options=JSON.parse(input.trim());input='';console.log('Checking private HTTPS origin with synthetic data.');run(options).catch(error=>{console.error(error.name+': '+error.message);process.exitCode=1;});});
async function run({url,token}){
 const origin=new URL(url).origin,browser=await chromium.launch({channel:'msedge',headless:true});
 try{
  const context=await browser.newContext({...devices['Pixel 7'],extraHTTPHeaders:{'OAI-Sites-Authorization':'Bearer '+token}}),page=await context.newPage(),errors=[];
  await context.route('**/*',route=>new URL(route.request().url()).origin===origin?route.continue():route.abort());
  page.on('pageerror',error=>errors.push(error.name));
  await page.goto(url);await page.waitForFunction(()=>typeof S!=='undefined'&&S.ready,null,{timeout:60000});
  assert.equal(await page.evaluate(()=>S.data.vacantes.length),5309);assert.equal(await page.evaluate(()=>!!S.dataError),false);
  const worker=await page.evaluate(async()=>{try{const registration=await navigator.serviceWorker.register(new URL('sw.js',document.baseURI),{updateViaCache:'none'});return {scope:registration.scope};}catch(error){return {error:error.name,message:error.message};}});console.log(JSON.stringify({worker}));
  if(worker.error&&worker.message.includes('(401)')){console.log(JSON.stringify({status:'partial',https:true,public_jobs:5309,install_verified:false,offline_verified:false,reason:'Temporary service access cannot authenticate the browser worker script; verify with the owner signed in normally.'}));return;}
  assert.ok(!worker.error,'Service worker registration failed');
  await page.waitForFunction(()=>!!navigator.serviceWorker.controller,null,{timeout:30000});
  await page.reload();await page.waitForFunction(()=>S.ready,null,{timeout:60000});
  const client=await context.newCDPSession(page),manifest=await client.send('Page.getAppManifest');assert.deepEqual(manifest.errors,[]);assert.equal(JSON.parse(manifest.data).display,'standalone');
  const pw='synthetic four long words only';await page.locator('#pro-password').fill(pw);await page.locator('#pro-repeat').fill(pw);await page.getByRole('button',{name:'Proteger mis datos',exact:true}).click();await page.locator('#pro-protection').waitFor();
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await page.waitForFunction(async()=>!!(await caches.open('radar-pro-public-%2F-v1')).match(new URL('data/vacantes.json',document.baseURI).href));
  await context.setOffline(true);await page.reload();await page.locator('#pro-password').fill(pw);await page.getByRole('button',{name:'Desbloquear mis datos',exact:true}).click();await page.locator('#pro-protection').waitFor();await page.waitForFunction(()=>S.ready);
  assert.equal(await page.evaluate(()=>S.feedOffline),true);assert.equal(await page.evaluate(()=>S.data.vacantes.length),5309);assert.deepEqual(errors,[]);
  console.log(JSON.stringify({https:true,mobile_emulation:'Pixel 7',public_jobs:5309,manifest_valid:true,service_worker:true,encrypted_gate:true,offline:true,physical_device_test:false}));await context.close();
 }finally{token='';await browser.close();}
}
