(function(root){
  'use strict';
  const VERSION='personal-2026-12-15';
  function rules(pid){return `CRITERIOS PERSONALES VIGENTES - 15 diciembre 2026
- Evaluar a Luz y Cristian de manera independiente, usando solamente el CV de cada persona. No inventar competencias ni probabilidades de contratación.
- Priorizar operaciones, customer operations, client services/customer success, coordinación de proyectos y administración, formación/onboarding, Team Lead, Supervisor y Manager cuando la experiencia real lo permita. También conservar back-office, tickets y soporte escrito compatibles.
- Llamadas administrativas admitidas únicamente en puestos de supervisor o superiores. Excluir atención telefónica de agente, colas personales de call center, ventas telefónicas y cold calling, aunque el título diga Lead o Coordinator. Si el alcance no está claro, indicar qué falta confirmar.
- Totalmente remoto desde República Dominicana. Aceptar RD explícita o LATAM/global sin exclusión de RD. Excluir residencia o permiso de trabajo obligatorio de otro país. Remoto no garantiza movilidad internacional.
- Objetivo por persona: USD 1,400-2,500 mensuales de base fija; aceptar más de USD 2,500. Separar comisiones/bonos/OTE. Una tarifa por hora no garantiza ingresos: convertir solo con horas semanales garantizadas, tarifa x horas x 52 / 12.
- Preferir mañanas y fines de semana libres; Luz puede comenzar a las 7:00 a. m. RD, ideal 9:00 a. m.-3:00 p. m. Otros horarios se muestran claramente, sin descartarlos solo por preferencia.
- Priorizar publicaciones de 24 horas, luego 72 horas y hasta 7 días. De 8-14 días, solo excepciones favorables, activas e identificadas aparte. No confundir primera detección con publicación ni un repost con anuncio nuevo.
- LinkedIn: priorizar menos de 25 solicitudes visibles; 25-50 en segundo lugar; más de 50 fuera del lote principal salvo excepción identificada. Sin contador: competencia no verificable. No convertir clics de solicitar en solicitudes completadas. Aplicar primero solo si <=72 horas, menos de 25 visibles y buen encaje de ambos.
- Sin gastos adelantados ni servicios de pago obligatorios. BYOD y contractor son aceptables. Si ofrecen equipo, confirmar envío a RD; no asumirlo. No aceptar cheques/reembolsos para comprar equipos.
- Inglés/español. No afirmar un título universitario o licencia inexistente; distinguir formación en curso de certificación y experiencia laboral.
- Conservar CV maestro, versiones, decisiones y seguimiento hasta entrenamiento/contratación. Comprobar duplicados y postulaciones previas. No enviar solicitudes automáticamente.
${pid==='luz'?'- Mantener exclusión de TransPerfect, TransPerfect Connect y DataForce como empleadores.':''}`.trim();}
  function migrate(store){
    store.migraciones=Array.isArray(store.migraciones)?store.migraciones:[];
    if(store.migraciones.includes(VERSION))return store;
    for(const pid of ['luz','cristian']){
      const profile=store.perfiles?.[pid]?.perfil;if(!profile)continue;
      profile.reglasAnterioresBusqueda=profile.reglas||'';
      profile.pagoMinAnteriorBusqueda=profile.pagoMin??null;profile.pagoMin=0;
      profile.reglas=rules(pid);profile.busquedaVersion=VERSION;profile.pagoMensualMin=1400;profile.pagoMensualObjetivo=2500;
    }
    store.migraciones.push(VERSION);return store;
  }
  const api={VERSION,rules,migrate};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.RadarPersonalCriteria=api;
})(globalThis);
