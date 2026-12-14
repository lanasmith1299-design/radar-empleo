const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
function worker(){const handlers={},context=vm.createContext({URL,Request,Response,Headers,Object,Date,JSON,caches:{},importScripts:()=>{},self:{registration:{scope:'https://example.invalid/radar-pro/'},addEventListener:(event,handler)=>handlers[event]=handler}});vm.runInContext(fs.readFileSync('docs/sw.js','utf8'),context);return {context,handlers};}
test('manifest uses relative scope, standalone mode and local icons without changing storage keys',()=>{
 const m=JSON.parse(fs.readFileSync('docs/manifest.webmanifest','utf8'));assert.equal(m.id,'./');assert.equal(m.scope,'./');assert.equal(m.display,'standalone');
 for(const icon of m.icons){assert.ok(!icon.src.includes('://'));const data=fs.readFileSync('docs/'+icon.src);assert.equal(data.readUInt32BE(16),Number(icon.sizes.split('x')[0]));}
 assert.ok(fs.readFileSync('docs/pro-storage.js','utf8').includes("KEY='radar-pro.encrypted.v1'"));
});
test('service worker bypasses vaults, backup paths, foreign hosts, POST and authorization',()=>{
 const {handlers}=worker();
 for(const [url,options] of [['https://example.invalid/radar-pro/data/boveda.json',{}],['https://example.invalid/radar-pro/backups/test.json',{}],['https://api.github.com/repos/x/contents/data/boveda.json',{}],['https://example.invalid/radar-pro/data/vacantes.json',{method:'POST',body:'SYNTHETIC'}],['https://example.invalid/radar-pro/data/vacantes.json',{headers:{Authorization:'Bearer SYNTHETIC'}}]]){
  let handled=false;handlers.fetch({request:new Request(url,options),respondWith:()=>handled=true});assert.equal(handled,false,url);
 }
});
test('offline public projection excludes private top-level, CV and profile data',()=>{
 const {context}=worker();context.data={actualizado:'2026-12-09',fuentes:{},cvs:'PRIVATE_ROOT',secretos:'TOKEN',vacantes:[{id:'public',puesto:'Billing Specialist',cvs:'PRIVATE_JOB',notas:'PRIVATE_NOTES',perfiles:{luz:{estado:'cumple',cvs:'PRIVATE_PROFILE',perfil:{nombre:'PRIVATE_NAME'}},unknown:{estado:'cumple'}}}]};
 const result=JSON.parse(vm.runInContext('JSON.stringify(publicSnapshot(data))',context));assert.deepEqual(result.vacantes,[{id:'public',puesto:'Billing Specialist',perfiles:{luz:{estado:'cumple'}}}]);assert.ok(!JSON.stringify(result).includes('PRIVATE'));
});
test('updating a scope only removes old shells from the same installation',async()=>{
 const {context,handlers}=worker(),removed=[];context.caches={keys:async()=>['radar-pro-shell-%2Fradar-pro%2F-old','radar-pro-shell-%2Fother%2F-old','other-app'],delete:async key=>removed.push(key)};context.self.clients={claim:async()=>{}};
 let activation;handlers.activate({waitUntil:promise=>activation=promise});await activation;assert.deepEqual(removed,['radar-pro-shell-%2Fradar-pro%2F-old']);
});

test('navigation copy strips a followed redirect while preserving the page and headers',async()=>{
 const {context}=worker(),response=new Response('synthetic app shell',{headers:{'Content-Type':'text/html','X-Synthetic':'preserved','Content-Encoding':'gzip','Content-Length':'3'}});Object.defineProperty(response,'redirected',{value:true});context.input=response;
 const result=await vm.runInContext('navigationCopy(input)',context);assert.equal(result.redirected,false);assert.equal(result.status,200);assert.equal(result.headers.get('X-Synthetic'),'preserved');assert.equal(result.headers.has('Content-Encoding'),false);assert.equal(result.headers.has('Content-Length'),false);assert.equal(await result.text(),'synthetic app shell');
 const ordinary=new Response('ordinary');context.input=ordinary;assert.equal(await vm.runInContext('navigationCopy(input)',context),ordinary);
});
