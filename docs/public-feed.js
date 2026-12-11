'use strict';
(function(root){
  // Public catalog only: split static files retain every job and the original date.
  async function read(response,source,fetcher=root.fetch.bind(root)){
    if(!response.ok)throw Error('Catálogo no disponible (HTTP '+response.status+')');
    const data=await response.json();
    if(data?.radar_catalogo!==1)return data;
    if(!Array.isArray(data.partes)||!data.partes.length||data.partes.length>16||!Number.isInteger(data.total)||data.total<0||data.total>30000)throw Error('Índice del catálogo no válido');
    const base=new URL('./',source),seen=new Set(),vacantes=[];
    for(const part of data.partes){
      if(!part||typeof part.archivo!=='string'||!/^catalogo-[a-f0-9]{12}-[0-9]{3}\.json$/.test(part.archivo)||!/^[a-f0-9]{64}$/.test(part.sha256||''))throw Error('Parte del catálogo no válida');
      const url=new URL(part.archivo,base);
      const r=await fetcher(url.href,{cache:'no-store',credentials:'same-origin'});
      if(!r.ok)throw Error('No se pudo cargar una parte del catálogo');
      const bytes=await r.arrayBuffer();if(bytes.byteLength>8000000)throw Error('Parte del catálogo demasiado grande');
      const digest=Array.from(new Uint8Array(await root.crypto.subtle.digest('SHA-256',bytes)),x=>x.toString(16).padStart(2,'0')).join('');
      if(digest!==part.sha256)throw Error('El catálogo está incompleto o cambió durante la descarga. Recarga Radar.');
      const chunk=JSON.parse(new TextDecoder().decode(bytes));
      if(!Array.isArray(chunk.vacantes)||vacantes.length+chunk.vacantes.length>data.total)throw Error('Cantidad de vacantes no válida');
      for(const job of chunk.vacantes){if(!job||typeof job.id!=='string'||seen.has(job.id))throw Error('Vacante duplicada o no válida');seen.add(job.id);vacantes.push(job);}
    }
    if(vacantes.length!==data.total)throw Error('Faltan vacantes del catálogo');
    const {radar_catalogo,partes,total,...metadata}=data;
    return {...metadata,vacantes};
  }
  const api={read};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.RadarPublicFeed=api;
})(globalThis);
