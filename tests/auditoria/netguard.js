// Bloquea cualquier conexión de red saliente desde Node (prueba de que no se toca el backend real).
const net=require('net'),tls=require('tls'),dns=require('dns');
const boom=(n)=>function(){ console.error('NETGUARD: intento de red bloqueado ('+n+') '+JSON.stringify([].slice.call(arguments,0,1)).slice(0,200)); process.exitCode=77; throw new Error('NETGUARD '+n);};
net.connect=net.createConnection=boom('net.connect'); tls.connect=boom('tls.connect');
dns.lookup=boom('dns.lookup');
const orig=net.Socket.prototype.connect; net.Socket.prototype.connect=boom('Socket.connect');
global.fetch=boom('global.fetch');
/* «¿Cuándo vuelve?» (12/2026) se abre en cada atención sin próxima fecha. Las pruebas de otros temas la dan por contestada;
   e2e-preguntas.js la prueba de verdad (corre con PREGUNTAS=1). El panel no tiene ningún interruptor para esto. */
if(!process.env.PREGUNTAS&&!/e2e-preguntas/.test(process.argv[1]||'')){
  try{const {chromium}=require('playwright-core'), lanzar=chromium.launch.bind(chromium);
    chromium.launch=async function(o){const b=await lanzar(o), nc=b.newContext.bind(b);
      b.newContext=async function(c){const x=await nc(c); await x.addInitScript(()=>document.addEventListener('DOMContentLoaded',()=>{window.proxAntesDeGuardar=()=>false})); return x};
      return b}}catch(e){}}
