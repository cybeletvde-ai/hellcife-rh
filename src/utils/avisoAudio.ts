let sharedAudioCtx: AudioContext | null = null;
let ultimoAlertaDisparo: { id: string; at: number } | null = null;

function getAudioContextClass(): typeof AudioContext | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as {
    AudioContext?: typeof AudioContext;
    webkitAudioContext?: typeof AudioContext;
  };
  return w.AudioContext || w.webkitAudioContext || null;
}

function getOrCreateAudioContext(): AudioContext | null {
  if (sharedAudioCtx && sharedAudioCtx.state !== 'closed') {
    return sharedAudioCtx;
  }
  const AudioCtx = getAudioContextClass();
  if (!AudioCtx) return null;
  try {
    sharedAudioCtx = new AudioCtx();
    return sharedAudioCtx;
  } catch {
    return null;
  }
}

/**
 * Inicializa ou retoma o AudioContext no primeiro toque/clique do utilizador,
 * contornando bloqueios de autoplay em Android e iOS.
 */
export async function desbloquearAudio(): Promise<boolean> {
  const ctx = getOrCreateAudioContext();
  if (!ctx) return false;
  try {
    if (ctx.state === 'suspended') {
      await ctx.resume();
    }
    // Pulso silencioso de 1 amostra garante desbloqueio imediato no Safari iOS
    if (ctx.state === 'running') {
      const buffer = ctx.createBuffer(1, 1, 22050);
      const src = ctx.createBufferSource();
      src.buffer = buffer;
      src.connect(ctx.destination);
      src.start(0);
      return true;
    }
  } catch {
    // Navegador ainda aguarda gesto do utilizador
  }
  return ctx.state === 'running';
}

/**
 * Regista listener global discreto no primeiro toque/clique/tecla para desbloquear o áudio.
 */
export function registrarDesbloqueioAudioGlobal(): () => void {
  if (typeof window === 'undefined') return () => {};

  const eventos: (keyof WindowEventMap)[] = [
    'pointerdown',
    'touchstart',
    'click',
    'keydown',
  ];

  const limpar = () => {
    eventos.forEach((ev) => window.removeEventListener(ev, onFirstGesture, true));
  };

  const onFirstGesture = () => {
    void desbloquearAudio().then((ok) => {
      if (ok) limpar();
    });
  };

  eventos.forEach((ev) =>
    window.addEventListener(ev, onFirstGesture, { capture: true, passive: true })
  );

  return limpar;
}

function agendarTomSino(
  ctx: AudioContext,
  frequenciaHz: number,
  inicioSeg: number,
  duracaoSeg: number,
  volumePico: number
): void {
  const oscPrincipal = ctx.createOscillator();
  const oscHarmonico = ctx.createOscillator();
  const ganhoPrincipal = ctx.createGain();
  const ganhoHarmonico = ctx.createGain();

  oscPrincipal.type = 'sine';
  oscPrincipal.frequency.setValueAtTime(frequenciaHz, inicioSeg);

  // Harmónico suave uma oitava acima para brilho nítido de sino
  oscHarmonico.type = 'triangle';
  oscHarmonico.frequency.setValueAtTime(frequenciaHz * 2, inicioSeg);

  ganhoPrincipal.gain.setValueAtTime(0.0001, inicioSeg);
  ganhoPrincipal.gain.linearRampToValueAtTime(volumePico, inicioSeg + 0.015);
  ganhoPrincipal.gain.exponentialRampToValueAtTime(0.0001, inicioSeg + duracaoSeg);

  ganhoHarmonico.gain.setValueAtTime(0.0001, inicioSeg);
  ganhoHarmonico.gain.linearRampToValueAtTime(volumePico * 0.18, inicioSeg + 0.012);
  ganhoHarmonico.gain.exponentialRampToValueAtTime(
    0.0001,
    inicioSeg + duracaoSeg * 0.65
  );

  oscPrincipal.connect(ganhoPrincipal);
  oscHarmonico.connect(ganhoHarmonico);
  ganhoPrincipal.connect(ctx.destination);
  ganhoHarmonico.connect(ctx.destination);

  oscPrincipal.start(inicioSeg);
  oscHarmonico.start(inicioSeg);
  oscPrincipal.stop(inicioSeg + duracaoSeg + 0.03);
  oscHarmonico.stop(inicioSeg + duracaoSeg + 0.03);
}

/**
 * Gera toque duplo agradável e nítido de notificação via Web Audio API (880Hz -> 1174Hz),
 * totalmente nativo e offline sem ficheiros externos.
 */
export async function tocarSomAviso(): Promise<boolean> {
  const ctx = getOrCreateAudioContext();
  if (!ctx) return false;

  try {
    if (ctx.state === 'suspended') {
      await ctx.resume();
    }
    if (ctx.state !== 'running') {
      return false;
    }

    const agora = ctx.currentTime + 0.01;
    // Primeiro tom de sino (880Hz)
    agendarTomSino(ctx, 880, agora, 0.28, 0.24);
    // Segundo tom de sino (1174Hz) com fade-out limpo
    agendarTomSino(ctx, 1174, agora + 0.18, 0.42, 0.28);
    return true;
  } catch {
    return false;
  }
}

export function vibrarAviso(): void {
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate([200, 100, 200]);
    }
  } catch {
    // Ignora caso o dispositivo ou navegador não suporte vibração
  }
}

/**
 * Dispara toque sonoro + vibração com proteção curta contra disparo duplicado
 * quando o evento Realtime e a abertura do modal acontecem em sequência.
 */
export function dispararAlertaAviso(avisoId?: string): void {
  const agoraMs = Date.now();
  const chave = avisoId || '__generico__';
  if (
    ultimoAlertaDisparo &&
    ultimoAlertaDisparo.id === chave &&
    agoraMs - ultimoAlertaDisparo.at < 1500
  ) {
    return;
  }
  ultimoAlertaDisparo = { id: chave, at: agoraMs };
  vibrarAviso();
  void tocarSomAviso();
}
