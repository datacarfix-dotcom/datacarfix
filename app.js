(() => {
  const S = window.SITE || {};
  const reduzir = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const celular = matchMedia("(max-width: 760px)").matches;
  // Celulares y tablets (pantalla táctil o angosta): se apagan los efectos que traban el desplazamiento
  const tactil = matchMedia("(hover: none), (max-width: 860px)").matches;
  const limitar = (v) => Math.min(1, Math.max(0, v));

  /*  ── Portada: el desplazamiento avanza la escena ─────────────────────────────
      Prioridad: cuadros (S.frames.total) > video (S.video) > plano SVG dibujado.  */
  const cine = document.querySelector(".cine");
  if (cine) {
    const palco = cine.querySelector(".cine-palco");
    const canvas = cine.querySelector(".cine-canvas");
    const plano = cine.querySelector(".plano");
    const momentos = [...cine.querySelectorAll(".momento")];

    let desenharEm = () => {};
    if (S.frames && S.frames.total && canvas) {
      cine.classList.add("modo-frames");
      desenharEm = iniciarFrames(canvas);
    } else if (S.video) {
      cine.classList.add("modo-video");
      const video = iniciarVideo(palco);
      // Sobre el video solo se dibuja el diagrama (01 · CORTO EN EL ARNÉS, 02 · SIGUE EL CIRCUITO):
      // sin la foto, sin las chispas dibujadas y sin el acercamiento propio del plano (sigue el del video)
      const diagrama = plano ? iniciarPlano(plano, { soloDiagrama: true }) : () => {};
      desenharEm = (p) => { video(p); diagrama(p); };
    } else if (plano) {
      cine.classList.add("modo-plano");
      desenharEm = iniciarPlano(plano);
    }

    // Medidas de la portada: se leen solo al cargar y al cambiar el tamaño de la pantalla
    // (leerlas en cada cuadro obliga al navegador a recalcular la página y traba el desplazamiento en celular)
    let inicioCine = 0, curso = 1;
    const medir = () => {
      inicioCine = cine.getBoundingClientRect().top + scrollY;
      curso = Math.max(1, cine.offsetHeight - innerHeight);
    };
    medir();
    const progresso = () => limitar((scrollY - inicioCine) / curso);

    const estados = momentos.map(() => null);
    let andou = null;
    const atualizarMomentos = (p) => {
      momentos.forEach((m, i) => {
        const de = parseFloat(m.dataset.de || 0), ate = parseFloat(m.dataset.ate || 1);
        const on = p >= de && (p < ate || (ate >= 1 && p >= 1));
        if (on !== estados[i]) { estados[i] = on; m.classList.toggle("ativo", on); }
      });
      const a = p > 0.02;
      if (a !== andou) { andou = a; cine.classList.toggle("andou", a); }
    };

    if (reduzir) {
      desenharEm(1); // sin animación: el plano aparece completo
      atualizarMomentos(0);
    } else {
      // La animación corre solo mientras la portada está en pantalla y se está moviendo;
      // en reposo o fuera de pantalla no gasta nada (antes corría siempre, 60 veces por segundo).
      const suavizado = tactil ? 0.32 : 0.18; // en celular sigue al dedo más de cerca
      let atual = progresso(), rodando = false, enPantalla = true;
      const quadro = () => {
        const alvo = progresso();
        atual += (alvo - atual) * suavizado; // suaviza: sensación de película, no de diapositiva
        if (Math.abs(alvo - atual) < 0.0005 || !enPantalla) atual = alvo;
        desenharEm(atual);
        atualizarMomentos(atual);
        if (atual !== alvo) requestAnimationFrame(quadro);
        else rodando = false;
      };
      const acordar = () => { if (!rodando) { rodando = true; requestAnimationFrame(quadro); } };
      addEventListener("scroll", () => { if (enPantalla) acordar(); }, { passive: true });
      addEventListener("resize", () => { medir(); acordar(); });
      addEventListener("load", () => { medir(); acordar(); });
      new IntersectionObserver(([e]) => { enPantalla = e.isIntersecting; acordar(); }).observe(cine);
      acordar();
    }
  }

  // Escena SVG: cada grupo con data-de/data-ate se anima en su franja del progreso.
  //  sin data-modo → se dibujan sus trazos · data-modo="fade" → aparece · data-modo="sumir" → desaparece
  //  .camara (data-zoom, data-ate, data-cx, data-cy) → acercamiento hacia un punto
  //  opc.soloDiagrama → encima del video: sin encuadre de celular ni acercamiento (el SVG sigue al video)
  function iniciarPlano(svg, opc = {}) {
    // En celular, encuadre propio (data-viewbox-celular) para que quepan el motor y el técnico
    if (!opc.soloDiagrama && celular && svg.dataset.viewboxCelular) svg.setAttribute("viewBox", svg.dataset.viewboxCelular);
    const itens = [];
    svg.querySelectorAll(opc.soloDiagrama ? "g.diagrama[data-de]" : "g[data-de]").forEach((g) => {
      const de = parseFloat(g.dataset.de), ate = parseFloat(g.dataset.ate);
      const modo = g.dataset.modo || "trazo";
      if (modo !== "trazo") {
        g.style.opacity = modo === "sumir" ? 1 : 0;
        itens.push({ el: g, ini: de, fim: ate, len: 0, modo, ultimo: -1 });
        return;
      }
      const els = [...g.querySelectorAll("path, line, circle, rect, polyline, ellipse, text")];
      const n = els.length;
      els.forEach((el, i) => {
        const ini = de + (ate - de) * 0.6 * (n > 1 ? i / (n - 1) : 0);
        const fim = ini + (ate - de) * 0.4;
        let len = 0;
        if (el.tagName !== "text" && !el.classList.contains("no") && !el.classList.contains("aparece") && el.getTotalLength) {
          try { len = el.getTotalLength(); } catch (e) { len = 0; }
        }
        if (len) { el.style.strokeDasharray = len; el.style.strokeDashoffset = len; }
        else el.style.opacity = 0;
        itens.push({ el, ini, fim, len, modo, ultimo: -1 });
      });
    });
    const rodas = [...svg.querySelectorAll(".roda-giro")];
    const cam = opc.soloDiagrama ? null : svg.querySelector(".camara");
    let zoomAnterior = -1;
    return (p) => {
      for (const it of itens) {
        const t = limitar((p - it.ini) / (it.fim - it.ini));
        if (t === it.ultimo) continue;
        it.ultimo = t;
        if (it.len) it.el.style.strokeDashoffset = it.len * (1 - t);
        else it.el.style.opacity = it.modo === "sumir" ? 1 - t : t;
      }
      for (const r of rodas) r.setAttribute("transform", `rotate(${(p * 540).toFixed(1)} ${r.dataset.cx} ${r.dataset.cy})`);
      if (cam) {
        const z = 1 + parseFloat(cam.dataset.zoom || 0) * limitar(p / parseFloat(cam.dataset.ate || 1));
        if (Math.abs(z - zoomAnterior) > 0.0005) {
          zoomAnterior = z;
          const cx = cam.dataset.cx || 0, cy = cam.dataset.cy || 0;
          cam.setAttribute("transform", `translate(${cx} ${cy}) scale(${z.toFixed(4)}) translate(${-cx} ${-cy})`);
        }
      }
    };
  }

  // Video propio. S.videoModo: "loop" (se reproduce solo, con acercamiento lento al bajar)
  // o "scroll" (el desplazamiento mueve el tiempo del video)
  function iniciarVideo(palco) {
    const v = document.createElement("video");
    v.className = "cine-video";
    v.muted = true; v.defaultMuted = true; v.setAttribute("muted", "");
    v.playsInline = true; v.setAttribute("playsinline", "");
    v.preload = "auto";
    v.setAttribute("aria-hidden", "true");
    v.src = S.video;
    palco.prepend(v);

    if (S.videoModo !== "scroll") {
      if (!reduzir) {
        v.loop = true; v.autoplay = true;
        v.play().catch(() => {}); // si el navegador bloquea la reproducción, queda el primer cuadro
      }
      let zAnterior = -1;
      const capa = palco.querySelector(".plano"); // el diagrama encima del video se acerca junto con él
      return (p) => {
        const z = 1 + 0.12 * p; // acercamiento lento, sensación de cámara
        if (Math.abs(z - zAnterior) > 0.0005) {
          zAnterior = z;
          v.style.transform = `scale(${z.toFixed(4)})`;
          if (capa) capa.style.transform = v.style.transform;
        }
      };
    }

    let ultimo = -1;
    return (p) => {
      if (!v.duration || v.seeking) return;
      const t = p * Math.max(0, v.duration - 0.05);
      if (Math.abs(t - ultimo) > 1 / 30) { v.currentTime = t; ultimo = t; }
    };
  }

  // Cuadros (secuencia de imágenes generada por fatiar_frames.sh)
  function iniciarFrames(canvas) {
    const ctx = canvas.getContext("2d");
    const total = S.frames.total;
    const padrao = celular ? S.frames.mobile : S.frames.desktop;
    const src = (i) => padrao.replace("{n}", String(i + 1).padStart(4, "0"));
    const quadros = new Array(total);
    let desenhado = -1, pedido = 0;

    const pronto = (i) => quadros[i] && quadros[i].complete && quadros[i].naturalWidth;
    const maisProximo = (i) => {
      for (let d = 0; d < total; d++) {
        if (pronto(i - d)) return i - d;
        if (pronto(i + d)) return i + d;
      }
      return -1;
    };
    function desenhar(i, forcar) {
      const j = maisProximo(i);
      if (j < 0 || (j === desenhado && !forcar)) return;
      const img = quadros[j];
      const cw = canvas.width, ch = canvas.height;
      const escala = Math.max(cw / img.naturalWidth, ch / img.naturalHeight); // "cover"
      const w = img.naturalWidth * escala, h = img.naturalHeight * escala;
      ctx.drawImage(img, (cw - w) / 2, (ch - h) / 2, w, h);
      desenhado = j;
    }
    const carregar = (i) => {
      if (quadros[i]) return quadros[i];
      const img = new Image();
      img.decoding = "async";
      img.src = src(i);
      img.onload = () => { if (pedido === i || desenhado === -1) desenhar(i, true); };
      return (quadros[i] = img);
    };
    // Carga en pasadas (1 de cada 8, luego 1 de cada 4…) para cubrir toda la película temprano
    carregar(0);
    if (!reduzir) {
      const fila = [];
      for (const passo of [8, 4, 2, 1]) for (let i = 0; i < total; i += passo) if (!fila.includes(i)) fila.push(i);
      let k = 0;
      const lote = () => { for (let n = 0; n < 6 && k < fila.length; n++) carregar(fila[k++]); if (k < fila.length) setTimeout(lote, 40); };
      lote();
    }
    const ajustar = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(canvas.clientWidth * dpr);
      canvas.height = Math.round(canvas.clientHeight * dpr);
      desenhado = -1;
      desenhar(pedido, true);
    };
    addEventListener("resize", ajustar);
    ajustar();
    return (p) => { pedido = Math.round(p * (total - 1)); desenhar(pedido); };
  }

  /*  ── Sonido de la portada: chisporroteo + pequeña explosión, sincronizados con el video ──
      Se genera con Web Audio (sin archivos). Los navegadores solo permiten sonido tras un clic,
      por eso hay un botón "Activar sonido".  */
  const ICONO_ON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9H4z" fill="currentColor"/><path d="M16 8.5a4.5 4.5 0 0 1 0 7M18.5 6a8 8 0 0 1 0 12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';
  const ICONO_OFF = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9H4z" fill="currentColor"/><path d="M17 9l5 6M22 9l-5 6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';
  let sonidoPermitido = false; // true cuando el visitante activó el sonido de la portada
  const vid = document.querySelector(".cine-video");
  const btnSonido = document.querySelector(".sonido-btn--portada");
  if (vid && btnSonido && S.sonido && (window.AudioContext || window.webkitAudioContext)) {
    const cfg = S.sonido;
    const pintarBoton = (on) => {
      btnSonido.setAttribute("aria-pressed", String(on));
      btnSonido.innerHTML = (on ? ICONO_ON : ICONO_OFF) + `<span>${on ? "Silenciar" : "Activar sonido"}</span>`;
    };
    pintarBoton(false);
    btnSonido.hidden = false;
    btnSonido.classList.add("llamar");

    let audio = null, activo = false, visivel = true, anterior = 0;
    const disparados = new Set();
    new IntersectionObserver(([e]) => { visivel = e.isIntersecting; }).observe(cine);

    function crearAudio() {
      const ctx = new (window.AudioContext || window.webkitAudioContext)();
      const master = ctx.createGain();
      master.gain.value = Math.min(1, Math.max(0, cfg.volumen ?? 0.7));
      const comp = ctx.createDynamicsCompressor();
      master.connect(comp); comp.connect(ctx.destination);
      const ruido = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
      const dat = ruido.getChannelData(0);
      for (let i = 0; i < dat.length; i++) dat[i] = Math.random() * 2 - 1;

      const envolvente = (g, t, pico, ataque, fin) => {
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(pico, t + ataque);
        g.gain.exponentialRampToValueAtTime(0.0001, fin);
      };
      // Un chasquido eléctrico corto
      const chispazo = (t) => {
        const s = ctx.createBufferSource(); s.buffer = ruido;
        const f = ctx.createBiquadFilter(); f.type = "bandpass";
        f.frequency.value = 1800 + Math.random() * 4500; f.Q.value = 0.8 + Math.random() * 2;
        const g = ctx.createGain(); const dur = 0.012 + Math.random() * 0.05;
        envolvente(g, t, 0.25 + Math.random() * 0.75, 0.002, t + dur);
        s.connect(f); f.connect(g); g.connect(master);
        s.start(t, Math.random() * 1.5, dur + 0.01);
      };
      // Ráfagas irregulares de chasquidos
      const chisporroteo = (t0, t1) => {
        for (let t = t0; t < t1; t += 0.02 + Math.random() * Math.random() * 0.18) {
          chispazo(t);
          if (Math.random() < 0.25) chispazo(t + 0.008);
        }
      };
      // Zumbido del arco eléctrico, con parpadeo
      const zumbido = (t0, t1) => {
        const o = ctx.createOscillator(); o.type = "sawtooth"; o.frequency.value = 120;
        const f = ctx.createBiquadFilter(); f.type = "lowpass"; f.frequency.value = 900;
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, t0);
        g.gain.exponentialRampToValueAtTime(0.06, t0 + 0.05);
        for (let t = t0 + 0.1; t < t1 - 0.15; t += 0.07 + Math.random() * 0.12) g.gain.setValueAtTime(0.02 + Math.random() * 0.06, t);
        g.gain.exponentialRampToValueAtTime(0.0001, t1);
        o.connect(f); f.connect(g); g.connect(master);
        o.start(t0); o.stop(t1 + 0.05);
      };
      // Pequeña explosión: golpe grave + ráfaga que se apaga + chispas que caen
      const explosion = (t) => {
        const o = ctx.createOscillator(); o.type = "sine";
        o.frequency.setValueAtTime(110, t); o.frequency.exponentialRampToValueAtTime(35, t + 0.45);
        const go = ctx.createGain(); envolvente(go, t, 1, 0.01, t + 0.6);
        o.connect(go); go.connect(master); o.start(t); o.stop(t + 0.65);

        const s = ctx.createBufferSource(); s.buffer = ruido;
        const f = ctx.createBiquadFilter(); f.type = "lowpass";
        f.frequency.setValueAtTime(3000, t); f.frequency.exponentialRampToValueAtTime(120, t + 1);
        const g = ctx.createGain(); envolvente(g, t, 0.9, 0.005, t + 1.1);
        s.connect(f); f.connect(g); g.connect(master); s.start(t, 0, 1.2);

        chispazo(t); chispazo(t + 0.004);
        chisporroteo(t + 0.15, t + 0.9);
      };
      return { ctx, chisporroteo, zumbido, explosion };
    }

    const eventos = [];
    if (Array.isArray(cfg.chispas)) eventos.push({ t: cfg.chispas[0], tocar: (cuando) => {
      const dur = Math.max(0.1, cfg.chispas[1] - cfg.chispas[0]);
      audio.chisporroteo(cuando, cuando + dur); audio.zumbido(cuando, cuando + dur);
    } });
    if (typeof cfg.explosion === "number") eventos.push({ t: cfg.explosion, tocar: (cuando) => audio.explosion(cuando) });

    // Vigila el tiempo del video y dispara cada sonido una vez por vuelta del bucle
    const vigilar = () => {
      if (!activo) return;
      const ct = vid.currentTime;
      if (ct < anterior - 0.05) disparados.clear(); // el video volvió a empezar
      if (visivel && !vid.paused) {
        eventos.forEach((e, i) => {
          if (!disparados.has(i) && ct >= e.t && ct - e.t < 0.3) { disparados.add(i); e.tocar(audio.ctx.currentTime); }
        });
      }
      anterior = ct;
      requestAnimationFrame(vigilar);
    };

    btnSonido.addEventListener("click", () => {
      btnSonido.classList.remove("llamar");
      activo = !activo;
      sonidoPermitido = activo;
      if (activo) {
        if (!audio) audio = crearAudio();
        audio.ctx.resume();
        if (vid.paused) vid.play().catch(() => {});
        disparados.clear(); anterior = vid.currentTime;
        requestAnimationFrame(vigilar);
      } else if (audio) {
        audio.ctx.suspend(); // corta al instante lo que estaba sonando
      }
      pintarBoton(activo);
    });
  }

  /*  ── Videos de sección: se reproducen solo cuando están en pantalla ─────────  */
  document.querySelectorAll("video.arte--video").forEach((v) => {
    v.muted = true;
    if (reduzir) return; // con "reducir movimiento" se queda en el primer cuadro
    new IntersectionObserver(([e]) => {
      if (e.isIntersecting) { const p = v.play(); if (p) p.catch(() => {}); }
      else v.pause();
    }, { threshold: 0.15 }).observe(v);
  });

  /*  ── Video de "Sobre nosotros" con la voz del técnico ─────────────────────
      La voz va DENTRO de assets/video/sobre.mp4 (voz propia del video, con labios sincronizados,
      nivelada a −16 LUFS con fundidos). Imagen y sonido salen del mismo archivo: no pueden desfasarse.
      · Sin interacción el video corre en bucle y en silencio.
      · Botón "Escuchar mensaje": vuelve al inicio y lo reproduce con sonido una vez; al terminar,
        vuelve al bucle silencioso. Si el visitante ya activó el sonido en la portada, suena solo
        la primera vez que llega a la sección.
      · El salto del bucle se disimula con un fundido al primer cuadro.
      Versiones anteriores: carpeta respaldo/  */
  const vidSobre = document.querySelector("#sobre video.arte--video");
  const btnVoz = document.querySelector(".sonido-btn--sobre");
  const FUNDIDO = 0.45; // segundos del fundido que tapa el salto del bucle

  // Copia del video congelada en el primer cuadro, encima del original: se funde al final de cada vuelta
  if (vidSobre && !reduzir) {
    const copia = vidSobre.cloneNode(false);
    copia.classList.remove("arte--video");
    copia.removeAttribute("loop");
    copia.muted = true; copia.preload = "auto"; copia.style.opacity = "0";
    vidSobre.after(copia);
    let base = 1, fundiendo = false;
    const ubicar = () => {
      const cs = getComputedStyle(vidSobre);
      base = parseFloat(cs.opacity) || 1;
      Object.assign(copia.style, {
        position: "absolute", margin: "0", right: "auto", bottom: "auto", zIndex: cs.zIndex,
        top: vidSobre.offsetTop + "px", left: vidSobre.offsetLeft + "px",
        width: vidSobre.offsetWidth + "px", height: vidSobre.offsetHeight + "px",
      });
    };
    ubicar(); addEventListener("resize", ubicar);
    copia.addEventListener("loadeddata", () => { copia.currentTime = 0; }, { once: true });
    const fundir = () => {
      const d = vidSobre.duration, t = vidSobre.currentTime;
      const k = d > FUNDIDO && !vidSobre.paused && t > d - FUNDIDO ? (t - (d - FUNDIDO)) / FUNDIDO : 0;
      copia.style.opacity = (k * base).toFixed(3);
      if (vidSobre.paused) { fundiendo = false; return; }
      requestAnimationFrame(fundir);
    };
    vidSobre.addEventListener("playing", () => { if (!fundiendo) { fundiendo = true; ubicar(); requestAnimationFrame(fundir); } });
    vidSobre.addEventListener("pause", () => { copia.style.opacity = "0"; });
  }

  if (vidSobre && btnVoz && S.sobreVoz) {
    const volumen = Math.min(1, Math.max(0, S.sobreVozVolumen ?? 1));
    let sonando = false, idVoz = 0;

    const pintarVoz = (on) => {
      btnVoz.setAttribute("aria-pressed", String(on));
      btnVoz.innerHTML = (on ? ICONO_ON : ICONO_OFF) + `<span>${on ? "Detener" : "Escuchar mensaje"}</span>`;
    };

    // Vuelve al bucle silencioso; con fundido de volumen si se corta a la mitad
    const detener = (conFundido = true) => {
      const id = ++idVoz;
      sonando = false; pintarVoz(false);
      const v0 = vidSobre.volume, tA = performance.now();
      const bajar = () => {
        if (id !== idVoz) return; // volvió a sonar durante el fundido
        const k = conFundido ? (performance.now() - tA) / 250 : 1;
        if (k >= 1) { vidSobre.muted = true; vidSobre.volume = volumen; return; }
        vidSobre.volume = v0 * (1 - k);
        requestAnimationFrame(bajar);
      };
      bajar();
    };

    // El mensaje terminó cuando el bucle vuelve al principio (el audio arranca con 0,15 s de silencio,
    // así que silenciar en ese instante no deja oír nada del reinicio)
    const vigilarFin = (id, anterior) => {
      if (id !== idVoz) return;
      const t = vidSobre.currentTime;
      if (t < anterior - 1) return detener(false);
      requestAnimationFrame(() => vigilarFin(id, t));
    };

    // Devuelve true si logró sonar; false si el navegador lo bloqueó (aún no hubo clic/toque)
    const hablar = () => {
      const id = ++idVoz;
      sonando = true; pintarVoz(true);
      vidSobre.currentTime = 0;
      vidSobre.volume = volumen;
      vidSobre.muted = false;
      return vidSobre.play().then(() => {
        if (id === idVoz) requestAnimationFrame(() => vigilarFin(id, 0));
        return true;
      }).catch(() => {
        // El navegador no dejó sonar: sigue en silencio hasta la primera interacción
        if (id === idVoz) { vidSobre.muted = true; vidSobre.play().catch(() => {}); detener(false); }
        return false;
      });
    };

    /*  Sonido automático al llegar a la sección.
        Los navegadores solo permiten audio después de que el visitante haga clic, toque o pulse una tecla
        (desplazarse con la rueda no cuenta). Por eso:
        · Si ya interactuó con la página, suena en cuanto llega a "Sobre nosotros".
        · Si no, el video sigue en silencio y suena con su primer clic/toque/tecla mientras esté en la sección.
        · Suena cada vez que llega, salvo que el visitante haya pulsado "Detener" (se respeta hasta que vuelva a pulsar "Escuchar").
        S.sobreVozAuto = false lo desactiva y deja solo el botón.  */
    const auto = S.sobreVozAuto !== false;
    let enSeccion = false, silenciadoPorVisitante = false, pendiente = false;

    const intentarAuto = () => {
      if (!auto || !enSeccion || sonando || silenciadoPorVisitante) return;
      hablar().then((ok) => { pendiente = !ok; });
    };
    // Primer gesto del visitante: si estaba pendiente, suena ya (dentro del gesto el navegador lo permite)
    const alInteractuar = (ev) => {
      if (btnVoz.contains(ev.target)) return; // el botón ya hace lo suyo
      if (pendiente && enSeccion) { pendiente = false; intentarAuto(); }
    };
    ["pointerdown", "keydown", "touchend", "click"].forEach((t) => document.addEventListener(t, alInteractuar, { capture: true, passive: true }));

    pintarVoz(false);
    btnVoz.hidden = false;
    btnVoz.addEventListener("click", () => {
      btnVoz.classList.remove("llamar");
      pendiente = false;
      if (sonando) { silenciadoPorVisitante = true; detener(); }
      else { silenciadoPorVisitante = false; hablar(); }
    });
    new IntersectionObserver(([e]) => {
      enSeccion = e.isIntersecting;
      if (enSeccion) {
        btnVoz.classList.add("llamar");
        intentarAuto();
      } else {
        pendiente = false;
        if (sonando) detener(); // al salir de la sección, se calla
      }
    }, { rootMargin: "-30% 0px -30% 0px" }).observe(document.getElementById("sobre"));
  }

  /*  ── Testimonios (videos verticales con su audio) ─────────────────────────
      · No descargan nada hasta que el visitante pulsa reproducir; entonces suenan y muestran controles.
      · Solo suena uno a la vez: al reproducir uno, los demás se pausan.
      · Si la voz de "Sobre nosotros" sigue sonando, la detiene.
      · Se pausan al salir de pantalla; al terminar vuelven a su portada con el botón de reproducir.  */
  const testis = [...document.querySelectorAll(".testimonio-video")];
  testis.forEach((testi) => {
    const marco = testi.closest(".testimonio-marco");
    const btnTesti = marco.querySelector(".testimonio-play");
    btnTesti.addEventListener("click", () => {
      testi.controls = true;
      testi.muted = false;
      testi.play().catch(() => { testi.controls = false; });
    });
    testi.addEventListener("play", () => {
      marco.classList.add("reproduciendo");
      testis.forEach((otro) => { if (otro !== testi && !otro.paused) otro.pause(); });
      if (btnVoz && btnVoz.getAttribute("aria-pressed") === "true") btnVoz.click(); // calla la voz de "Sobre nosotros"
    });
    testi.addEventListener("ended", () => {
      marco.classList.remove("reproduciendo");
      testi.controls = false;
      testi.load(); // vuelve a mostrar la portada
    });
    new IntersectionObserver(([e]) => {
      if (!e.isIntersecting && !testi.paused) testi.pause();
    }, { threshold: 0.3 }).observe(testi);
  });

  /*  ── Parallax leve en las artes ────────────────────────────────────────────  */
  const artes = reduzir ? [] : [...document.querySelectorAll(".arte:not(.arte--foto)")]; // la foto no se mueve: así no se corta la cara
  // En celular no hay parallax: mover imágenes con máscara y mezcla de color en cada cuadro es lo que más traba allí.
  if (artes.length && !tactil) {
    let pendienteMover = false;
    const mover = () => {
      pendienteMover = false;
      for (const a of artes) {
        const r = a.parentElement.getBoundingClientRect();
        if (r.bottom < 0 || r.top > innerHeight) continue;
        const c = (r.top + r.height / 2 - innerHeight / 2) / innerHeight;
        a.style.transform = `translate3d(0, ${(c * -60).toFixed(1)}px, 0) scale(1.08)`;
      }
    };
    // un solo cálculo por cuadro, aunque lleguen varios eventos de desplazamiento
    addEventListener("scroll", () => { if (!pendienteMover) { pendienteMover = true; requestAnimationFrame(mover); } }, { passive: true });
    mover();
  }

  /*  ── Encabezado, revelar y año ────────────────────────────────────────────  */
  const topo = document.querySelector(".topo");
  const whats = document.querySelector(".whats");
  let formNaTela = false; // el botón flotante se retrae para no cubrir "Enviar"
  const aoRolar = () => {
    topo && topo.classList.toggle("rolou", scrollY > 40);
    whats && whats.classList.toggle("visivel", scrollY > innerHeight * 0.6 && !formNaTela);
  };
  const formEl = document.querySelector(".form");
  if (formEl) new IntersectionObserver(([e]) => { formNaTela = e.isIntersecting; aoRolar(); }).observe(formEl);
  addEventListener("scroll", aoRolar, { passive: true });
  aoRolar();

  const io = new IntersectionObserver((es) => es.forEach((e) => {
    if (e.isIntersecting) { e.target.classList.add("visto"); io.unobserve(e.target); }
  }), { threshold: 0.18 });
  document.querySelectorAll(".revelar").forEach((el) => io.observe(el));
  document.querySelectorAll("[data-ano]").forEach((el) => (el.textContent = new Date().getFullYear()));

  /*  ── Visor: ampliar las hojas de ejemplo del Menú ─────────────────────────  */
  const visor = document.querySelector(".visor");
  if (visor && visor.showModal) {
    const visorImg = visor.querySelector("img");
    document.querySelectorAll(".muestra[data-zoom]").forEach((b) => b.addEventListener("click", () => {
      visorImg.src = b.dataset.zoom;
      visorImg.alt = (b.querySelector("img") || {}).alt || "";
      visor.showModal();
    }));
    visor.querySelector(".visor-cerrar").addEventListener("click", () => visor.close());
    visor.addEventListener("click", (e) => { if (e.target === visor) visor.close(); }); // clic fuera de la imagen
  }

  /*  ── WhatsApp (botón flotante y botones .js-whats) ─────────────────────────  */
  if (S.whatsapp) {
    const num = String(S.whatsapp.numero || "").replace(/\D/g, "");
    const link = `https://wa.me/${num}?text=${encodeURIComponent(S.whatsapp.mensagem || "")}`;
    document.querySelectorAll(".whats, .js-whats").forEach((a) => (a.href = link));
  }

  /*  ── Formulario → WhatsApp (con la consulta escrita) + copia al correo ──────  */
  const form = document.querySelector(".form");
  if (form && S.contato) {
    const status = form.querySelector(".form-status");
    const botao = form.querySelector("button[type=submit]");
    const avisar = (txt, tipo) => { status.textContent = txt; status.className = `form-status campo--inteiro ${tipo || ""}`; };

    form.addEventListener("submit", async (ev) => {
      ev.preventDefault();
      if (form.elements._honey.value) return; // robot
      let valido = true;
      form.querySelectorAll("[required]").forEach((c) => {
        const ok = c.type === "email" ? /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(c.value) : c.value.trim().length > 1;
        c.closest(".campo").classList.toggle("erro", !ok);
        if (!ok) valido = false;
      });
      // VIN opcional: si lo escriben, 17 caracteres sin I, O ni Q
      const vin = form.elements.vin;
      let vinOk = true;
      if (vin) {
        const v = vin.value.trim().toUpperCase();
        vinOk = !v || /^[A-HJ-NPR-Z0-9]{17}$/.test(v);
        vin.closest(".campo").classList.toggle("erro", !vinOk);
      }
      if (!valido) return avisar("Revisa los campos marcados.", "falha");
      if (!vinOk) return avisar("Revisa el VIN: debe tener 17 caracteres (letras y números, sin I, O ni Q).", "falha");

      if (window.medirContacto) window.medirContacto("formulario");
      const dados = Object.fromEntries(new FormData(form));
      delete dados._honey;
      if (dados.vin) dados.vin = dados.vin.trim().toUpperCase();

      // Abre WhatsApp con la consulta ya escrita (debe ocurrir antes de cualquier await para que el navegador no lo bloquee)
      const numWa = String((S.whatsapp && S.whatsapp.numero) || "").replace(/\D/g, "");
      if (numWa) {
        const lineas = [
          "Hola, quiero consultar información técnica.",
          "",
          `*Nombre:* ${dados.nombre || ""}`,
          `*Correo:* ${dados.correo || ""}`,
          `*WhatsApp:* ${dados.whatsapp || ""}`,
          dados.vehiculo ? `*Vehículo:* ${dados.vehiculo}` : "",
          dados.vin ? `*VIN:* ${dados.vin}` : "",
          dados.mensaje ? `*Necesito:* ${dados.mensaje}` : "",
        ].filter((l, i) => l || i === 1);
        const linkWa = `https://wa.me/${numWa}?text=${encodeURIComponent(lineas.join("\n"))}`;
        const ventana = window.open(linkWa, "_blank"); // sin "noopener": con él window.open siempre devuelve null
        if (ventana) ventana.opener = null;
        else location.href = linkWa; // si el navegador bloqueó la ventana nueva
      }

      const assunto = S.contato.assunto || `Nuevo contacto desde el sitio ${S.nome || ""}`;
      let url, corpo;
      if (S.contato.web3formsChave) {
        url = "https://api.web3forms.com/submit";
        corpo = { access_key: S.contato.web3formsChave, subject: assunto, from_name: S.nome, ...dados };
      } else {
        url = `https://formsubmit.co/ajax/${encodeURIComponent(S.contato.email)}`;
        corpo = { _subject: assunto, _template: "table", _captcha: "false", ...dados };
      }

      botao.disabled = true;
      avisar("Enviando…");
      try {
        const r = await fetch(url, {
          method: "POST",
          headers: { "Content-Type": "application/json", Accept: "application/json" },
          body: JSON.stringify(corpo),
        });
        const j = await r.json().catch(() => ({}));
        if (!r.ok || j.success === false || j.success === "false") throw new Error(j.message || r.status);
        form.reset();
        avisar(numWa ? "Listo. Abrimos WhatsApp con tu consulta: solo presiona enviar en el chat." : "Recibimos tu mensaje. Te respondemos pronto.", "ok");
      } catch (e) {
        console.warn("Falló el envío del formulario:", e);
        if (numWa) { form.reset(); avisar("Abrimos WhatsApp con tu consulta: solo presiona enviar en el chat.", "ok"); }
        else avisar("No se pudo enviar ahora. Escríbenos por WhatsApp.", "falha");
      } finally {
        botao.disabled = false;
      }
    });
  }
})();

/*  ── Medición (Google Analytics 4 y píxel de Meta) ─────────────────────────────
    Se activa solo si config.js trae los IDs en SITE.analitica. Registra:
    · clic en cualquier enlace a WhatsApp → GA4 "contactar_whatsapp" · Meta "Contact"
    · formulario válido enviado           → GA4 "generate_lead"      · Meta "Lead"      */
(() => {
  const A = (window.SITE && window.SITE.analitica) || {};
  const ga4 = String(A.ga4 || "").trim();
  const pixel = String(A.metaPixel || "").replace(/\D/g, "");

  if (ga4) {
    const s = document.createElement("script");
    s.async = true;
    s.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(ga4)}`;
    document.head.appendChild(s);
    window.dataLayer = window.dataLayer || [];
    window.gtag = function () { window.dataLayer.push(arguments); };
    window.gtag("js", new Date());
    window.gtag("config", ga4);
  }

  if (pixel) {
    /* Código base oficial del píxel de Meta */
    !function (f, b, e, v, n, t, s) {
      if (f.fbq) return; n = f.fbq = function () { n.callMethod ? n.callMethod.apply(n, arguments) : n.queue.push(arguments); };
      if (!f._fbq) f._fbq = n; n.push = n; n.loaded = !0; n.version = "2.0"; n.queue = [];
      t = b.createElement(e); t.async = !0; t.src = v; s = b.getElementsByTagName(e)[0]; s.parentNode.insertBefore(t, s);
    }(window, document, "script", "https://connect.facebook.net/en_US/fbevents.js");
    window.fbq("init", pixel);
    window.fbq("track", "PageView");
  }

  window.medirContacto = (origen) => {
    if (origen === "formulario") {
      if (window.gtag && ga4) window.gtag("event", "generate_lead", { metodo: "formulario" });
      if (window.fbq && pixel) window.fbq("track", "Lead");
    } else {
      if (window.gtag && ga4) window.gtag("event", "contactar_whatsapp", { origen });
      if (window.fbq && pixel) window.fbq("track", "Contact");
    }
  };

  document.addEventListener("click", (e) => {
    const a = e.target.closest && e.target.closest('a[href*="wa.me"]');
    if (!a) return;
    const zona = a.closest("section, footer, aside");
    window.medirContacto(a.classList.contains("whats") ? "boton-flotante" : (zona && zona.id) || "pie");
  });
})();
