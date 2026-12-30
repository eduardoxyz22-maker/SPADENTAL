/* Cabecera de fin de año (30/12/2026 al 1/1/2027): la hizo Jarvis, la pasó Eduardo el 30/12. La carga el módulo AÑO NUEVO del panel. */
(function(){
(function (ventana) {
  'use strict';

  // Ambas medianoches en America/La_Paz son UTC−04:00.
  const inicio = Date.parse('2027-01-01T00:00:00-04:00');
  const fin = Date.parse('2027-01-02T00:00:00-04:00');
  const calendario = new Intl.DateTimeFormat('es-BO', {
    timeZone: 'America/La_Paz', year: 'numeric', month: '2-digit', day: '2-digit'
  });

  function fechaBoliviana(ms) {
    const partes = {};
    for (const parte of calendario.formatToParts(ms)) partes[parte.type] = parte.value;
    return partes.year + '-' + partes.month + '-' + partes.day;
  }

  function describir(dias, horas, minutos, segundos) {
    const cantidad = horas || minutos || segundos;
    const unidad = horas ? 'hora' : minutos ? 'minuto' : 'segundo';
    const detalle = cantidad + ' ' + unidad + (cantidad === 1 ? '' : 's');
    if (dias === 0) return (cantidad === 1 ? 'Falta ' : 'Faltan ') + detalle;

    const principal = dias === 1 ? 'Falta 1 día' : 'Faltan ' + dias + ' días';
    return cantidad ? principal + ' y ' + detalle : principal;
  }

  ventana.relojSpa = function relojSpa(fechaEnMs = Date.now()) {
    if (!Number.isFinite(fechaEnMs)) throw new TypeError('Se esperaba una fecha en milisegundos');
    const fechaLocal = fechaBoliviana(fechaEnMs);
    const restante = inicio - fechaEnMs;
    if (restante <= 0) {
      const saludar = fechaEnMs < fin;
      return {
        fase: saludar ? 'nuevo' : 'fin',
        dias: 0, horas: 0, minutos: 0, segundos: 0,
        texto: saludar ? '¡Feliz 2027!' : '', fechaLocal
      };
    }

    // Evita mostrar 00:00:00 antes de que empiece el año.
    const total = Math.max(1, Math.floor(restante / 1000));
    const dias = Math.floor(total / 86400);
    const horas = Math.floor(total / 3600) % 24;
    const minutos = Math.floor(total / 60) % 60;
    const segundos = total % 60;
    const fase = dias > 1 ? 'dias' : dias === 1 ? 'dia' : 'horas';
    return { fase, dias, horas, minutos, segundos,
      texto: describir(dias, horas, minutos, segundos), fechaLocal };
  };
})(window);

;
/* SPA Dental · fuegos de fin de año.
   El lienzo se entrega limpio y en píxeles CSS. El reloj es externo, en segundos. */
(function () {
  'use strict';
  const ciclo = 12, tau = 2 * Math.PI;
  const limitar = x => Math.max(0,Math.min(1,x));
  const curva = x => {x = limitar(x); return x*x*(3-2*x)};
  const tonos = ['255,177,80','255,218,149','255,240,213','210,236,148'];
  let semilla = 72942;
  const azar = () => ((semilla = (Math.imul(1664525,semilla)+1013904223)>>>0) / 4294967296);
  const varia = (a,b) => a + (b-a)*azar();
  // Posición horizontal, altura, radio equivalente en una cabecera de 204 px,
  // instante del estallido, deriva y tipo de carga.
  const programa = [
    [.185,.359,79,11.15,-4,0], [.806,.333,74,11.32,3,1],
    [.297,.417,37,11.55,-4,2],[.708,.455,40,11.48,4,2],
    [.493,.335,63,11.34,-3,3],
    [.113,.539,36,.60,3,2], [.894,.516,43,.83,-3,2],
    [.253,.316,71,1.16,4,1], [.765,.361,80,1.35,-4,0],
    [.437,.255,39,1.59,-4,3],[.577,.268,33,1.70,4,3],
    [.160,.398,46,2.12,-5,2],
    [.798,.384,81,4.96,-3,0], [.705,.411,41,5.30,4,2],
    [.176,.321,72,5.66,5,1],[.288,.492,41,5.92,-2,2],
    [.548,.321,57,6.13,-2,3],
    [.872,.547,38,7.50,-2,2], [.224,.345,71,8.02,-4,0],
    [.751,.327,66,8.51,4,1],[.119,.443,39,8.60,4,2]
  ];
  const cargas = programa.map(([x,y,r,inicio,viento,tipo])=>{
    const n = [144,122,59,66][tipo];
    const tiras = [];
    for(let i=0;i<n;i++){
      // Distribución en una esfera ligeramente irregular proyectada al plano.
      const a = tipo===3 ? varia(-2.92,-.2) : azar()*tau;
      const z = varia(-1,1);
      const radio = Math.sqrt(1-z*z) * r * varia(.78,1.21);
      const rapidez = tipo===0 ? varia(1.4,2.22) : varia(1.8,2.7);
      const largo = azar() < .60;
      const q = azar();
      const tono = q<.13?0:q<.66?1:q<.955?2:3;
      tiras.push({
        vx:Math.cos(a)*radio, vy:Math.sin(a)*radio*.95-r*.083, rapidez,
        g:varia(.45,.72)*r, vida:varia(1.06,2.25)*(tipo===0?1.22:tipo===2 ? .81 : 1),
        mecha:varia(0,.08), largo:largo ? varia(.51,1.21) : varia(.09,.37),
        energia:varia(.47,1), fase:azar()*tau, brillo:varia(9,24),
        grosor:varia(.64,1.22)*(r<50 ? .79 : 1), tono,
        quiebro:varia(-.047,.047)*r, viento:viento+varia(-1.7,1.7)
      });
    }
    return {x,y,r,inicio,viento,tipo,tiras,
      salida:varia(-.061,.061),ascenso:varia(.54,.827)};
  });
  // Destellos precalculados. El centro marfil se vuelve ámbar al enfriarse.
  let puntas,halo;
  function textura(rgb,centro) {
    const c=document.createElement('canvas');
    c.width=c.height=64;
    const g=c.getContext('2d'),z=g.createRadialGradient(32,32,0,32,32,32);
    const tint=a=>'rgba('+rgb+','+a+')';
    z.addColorStop(0,centro?'#fffef2':tint(1));
    z.addColorStop(.11,centro?'#fff9dc':tint(.86));
    z.addColorStop(.19,tint(centro ? .81 : .71));
    z.addColorStop(.33,tint(centro ? .29 : .47));
    z.addColorStop(.60,tint(centro ? .074 : .14));
    z.addColorStop(1,tint(0));
    g.fillStyle=z;g.fillRect(0,0,64,64);
    return c;
  }
  const proyectar=(p,t)=>{
    const s=1-Math.exp(-p.rapidez*t);
    const caida=t-s/p.rapidez;
    return [p.vx*s + p.viento*caida+p.quiebro*s*s*s,
      p.vy*s + p.g*caida];
  };
  function cohete(c,b,t,dx,dy) {
    const a=1+t/b.ascenso;
    const px=f=>dx*f+2*Math.sin(f*3.14),py=f=>dy*(.61*f+.39*f*f);
    const desvanecer=curva(a*5);
    c.globalAlpha*=desvanecer;
    const x=px(1-a),y=py(1-a);
    c.drawImage(puntas[1],x-5,y-5,10,10);
    c.beginPath();
    for(let i=0;i<26;i++){
      const k=i/26;
      const f=1-a+Math.min(a,.37)*k;
      const u=px(f)+Math.sin(i*8.74)*k*1.5,v=py(f);
      c.moveTo(u,v);c.lineTo(u,v+2-1.8*k);
    }
    c.lineWidth=.9;c.strokeStyle='#ffd58d';c.stroke();
  }
  function estallar(c,b,t){
    const energia=c.globalAlpha*(b.tipo===3 ? .49 : 1);
    const golpe=Math.exp(-8.2*t)*(.33+.67*curva(t*23));
    const residuo=curva(t*4.5)*curva((1.94-t)/1.6);
    const nube=b.r*(.58+1.28*curva(t*1.21));
    c.globalAlpha=energia*(.24*residuo+.5*golpe);
    c.drawImage(halo,-nube*.78,-nube*.74,nube*1.56,nube*1.56);
    if(t<.58){
      const s=15+golpe*43;
      c.globalAlpha=energia*golpe;
      c.drawImage(puntas[2],-s,-s,2*s,2*s);
    }
    const trazos=[new Path2D(),new Path2D(),new Path2D(),new Path2D()];
    const colas=[new Path2D(),new Path2D()];
    let activos=0;
    for(const p of b.tiras){
      const edad=t-p.mecha;
      if(edad<=0||edad>=p.vida)continue;
      const vida=edad/p.vida;
      const variar=Math.sin(p.fase+p.brillo*edad);
      const intensidad=p.energia*curva(edad*19)*curva((1-vida)*2.62);
      const fuerza=intensidad*(.78+.22*variar);
      if(fuerza<.012)continue;
      activos++;
      const [x,y]=proyectar(p,edad);
      const cola=p.largo*(1-.44*vida)*(.98+.08*variar);
      const fin=Math.max(0,edad-cola);
      const [u,v]=proyectar(p,fin);
      const [m,n]=proyectar(p,(edad+fin)/2);
      const surco=colas[fuerza>.49?1:0];
      if(fuerza>.12 && cola>.26){
        const [a,d]=proyectar(p,fin+.25*(edad-fin));
        surco.moveTo(u,v);surco.quadraticCurveTo(2*a-.5*(u+m),2*d-.5*(v+n),m,n);
      }
      if(fuerza>.14){
        const [e,f]=proyectar(p,.75*edad+.25*fin);
        const trazo=trazos[fuerza>.51?p.tono:0];
        trazo.moveTo(m,n);trazo.quadraticCurveTo(2*e-.5*(m+x),2*f-.5*(n+y),x,y);
      }
      const r=p.grosor*(2.35+2.12*fuerza+golpe);
      c.globalAlpha=energia*limitar(fuerza*1.55);
      c.drawImage(puntas[p.tono],x-r,y-r,r*2,r*2);
      if(cola>.24&&intensidad>.24){
        // Ascua despedida por la estrella, con posición estable al avanzar el reloj.
        const paso=Math.floor(edad*8);
        for(let i=0;i<3;i++){
          const momento=(paso-i+p.mecha*9)/8;
          if(momento<.025||momento>=edad)continue;
          const [sx,sy]=proyectar(p,momento);
          const dt=edad-momento;
          c.globalAlpha=energia*limitar(intensidad*(1-dt*2.65)*(.64+.34*Math.sin(momento*32+p.fase)));
          c.drawImage(puntas[0],sx-1.89+dt*p.quiebro,sy-1.89+22*dt*dt,3.78,3.78);
        }
      }
    }
    if(!activos)return;
    c.globalAlpha=energia;
    // Halo óptico de las estelas sin sombras, filtros ni lienzos intermedios.
    c.lineWidth=3.3;
    c.strokeStyle='#ffa33717';c.stroke(trazos[1]);c.stroke(trazos[2]);
    c.strokeStyle='#ffb4490e';c.stroke(colas[1]);
    c.lineWidth=.68;
    c.strokeStyle='#ffac4540';c.stroke(colas[0]);
    c.strokeStyle='#ffd0836a';c.stroke(colas[1]);
    c.lineWidth=.86;
    const alfa=[.43,.71,.78,.56];
    for(let i=0;i<4;i++){c.strokeStyle='rgba('+tonos[i]+','+alfa[i]+')';c.stroke(trazos[i])}
  }
  window.fuegosSonri=function(c,w,h,t,ala){
    if(!c||!(w>0&&h>0&&Number.isFinite(t)))return;
    if(!puntas){puntas=tonos.map(x=>textura(x,true));halo=textura('255,164,77',false)}
    if(ala<22)return;
    const escala=Math.min(h/204,ala/196);
    c.save();
    c.globalCompositeOperation='lighter';
    c.lineCap='round';c.lineJoin='round';
    for(const b of cargas){
      let edad=((t-b.inicio)%ciclo+ciclo)%ciclo;
      if(edad>ciclo-b.ascenso)edad-=ciclo;
      if(edad>2.76)continue;
      if(b.tipo===3)continue;
      c.save();
      const x=b.x<.5?b.x*ala/.36:w-(1-b.x)*ala/.36;
      c.translate(x,h*b.y);c.scale(escala,escala);
      if(edad<0)cohete(c,b,edad,w*b.salida/escala,h*(.96-b.y)/escala);
      else estallar(c,b,edad);
      c.restore();
    }
    c.restore();
  };
})();

;
(() => {
  'use strict';

  const alto = 44;
  let cache;

  function panorama(w, escala) {
    const plano = document.createElement('canvas');
    plano.width = Math.ceil(w * escala);
    plano.height = alto * escala;
    const c = plano.getContext('2d');
    // Las alturas se miden desde la base del encabezado.
    c.setTransform(plano.width / w, 0, 0, -escala, 0, plano.height);
    let semilla = 370219;
    const azar = () => (semilla = Math.imul(1664525, semilla) + 1013904223 >>> 0) / 4294967296;
    const oro = '#ffe0ac', perla = '#cbe7ff', tinta = '#070f22';
    function rect(x, y, a, b, color, brillo = 1) {
      c.globalAlpha = brillo;
      c.fillStyle = color;
      c.fillRect(x, y, a, b);
    }
    function circulo(x, y, r, color, brillo = 1) {
      c.globalAlpha = brillo;
      c.fillStyle = color;
      c.beginPath();
      c.arc(x, y, r, 0, 2 * Math.PI);
      c.fill();
    }
    function halo(x, y, r, color, brillo) {
      const luz = c.createRadialGradient(x, y, 0, x, y, r);
      luz.addColorStop(0, color);
      luz.addColorStop(.33, color + '61');
      luz.addColorStop(1, color + '00');
      rect(x-r, y-r, r*2, r*2, luz, brillo);
    }
    function grad(y, h, inferior, superior) {
      const fondo = c.createLinearGradient(0, y, 0, h);
      fondo.addColorStop(0, inferior);
      fondo.addColorStop(1, superior);
      return fondo;
    }

    rect(0, 0, w, 34, grad(0, 34, '#edb48788', '#e7ac8500'));
    for (let x = 0; x < w; x += 40 + azar() * 90) {
      c.save();
      c.scale(3, 1);
      halo(x/3, 12, 22, azar() < .45 ? '#fbb77d' : '#97caff', .32);
      c.restore();
    }

    function edificio(x, a, h, nivel, estilo = 0) {
      const tonos = [['#263556','#3a5276','#172c50'], ['#0e1b39','#223861','#0d1d3b'], ['#071328','#14284b','#081631']][nivel];
      const lado = a * (.16 + azar() * .2);
      const fachada = a - lado;
      rect(x, 0, a, h, grad(4, h, tonos[0], tonos[1]));
      rect(x+fachada, 0, lado, h, tonos[2], .87);
      rect(x, h-.4, fachada, .4, perla, .24);
      const calido = azar() < .62;
      const color = calido ? oro : perla;
      const paso = 1.7 + .35*nivel + azar() * .45;
      const modulo = estilo === 2 ? 1.35 : 1.7 + azar() * .9;
      const densidad = .15 + azar()*.45;
      for (let y = h-2.1; y > 4; y -= paso) {
        if (estilo === 1 || estilo === 3) {
          rect(x, y-.55, fachada, .44, perla, .16);
          rect(x+fachada, y-.55, lado, .44, perla, .07);
        }
        for (let u = .78; u < a - 1; u += modulo) {
          const frente = u < fachada;
          if (azar() > densidad) continue;
          const intensidad = (.32 + azar()*.68) * (frente ? 1 : .56) * [.58,.92,1][nivel];
          rect(x+u, y, estilo === 1 ? modulo-.38 : modulo*.52, .62 + azar()*.6,
            azar() < .78 ? color : (calido ? perla : oro), intensidad);
        }
      }
      if (estilo === 2) {
        for (let u = 0; u < fachada; u += 2.7) rect(x+u, 7, .38, h-7, perla, .24);
      }
      if (estilo === 3) {
        rect(x+.7, 5, .64, h-5, perla, .7);
        rect(x+fachada-.7, 5, .56, h-5, perla, .53);
      }
      if (azar() < .53 || estilo) {
        rect(x+a*.18, h, a*.52, 1.45, tonos[1]);
        rect(x+a*.55, h, a*.15, 1.45, tonos[2]);
        if (estilo) {
          rect(x, h-.86, fachada, .6, color, .9);
          rect(x+fachada, h-.86, lado, .6, color, .52);
          halo(x+fachada, h-.6, 3, color, .2);
        }
        if (azar() < .16 && h < 30) {
          rect(x+a*.3, h, .43, 3.8, tonos[2]);
          circulo(x+a*.3, h+3.8, .49, '#fc9781', .94);
        }
      }
    }

    for (let nivel = 0; nivel < 2; nivel++) {
      let x = -4;
      while (x < w) {
        const a = 3.5 + azar() * (nivel ? 11 : 7);
        const ritmo = Math.sin(x/66) ** 2 * 5 + Math.cos(x/29) ** 2 * 3;
        const h = (nivel ? 6 : 10) + ritmo + azar()**2 * (nivel ? 12 : 10);
        edificio(x, a, h, nivel);
        x += a - .36;
      }
    }

    const sector = Math.min(1, w / 800);
    const torres = [[-53,10,24,1],[-38,12,29,2],[-22,11,33,1],[-5,14,41,3],[12,10,28,2],[25,14,35,1],[49,10,26,3]];
    for (const [dx, a, h, tipo] of torres) {
      edificio(w*.7 + dx*sector, a * Math.max(.67, sector), h, 2, tipo);
    }
    if (w > 660) {
      for (const p of [.086,.41,.58,.885]) {
        edificio(p*w-10, 10, 23+azar()*6, 1, 1);
        edificio(p*w+3, 11, 26+azar()*5, 2, 2);
      }
    }
    for (let x = -2; x < w;) {
      const a = 6+azar()*16;
      edificio(x, a, 6+azar()*7, 2);
      x += a + azar()*4;
    }

    // Basílica de San Lorenzo. Arcos, cornisas y campanarios iluminados desde la plaza.
    function catedral(x) {
      c.save();
      c.translate(x, 0);
      const ladrillo = '#956149', piedra = '#e0a977', sombra = '#382e3b';
      function arco(u, y, r, h, color) {
        rect(u-r, y, r*2, h, color);
        circulo(u, y+h, r, color);
      }
      halo(0, 16, 19, '#ffb15d', .24);
      rect(-12, 3, 24, 19, grad(5,22,'#422e32', ladrillo));
      c.fillStyle = piedra;
      c.beginPath();
      c.moveTo(-10, 22); c.lineTo(0, 28); c.lineTo(10, 22); c.fill();
      rect(-9, 21, 18, .74, oro);
      circulo(0, 24, 1.35, sombra);
      circulo(0, 24, .77, oro);
      for (let j = -1; j <= 1; j++) {
        arco(j*5.5, 5, 2.04, j ? 7 : 9, piedra);
        arco(j*5.5, 5, 1.55, j ? 7 : 9, sombra);
        arco(j*5.5, 17, 1, 1.35, oro);
      }
      for (const s of [-1, 1]) {
        const u = 12*s;
        rect(u-4.5, 4, 9, 29, grad(7,33,'#52383b',ladrillo));
        rect(u+2.85, 5, 1.7, 28, sombra, .75);
        circulo(u, 34, 3.68, grad(32,38,'#7d503d','#efbe85'));
        rect(u-.88, 37, 1.76, 1.8, piedra);
        rect(u-.27, 38.5, .54, 4.7, oro);
        rect(u-1.45, 41.3, 2.9, .52, oro);
        for (const altura of [14,22,26.2,33]) {
          rect(u-4.86, altura-.65, 9.72, .72, sombra);
          rect(u-4.86, altura, 9.72, .73, piedra);
          rect(u-4.5, altura+.51, 7.64, .36, oro);
        }
        for (const d of [-3.7,2.2]) rect(u+d, 7, .65, 26, piedra, .91);
        arco(u-.7, 27.4, 1.78, 2.72, sombra);
        arco(u-.7, 27.4, 1.18, 2.7, oro);
        rect(u-.89, 27.4, .38, 3.8, ladrillo);
        circulo(u-.7,24.35,1.43,sombra);
        circulo(u-.7,24.35,1.08,oro);
        arco(u-.7,16,1.12,3.1,sombra);
        halo(u-.7, 28, 6.2, '#ffc581', .44);
        halo(u-.7, 13, 5, '#ffa755', .62);
      }
      c.restore();
    }
    catedral(.29*w);

    function palmera(x, y) {
      c.save();
      c.translate(x, y);
      c.scale(y/23, y/23);
      const curvatura = azar()*4 - 2;
      c.fillStyle = tinta;
      c.globalAlpha = 1;
      c.beginPath();
      c.moveTo(0,0); c.quadraticCurveTo(curvatura,-11,curvatura-1,-23);
      c.lineTo(curvatura+1,-23); c.quadraticCurveTo(curvatura+1,-11,.7,0); c.fill();
      for (const s of [-1,1]) {
        c.save();
        c.scale(s,1);
        for (let j = 0; j < 6; j++) {
          const a = (4+azar()*5) * Math.sin((j+1)*.46);
          const b = 5.1-j*2+azar();
          c.beginPath();
          c.moveTo(0,0);
          c.quadraticCurveTo(a*.58,b*.45+4,a,b);
          c.quadraticCurveTo(a*.68,b*.45+1,.4,-.68);
          c.fill();
        }
        c.restore();
      }
      c.restore();
    }
    for (let x = 0; x < w; x += 1 + azar()*2) {
      const y = 3.8 + (1+Math.sin(x/19))*1.2;
      circulo(x, y, 1+azar()*3.2, azar() > .5 ? '#081327' : '#0a1830');
    }
    for (let x = 20; x < w; x += 54+azar()*105) {
      if (Math.abs(x-w*.29)<48 || Math.abs(x-w*.7)<48) continue;
      palmera(x, 15+azar()*11);
      if (azar()<.5) palmera(x+10, 11+azar()*7);
    }
    palmera(w*.29-26, 22);
    palmera(w*.29+29, 17);
    rect(0, 0, w, 4, tinta);
    rect(0, 1.2, w, 2.8, grad(1,4,'#202536','#0c1529'));
    for (let x = 0; x < w; x += 4 + azar()*15) {
      const y = 4.5+azar()*1.7;
      const tono = azar() < .77 ? oro : perla;
      halo(x, y, 2 + azar()*5, tono, .32);
      circulo(x, y, .4+azar()*.52, tono, .92);
      if (azar()<.17) {
        rect(x, 3.3, .5, 6, tinta);
        halo(x, 9.3, 6, oro, .62);
        circulo(x, 9.3, .94, '#fff2cc');
      }
    }
    return { plano, w, escala };
  }

  window.horizonteSpa = function(ctx, w, h, t = 0) {
    if (!(w > 0 && h > 0)) return;
    const escala = Math.min(4, Math.max(2, Math.ceil(ctx.getTransform().a)));
    if (!cache || cache.w !== w || cache.escala !== escala) cache = panorama(w, escala);
    ctx.save();
    ctx.drawImage(cache.plano, 0, h-alto, w, alto);
    const fase = ((t % 12) + 12) % 12 / 12;
    const tramos = Math.max(1, Math.round(w / 198));
    const largo = w / tramos;
    for (let i = 0; i < tramos; i++) {
      for (let j = 0; j < 2; j++) {
        const p = (fase + i*.618 + j*.37) % 1;
        const x = (i + (j ? 1-p : p)) * largo;
        const y = h - (j ? 2.85 : 1.66);
        const color = j ? '#ff856c' : '#fff2d9';
        const cola = x + (j ? 8 : -6);
        const luz = ctx.createLinearGradient(x, y, cola, y);
        luz.addColorStop(0, color);
        luz.addColorStop(1, color+'00');
        ctx.globalAlpha = Math.min(1, p*9, (1-p)*9)*.89;
        ctx.fillStyle = luz;
        ctx.fillRect(x,y,cola-x,.76);
        ctx.fillStyle = color;
        ctx.fillRect(x-.7,y-.15,1.45,1.06);
      }
    }
    ctx.restore();
  };
})();

;
(function(){
 'use strict';
 const inicio=Date.parse('2026-12-30T00:00:00-04:00'),fin=Date.parse('2027-01-02T00:00:00-04:00');
 const dos=n=>String(n).padStart(2,'0');
 const plural=(n,u)=>n+' '+u+(n===1?'':'s');
 function montar({raiz=document.querySelector('header .hd'),ahora=Date.now,activo=()=>typeof mdTemporadaSi!=='function'||mdTemporadaSi(),alCambiar=()=>{}}={}){
   if(!raiz)return;
   if(raiz.spaFin)return raiz.spaFin;
   const cuerpo=document.body,media=matchMedia('(prefers-reduced-motion:reduce)');
   const escena=document.createElement('div'),aviso=document.createElement('div');
   escena.className='spa-paisaje';escena.setAttribute('aria-hidden','true');
   escena.innerHTML='<canvas></canvas><canvas></canvas>';
   const [fondo,luces]=escena.children;
   const ctx=fondo.getContext('2d'),fx=luces.getContext('2d');
   aviso.className='spa-cuenta';aviso.setAttribute('role','timer');aviso.setAttribute('aria-live','off');
   aviso.innerHTML='<div class="lema"></div><div class="principal-sp"></div><div class="estreno" hidden></div><div class="continuacion"></div>';
   const [lema,principal,ano,detalle]=aviso.children;
   const saludo=document.createElement('p');
   saludo.className='spa-equipo';saludo.textContent='¡Gracias por este año, equipo!';
   let enUso=false,cerrado=false,temporizador,raf,tiempo=0,ultima=-500,origen=performance.now();
   let medida=null,clave='',anio=false;
   const enMarcha=()=>!media.matches&&cuerpo.classList.contains('md-anim');
   function estado(r){
     saludo.hidden=r.fechaLocal!=='2026-12-31';
     const {dias:d,horas:h,minutos:m,segundos:s}=r;
     const bloques=[[d,'día','d'],[h,'hora','h'],[m,'minuto','min'],[s,'segundo','s']];
     const i=bloques.findIndex(a=>a[0]>0);
     const nuevo=r.fase==='nuevo';
     const [n,u]=bloques[i]||[0,'segundo'];
     const encabezado=nuevo?'¡Feliz Año Nuevo!':'Año Nuevo';
     const tit=nuevo?'':(n===1?'Falta ':'Faltan ')+plural(n,u);
     const abajo=nuevo?'Gracias por cada sonrisa, equipo':bloques.slice(i+1).some(a=>a[0])?'<i class="conj">y</i>'+bloques.slice(i+1).map(([v,,unidad])=>'<span><b>'+dos(v)+'</b><em>'+unidad+'</em></span>').join(''):'';
     const identidad=encabezado+'|'+tit+'|'+(abajo?'y':'');
     if(clave!==identidad){
       clave=identidad;
       aviso.dataset.fase=r.fase;aviso.dataset.largo=tit.length>15?'si':'no';
       lema.textContent=encabezado;principal.textContent=tit;principal.hidden=nuevo;ano.hidden=!nuevo;
       if(anio!==nuevo){anio=nuevo;tiempo=0;origen=performance.now()}
     }
     if(detalle.innerHTML!==abajo)detalle.innerHTML=abajo;
     aviso.setAttribute('aria-label',nuevo?'¡Feliz Año Nuevo 2027!':tit+(abajo?' y '+bloques.slice(i+1).map(a=>plural(a[0],a[1])).join(', '):'')+' para Año Nuevo');
   }
   function pintar(t){
     if(!medida||!enUso||!ctx||!fx)return;
     const {w,h,esc,ancho,alto}=medida;
     fx.setTransform(esc,0,0,esc,0,0);ctx.setTransform(esc,0,0,esc,0,0);
     ctx.clearRect(0,0,w,h);fx.clearRect(0,0,ancho,alto);
     const q=t*Math.PI/6;
     for(let i=0;i<w/18;i++){
       const x=(i*930.42+23)%w,y=((i*39.1+9)%h)*.78;
       ctx.globalAlpha=.16+.12*Math.sin(q*2+i*3);
       ctx.fillStyle=i%4?'#ebedff':'#ffe298';
       ctx.fillRect(x,y,i%4?.94:1.5,i%4?.94:1.5)
     }
     ctx.globalAlpha=1;
     window.fuegosSonri(fx,ancho,alto,t,medida.ala);
     window.horizonteSpa(ctx,w,h,t);
   }
   function medir(){
     if(!enUso)return;
     const r=raiz.getBoundingClientRect(),cl=aviso.getBoundingClientRect();
     const w=r.width,h=r.height;
     if(!w||!h)return;
     const centro=cl.left-r.left+cl.width/2;
     const movil=window.innerWidth<=760;
     const esc=Math.min(2,window.devicePixelRatio||1);
     const ancho=movil?w:Math.min(cl.width+Math.min(32,w*.023),w*.46);
     const alto=movil?Math.min(134,cl.height+40):h-12;
     const protegido=Math.max(...[lema,principal,ano,detalle].map(el=>el.offsetWidth))+16;
     const ala=Math.max(0,(ancho-protegido)*.5),borde=ala*.13;
     medida={w,h,esc,ancho,alto,ala};
     luces.style.cssText='width:'+ancho+'px;height:'+alto+'px;left:'+(centro-ancho/2)+'px;top:'+(movil?cl.top-r.top-3:0)+'px;mask-image:linear-gradient(90deg,transparent,#000 '+borde+'px,#000 '+(ala-borde)+'px,transparent '+ala+'px,transparent '+(ancho-ala)+'px,#000 '+(ancho-ala+borde)+'px,#000 '+(ancho-borde)+'px,transparent)';
     for(const [c,a,b] of [[fondo,w,h],[luces,ancho,alto]]){
       if(c.width!==Math.round(a*esc))c.width=Math.round(a*esc);
       if(c.height!==Math.round(b*esc))c.height=Math.round(b*esc)
     }
     pintar(tiempo);
   }
   const tam=new ResizeObserver(medir);
   function animar(ms){
     if(!enUso||document.hidden||!enMarcha())return;
     if(ms-ultima>=32&&raiz.getBoundingClientRect().bottom>0){tiempo=(ms-origen)/1000;ultima=ms;pintar(tiempo)}
     raf=requestAnimationFrame(animar)
   }
   function refrescar(){
     cancelAnimationFrame(raf);
     if(enUso){
       medir();origen=performance.now()-tiempo*1000;ultima=-500;
       if(!document.hidden&&enMarcha())raf=requestAnimationFrame(animar)
     }
   }
   function quitar(){
     cancelAnimationFrame(raf);tam.disconnect();medida=null;enUso=false;
     raiz.classList.remove('sp-fin');escena.remove();aviso.remove();saludo.remove();
   }
   function actualizar(){
     clearTimeout(temporizador);
     if(cerrado)return;
     const ms=ahora(),dentro=ms>=inicio&&ms<fin&&activo(),r=window.relojSpa(Math.floor(ms/1000)*1000);
     if(dentro){
       estado(r);
       if(!enUso){
         enUso=true;raiz.classList.add('sp-fin');raiz.append(escena,aviso);raiz.querySelector('.mast')?.append(saludo);
         for(const nodo of [raiz,aviso,principal,ano,detalle])tam.observe(nodo);
         refrescar()
       }
     }else if(enUso)quitar();
     alCambiar(r,ms);
     if(!document.hidden&&ms<fin){
       const espera=dentro?1000-(ms%1000)+5:ms<inicio?Math.min(2147480000,inicio-ms):60000;
       temporizador=setTimeout(actualizar,espera)
     }
   }
   function revisar(){actualizar();refrescar()}
   function reiniciar(){tiempo=0;clave='';revisar()}
   const observador=new MutationObserver(revisar);
   observador.observe(cuerpo,{attributes:true,attributeFilter:['class']});
   window.addEventListener('pageshow',revisar);
   window.addEventListener('focus',revisar);
   window.addEventListener('resize',medir);
   document.addEventListener('visibilitychange',revisar);
   media.addEventListener('change',refrescar);
   function desmontar(){
     cerrado=true;clearTimeout(temporizador);observador.disconnect();quitar();
     window.removeEventListener('pageshow',revisar);window.removeEventListener('focus',revisar);window.removeEventListener('resize',medir);
     document.removeEventListener('visibilitychange',revisar);
     media.removeEventListener('change',refrescar);delete raiz.spaFin
   }
   raiz.spaFin={actualizar,revisar,reiniciar,desmontar};actualizar();
   return raiz.spaFin
 }
 window.FinDeAnoSpa={montar}
})();

})();
