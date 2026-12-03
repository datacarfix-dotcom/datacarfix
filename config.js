window.SITE = {
  nome: "DATACARFIX",

  whatsapp: {
    numero: "529231311022", // solo dígitos: 52 (México) + número
    mensagem: "Hola, quiero solicitar una cuenta demo",
  },

  contato: {
    email: "datacarfix@gmail.com",
    // Opcional: clave de Web3Forms (https://web3forms.com). Si está vacío, usa FormSubmit.
    web3formsChave: "",
    assunto: "Nuevo contacto desde el sitio DATACARFIX",
  },

  // Medición de visitas y contactos. Vacío = apagado (no se carga nada).
  // ga4: ID de Google Analytics 4, empieza con "G-" (analytics.google.com → Administrar → Flujos de datos).
  // metaPixel: número del píxel de Meta (business.facebook.com → Administrador de eventos).
  // Eventos que se registran: clic a WhatsApp ("contactar_whatsapp" / Contact) y formulario enviado ("generate_lead" / Lead).
  analitica: {
    ga4: "",
    metaPixel: "",
  },

  // Portada: orden de prioridad → cuadros (frames) > video > foto/plano (SVG).
  // Para volver a la foto con el diagrama, deja video: ""
  video: "assets/video/portada.mp4",
  // "loop": el video se reproduce solo en bucle (fluido en cualquier equipo)
  // "scroll": el desplazamiento avanza el video (puede verse a saltos si el video no está optimizado)
  videoModo: "loop",

  // Sonido de la portada (generado en el navegador, sin archivos). Se activa con el botón "Activar sonido".
  // Tiempos en segundos dentro del video (dura 4 s): ajústalos para que coincidan con la chispa que se ve.
  sonido: {
    chispas: [0.2, 3.6], // desde / hasta: chisporroteo y zumbido eléctrico
    explosion: 2.0,      // momento de la pequeña explosión (pon null para quitarla)
    volumen: 0.7,        // 0 a 1
  },

  // Voz del video de "Sobre nosotros": es la voz propia del video (labios sincronizados), nivelada a −16 LUFS.
  // true = muestra el botón "Escuchar mensaje" · false = el video queda siempre en silencio.
  // Respaldos en ../respaldo: sobre-nuevo-original.mp4 (este video tal cual se descargó) ·
  // sobre-voz-raul.mp4 (video anterior con voz Raúl) · sobre-voz-tecnico.mp4 (nota de voz) · sobre-original.mp4 (sin voz)
  sobreVoz: true,
  // true = suena solo al llegar a la sección (en cuanto el navegador lo permite: tras el primer clic o toque)
  // false = solo suena con el botón "Escuchar mensaje"
  sobreVozAuto: true,
  sobreVozVolumen: 1, // 0 a 1

  frames: {
    total: 0, // 0 = sin cuadros; si algún día cortas el video con fatiar_frames.sh, pon aquí el total
    desktop: "assets/frames/desktop/f_{n}.webp",
    mobile: "assets/frames/mobile/f_{n}.webp",
  },
};
