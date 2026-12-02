import { Colaborador } from '../types/rh';

export interface ResultadoCadastroBiometria {
  credentialId: string;
  dispositivo: string;
  ativadaEm: string;
}

export function isWebAuthnSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof navigator !== 'undefined' &&
    Boolean(window.PublicKeyCredential) &&
    Boolean(navigator.credentials) &&
    typeof navigator.credentials.create === 'function' &&
    typeof navigator.credentials.get === 'function'
  );
}

export async function isPlatformAuthenticatorAvailable(): Promise<boolean> {
  if (!isWebAuthnSupported()) return false;
  try {
    if (typeof window.PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable === 'function') {
      return await window.PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable();
    }
    return true;
  } catch {
    return false;
  }
}

export function detectarNomeDispositivo(): string {
  if (typeof navigator === 'undefined') return 'Dispositivo Móvel';
  const ua = navigator.userAgent || '';
  let os = 'Dispositivo';
  if (/iPhone/i.test(ua)) os = 'iPhone';
  else if (/iPad/i.test(ua)) os = 'iPad';
  else if (/Android/i.test(ua)) os = 'Android';
  else if (/Mac OS X/i.test(ua)) os = 'Mac';
  else if (/Windows/i.test(ua)) os = 'Windows';
  else if (/Linux/i.test(ua)) os = 'Linux';

  let browser = '';
  if (/CriOS|Chrome/i.test(ua) && !/Edg/i.test(ua)) browser = 'Chrome';
  else if (/Safari/i.test(ua) && !/Chrome|CriOS/i.test(ua)) browser = 'Safari';
  else if (/Firefox|FxiOS/i.test(ua)) browser = 'Firefox';
  else if (/Edg/i.test(ua)) browser = 'Edge';

  return browser ? `${os} · ${browser}` : os;
}

function uint8ToBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function base64UrlToUint8(base64url: string): Uint8Array {
  const base64 = base64url.replace(/-/g, '+').replace(/_/g, '/');
  const pad = base64.length % 4 === 0 ? '' : '='.repeat(4 - (base64.length % 4));
  const binary = atob(base64 + pad);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function generateChallenge(): Uint8Array {
  const bytes = new Uint8Array(32);
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i++) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  return bytes;
}

function formatarErroWebAuthn(err: unknown, acao: 'cadastro' | 'verificacao'): string {
  if (err && typeof err === 'object' && 'name' in err) {
    const name = String((err as { name: string }).name);
    if (name === 'NotAllowedError') {
      return acao === 'cadastro'
        ? 'Ativação cancelada ou tempo esgotado. Você pode ativar quando desejar ou continuar no Modo Tradicional.'
        : 'Leitura biométrica cancelada ou não reconhecida neste aparelho.';
    }
    if (name === 'SecurityError') {
      return 'O navegador ou contexto atual não permite biometria WebAuthn. Utilize o Modo Tradicional (Selfie/OK).';
    }
    if (name === 'NotSupportedError') {
      return 'Este dispositivo ou navegador não possui leitor biométrico compatível habilitado.';
    }
    if (name === 'InvalidStateError') {
      return 'Credencial biométrica já existente neste dispositivo.';
    }
  }
  return acao === 'cadastro'
    ? 'Não foi possível ativar a biometria neste dispositivo.'
    : 'Não foi possível validar a biometria neste aparelho.';
}

export async function cadastrarBiometriaDispositivo(
  colaborador: Colaborador
): Promise<{ ok: true; data: ResultadoCadastroBiometria } | { ok: false; erro: string }> {
  if (!isWebAuthnSupported()) {
    return {
      ok: false,
      erro: 'WebAuthn / Biometria nativa não suportada neste navegador. Continue usando o Modo Tradicional.',
    };
  }

  try {
    const encoder = new TextEncoder();
    const userIdBytes = encoder.encode(colaborador.id).slice(0, 64);
    const challenge = generateChallenge();

    const publicKey: PublicKeyCredentialCreationOptions = {
      challenge: challenge as BufferSource,
      rp: {
        name: 'HellcifeRH+',
        id: window.location.hostname,
      },
      user: {
        id: userIdBytes as BufferSource,
        name: colaborador.email || colaborador.id,
        displayName: colaborador.nome || 'Colaborador',
      },
      pubKeyCredParams: [
        { alg: -7, type: 'public-key' }, // ES256
        { alg: -257, type: 'public-key' }, // RS256
      ],
      authenticatorSelection: {
        authenticatorAttachment: 'platform',
        userVerification: 'required',
        residentKey: 'preferred',
      },
      timeout: 60000,
      attestation: 'none',
    };

    const cred = (await navigator.credentials.create({
      publicKey,
    })) as PublicKeyCredential | null;

    if (!cred || !cred.rawId) {
      return {
        ok: false,
        erro: 'Nenhuma credencial biométrica foi retornada pelo dispositivo.',
      };
    }

    const credentialId = uint8ToBase64Url(new Uint8Array(cred.rawId));
    return {
      ok: true,
      data: {
        credentialId,
        dispositivo: detectarNomeDispositivo(),
        ativadaEm: new Date().toISOString(),
      },
    };
  } catch (err) {
    return {
      ok: false,
      erro: formatarErroWebAuthn(err, 'cadastro'),
    };
  }
}

export async function verificarBiometriaDispositivo(
  credentialId: string
): Promise<{ ok: true } | { ok: false; erro: string }> {
  if (!isWebAuthnSupported()) {
    return {
      ok: false,
      erro: 'Este navegador não suporta leitura biométrica nativa. Use o Modo Tradicional.',
    };
  }

  try {
    const challenge = generateChallenge();
    const rawIdBytes = base64UrlToUint8(credentialId);

    const assertion = await navigator.credentials.get({
      publicKey: {
        challenge: challenge as BufferSource,
        allowCredentials: [
          {
            id: rawIdBytes as BufferSource,
            type: 'public-key',
          },
        ],
        userVerification: 'required',
        timeout: 60000,
      },
    });

    if (!assertion) {
      return {
        ok: false,
        erro: 'Confirmação biométrica não concluída.',
      };
    }

    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      erro: formatarErroWebAuthn(err, 'verificacao'),
    };
  }
}
