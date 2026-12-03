import React, { useEffect, useState } from 'react';
import { BellRing, CheckCircle2, Clock, Loader2, User, Volume2, X } from 'lucide-react';
import { AvisoEmpresa } from '../types/rh';
import { dispararAlertaAviso, tocarSomAviso, vibrarAviso } from '../utils/avisoAudio';

interface AvisoAlertaModalProps {
  aviso: AvisoEmpresa | null;
  totalNaoLidos: number;
  onConfirmarCiencia: (aviso: AvisoEmpresa) => Promise<boolean>;
  onFecharTemporariamente: () => void;
}

export function formatDataHoraAviso(iso: string): string {
  if (!iso) return '—';
  const dt = new Date(iso);
  if (isNaN(dt.getTime())) return iso;
  return new Intl.DateTimeFormat('pt-BR', {
    timeZone: 'America/Recife',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
    .format(dt)
    .replace(',', ' às');
}

export const AvisoAlertaModal: React.FC<AvisoAlertaModalProps> = ({
  aviso,
  totalNaoLidos,
  onConfirmarCiencia,
  onFecharTemporariamente,
}) => {
  const [confirmando, setConfirmando] = useState(false);

  useEffect(() => {
    setConfirmando(false);
    if (aviso?.id) {
      dispararAlertaAviso(aviso.id);
    }
  }, [aviso?.id]);

  useEffect(() => {
    if (!aviso) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !confirmando) {
        onFecharTemporariamente();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [aviso, confirmando, onFecharTemporariamente]);

  if (!aviso) return null;

  const handleConfirmar = async () => {
    if (confirmando) return;
    setConfirmando(true);
    try {
      await onConfirmarCiencia(aviso);
    } finally {
      setConfirmando(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[70] bg-black/80 backdrop-blur-xs flex items-center justify-center p-4 no-print"
      role="dialog"
      aria-modal="true"
      aria-labelledby="modal-aviso-titulo"
    >
      <div className="w-full max-w-md rounded-2xl overflow-hidden bg-white dark:bg-[#1C1C20] border border-[#474A51]/60 shadow-2xl animate-in fade-in zoom-in-95 duration-150">
        {/* Topo Preto/Grafite com Alerta Vermelho */}
        <div className="bg-[#09090B] px-4 py-3.5 border-b border-[#474A51]/40 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="relative w-9 h-9 rounded-xl bg-[#DC2626] text-white flex items-center justify-center shrink-0 shadow-md shadow-red-900/40">
              <BellRing className="w-4 h-4" />
              <span className="absolute -top-0.5 -right-0.5 flex h-2.5 w-2.5">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-300 opacity-80" />
                <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-white" />
              </span>
            </div>
            <div className="min-w-0">
              <div className="text-[11px] font-bold uppercase tracking-wider text-red-400">
                Comunicado Oficial · Hellcife
              </div>
              <div className="text-xs text-zinc-300 truncate">
                {totalNaoLidos > 1
                  ? `${totalNaoLidos} avisos aguardando confirmação`
                  : 'Confirmação de leitura obrigatória'}
              </div>
            </div>
          </div>

          <button
            type="button"
            disabled={confirmando}
            onClick={onFecharTemporariamente}
            className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-[#474A51]/40 transition-colors cursor-pointer disabled:opacity-50"
            aria-label="Minimizar alerta temporariamente"
            title="Minimizar temporariamente"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Conteúdo do Comunicado */}
        <div className="p-4 sm:p-5 space-y-3.5 text-[#111827] dark:text-zinc-100">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2 text-[11px] text-[#474A51] dark:text-zinc-400">
              <span className="inline-flex items-center gap-1 font-mono tabular-nums">
                <Clock className="w-3.5 h-3.5 text-[#DC2626] shrink-0" />
                <span>{formatDataHoraAviso(aviso.criadoEm)}</span>
              </span>
              <span className="text-zinc-300 dark:text-zinc-700">•</span>
              <span className="inline-flex items-center gap-1 font-medium">
                <User className="w-3.5 h-3.5 text-[#474A51] dark:text-zinc-400 shrink-0" />
                <span>{aviso.autorNome}</span>
              </span>
              <span className="px-2 py-0.5 rounded-md bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 font-semibold text-[10px] text-[#474A51] dark:text-zinc-300">
                {aviso.unidadeAlvo === 'Todas' ? 'Todas as Unidades' : `Unidade ${aviso.unidadeAlvo}`}
              </span>
            </div>

            <h2
              id="modal-aviso-titulo"
              className="text-base sm:text-lg font-extrabold tracking-tight text-[#09090B] dark:text-white leading-snug"
            >
              {aviso.titulo}
            </h2>
          </div>

          <div className="p-3.5 rounded-xl bg-zinc-50 dark:bg-zinc-900/80 border border-zinc-200/90 dark:border-zinc-800 text-xs sm:text-sm text-zinc-800 dark:text-zinc-200 leading-relaxed whitespace-pre-line max-h-[45vh] overflow-y-auto">
            {aviso.mensagem}
          </div>

          <div className="flex flex-col gap-2">
            <button
              type="button"
              disabled={confirmando}
              onClick={handleConfirmar}
              className="w-full py-3 px-4 rounded-xl bg-[#DC2626] hover:bg-red-700 active:scale-[0.99] text-white text-xs sm:text-sm font-extrabold tracking-wide shadow-lg shadow-red-600/25 flex items-center justify-center gap-2 cursor-pointer transition-all disabled:opacity-60"
            >
              {confirmando ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                  <span>REGISTRANDO CONFIRMAÇÃO...</span>
                </>
              ) : (
                <>
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>LI E ESTOU CIENTE</span>
                </>
              )}
            </button>

            <div className="flex justify-center">
              <button
                type="button"
                onClick={() => {
                  vibrarAviso();
                  void tocarSomAviso();
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-900 hover:border-[#DC2626] text-[11px] font-semibold text-[#474A51] dark:text-zinc-300 hover:text-[#DC2626] transition-colors cursor-pointer"
              >
                <Volume2 className="w-3.5 h-3.5 shrink-0" />
                <span>🔔 Ouvir toque</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
