(function(root){
  'use strict';
  const engine=typeof module!=='undefined'&&module.exports?require('../intelligence.js'):root.RadarIntelligence;
  const normalize=value=>String(value||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
  function assess(job,profile,now=Date.now()){
    const current=profile.country==='other'?String(profile.otherCountry||'').trim():profile.country;
    if(!current)return {status:'setup',reason:'Elige el país desde el que trabajarías ahora'};
    const location=job.ubicacion||'',description=job.descripcion||'';
    const present=engine.geography(location,description,current),destination=engine.geography(location,description,'DO');
    const info=engine.analyze(job,current),base={present,destination,info,relocation:'not_confirmed'};
    if(job.ya_no_aparece||job.revision?.status==='closed')return {...base,status:'excluded',reason:'El anuncio está cerrado o ya no aparece'};
    if(present.status==='ineligible'||destination.status==='ineligible')return {...base,status:'excluded',reason:'Restricción incompatible con el país actual o con RD'};
    if(job.revision?.status!=='accessible')return {...base,status:'unverified',reason:'Anuncio original todavía no comprobable'};
    if(job.revision.location_source!=='original'||job.revision.remote_source!=='original')return {...base,status:'unverified',reason:'Ubicación y trabajo remoto no confirmados en el anuncio original'};
    const checked=Date.parse(job.revision.checked_at||'');
    if(!Number.isFinite(checked)||checked>now+300000||now-checked>48*3600000)return {...base,status:'unverified',reason:'Comprobación del anuncio pendiente de actualizar'};
    if(job.descripcion_completa!==true||job.descripcion_truncada)return {...base,status:'unverified',reason:'No hay descripción original suficiente'};
    const text=normalize(description);
    if(/pay (?:an? |the )?(?:application|training|registration) fee|pagar para (?:postular|trabajar)|purchase (?:your|the) equipment/.test(text))return {...base,status:'excluded',reason:'Posible cobro para acceder al trabajo'};
    if(profile.category&&info.category!==profile.category)return {...base,status:'filtered',reason:'Fuera del área elegida'};
    if(Number(profile.minimum)>0&&(info.salary.hourlyMin==null||info.salary.hourlyMin<Number(profile.minimum)))return {...base,status:'filtered',reason:'Pago mínimo no confirmado'};
    if(profile.years!==''&&profile.years!=null&&info.experience.min!=null&&Number(profile.years)<info.experience.min)return {...base,status:'filtered',reason:'Pide más años de experiencia de los indicados'};
    const partTime=/part[ _-]?time|medio tiempo|tiempo parcial/i.test(job.tipo||'');
    if(profile.partTime&&!partTime)return {...base,status:'filtered',reason:'No publica jornada de medio tiempo'};
    const globalOriginal=job.revision.location_source==='original'&&/worldwide|work from anywhere|anywhere in the world|desde cualquier (?:parte|lugar) del mundo/i.test(location+' '+description);
    if(present.status==='eligible'&&destination.status==='eligible')return {...base,status:'both_countries',reason:'El anuncio incluye ambos países; conservar el empleo al mudarse requiere acuerdo con la empresa'};
    if(globalOriginal&&/(?:excluding|except|cannot hire|not eligible|restricted to|not available in)\b/i.test(description))return {...base,status:'unverified',reason:'El anuncio global contiene excepciones que necesitan comprobarse'};
    if(globalOriginal&&present.status!=='unknown'&&destination.status!=='unknown')return {...base,status:'global_advertised',reason:'El anuncio original ofrece alcance global; no confirma una mudanza permanente individual'};
    return {...base,status:'unverified',reason:'No hay evidencia suficiente para ambos países'};
  }
  const api={assess};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.RadarCommunityEligibility=api;
})(typeof globalThis!=='undefined'?globalThis:this);
