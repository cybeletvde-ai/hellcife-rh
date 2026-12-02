import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Clock,
  Download,
  FileText,
  Maximize2,
  Paperclip,
  Search,
  X,
  XCircle,
} from 'lucide-react';
import { Atestado, Colaborador, StatusAtestado, temPermissaoGestao } from '../../types/rh';
import { formatDateBR } from '../../utils/cltCalculations';
import { ColaboradorAvatar } from '../ColaboradorAvatar';

interface RHAtestadosViewProps {
  colaboradorAtual: Colaborador;
  colaboradores: Colaborador[];
  atestados: Atestado[];
  onAtualizarAtestado: (id: string, status: StatusAtestado) => Promise<boolean>;
}

type FiltroStatus = 'Todos' | StatusAtestado;
type FiltroTipo = 'Todos' | 'Atestado Médico' | 'Justificativa de Atraso';

function getStatusDisplayLabel(status: StatusAtestado): string {
  if (status === 'Recusado') return 'Rejeitado';
  return status;
}

function isPdfAttachment(anexoDataUrl?: string, anexoNome?: string): boolean {
  if (anexoDataUrl && anexoDataUrl.startsWith('data:application/pdf')) return true;
  if (anexoNome && anexoNome.toLowerCase().endsWith('.pdf')) return true;
  return false;
}

function isImageAttachment(anexoDataUrl?: string): boolean {
  return Boolean(anexoDataUrl && anexoDataUrl.startsWith('data:image'));
}

export const RHAtestadosView: React.FC<RHAtestadosViewProps> = ({
  colaboradorAtual,
  colaboradores,
  atestados,
  onAtualizarAtestado,
}) => {
  const isGestor = temPermissaoGestao(colaboradorAtual.funcao);
  const [filtroStatus, setFiltroStatus] = useState<FiltroStatus>('Todos');
  const [filtroTipo, setFiltroTipo] = useState<FiltroTipo>('Todos');
  const [busca, setBusca] = useState('');
  const [processandoId, setProcessandoId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ tipo: 'ok' | 'erro'; texto: string } | null>(null);
  const [anexoAmpliado, setAnexoAmpliado] = useState<{
    colaboradorNome: string;
    tipo: string;
    periodo: string;
    anexoNome: string;
    anexoDataUrl: string;
    ehPdf: boolean;
  } | null>(null);

  useEffect(() => {
    if (!anexoAmpliado) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setAnexoAmpliado(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [anexoAmpliado]);

  const colabMap = useMemo(() => {
    const map = new Map<string, Colaborador>();
    for (const c of colaboradores) {
      map.set(c.id, c);
    }
    return map;
  }, [colaboradores]);

  const totais = useMemo(() => {
    let pendentes = 0;
    let aprovados = 0;
    let rejeitados = 0;
    for (const a of atestados) {
      if (a.status === 'Pendente') pendentes += 1;
      else if (a.status === 'Aprovado') aprovados += 1;
      else if (a.status === 'Recusado') rejeitados += 1;
    }
    return { pendentes, aprovados, rejeitados, total: atestados.length };
  }, [atestados]);

  const listaFiltrada = useMemo(() => {
    const termo = busca.trim().toLowerCase();
    return [...atestados]
      .filter((a) => {
        if (filtroStatus !== 'Todos' && a.status !== filtroStatus) return false;
        if (filtroTipo !== 'Todos' && a.tipo !== filtroTipo) return false;
        if (!termo) return true;
        const col = colabMap.get(a.colaboradorId);
        const alvo = `${col?.nome || ''} ${col?.lotacao || ''} ${a.motivo || ''} ${a.tipo}`.toLowerCase();
        return alvo.includes(termo);
      })
      .sort((a, b) => {
        const aPend = a.status === 'Pendente' ? 0 : 1;
        const bPend = b.status === 'Pendente' ? 0 : 1;
        if (aPend !== bPend) return aPend - bPend;
        return (b.criadoEm || '').localeCompare(a.criadoEm || '');
      });
  }, [atestados, filtroStatus, filtroTipo, busca, colabMap]);

  if (!isGestor) {
    return null;
  }

  const handleDecisao = async (at: Atestado, novoStatus: StatusAtestado) => {
    setProcessandoId(at.id);
    setFeedback(null);
    try {
      const ok = await onAtualizarAtestado(at.id, novoStatus);
      const colNome = colabMap.get(at.colaboradorId)?.nome || 'Colaborador';
      if (ok) {
        if (novoStatus === 'Aprovado') {
          setFeedback({
            tipo: 'ok',
            texto: `${at.tipo} de ${colNome} aprovado e abonado automaticamente no Espelho de Ponto e Banco de Horas.`,
          });
        } else {
          setFeedback({
            tipo: 'ok',
            texto: `Solicitação de ${colNome} marcada como Rejeitada.`,
          });
        }
      } else {
        setFeedback({
          tipo: 'erro',
          texto: 'Não foi possível atualizar a solicitação no Supabase. Tente novamente.',
        });
      }
    } finally {
      setProcessandoId(null);
    }
  };

  return (
    <div className="space-y-3">
      {/* Cabeçalho e KPIs de Controle */}
      <section className="bg-white dark:bg-[#1C1C20] text-[#111827] dark:text-zinc-100 rounded-xl p-3 md:p-4 shadow-sm border border-zinc-200/80 dark:border-zinc-800 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <Paperclip className="w-4 h-4 text-[#DC2626] shrink-0" />
            <div className="min-w-0">
              <h1 className="text-sm font-bold truncate">Atestados &amp; Justificativas</h1>
              <p className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate">
                Análise em tempo real · Aprovação com abono automático no ponto e banco de horas
              </p>
            </div>
          </div>
          <span className="text-[11px] font-mono tabular-nums text-zinc-500 dark:text-zinc-400 shrink-0">
            {totais.total} {totais.total === 1 ? 'solicitação' : 'solicitações'}
          </span>
        </div>

        {/* Cartões Resumo */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          <div className="p-2.5 rounded-lg bg-amber-50/70 dark:bg-amber-950/20 border border-amber-200/80 dark:border-amber-900/60">
            <div className="text-[10px] font-semibold uppercase tracking-wider text-amber-700 dark:text-amber-400">
              Pendentes
            </div>
            <div className="text-lg font-mono tabular-nums font-extrabold text-amber-700 dark:text-amber-300 mt-0.5">
              {totais.pendentes}
            </div>
          </div>

          <div className="p-2.5 rounded-lg bg-emerald-50/70 dark:bg-emerald-950/20 border border-emerald-200/80 dark:border-emerald-900/60">
            <div className="text-[10px] font-semibold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
              Aprovados
            </div>
            <div className="text-lg font-mono tabular-nums font-extrabold text-emerald-700 dark:text-emerald-300 mt-0.5">
              {totais.aprovados}
            </div>
          </div>

          <div className="p-2.5 rounded-lg bg-red-50/70 dark:bg-red-950/20 border border-red-200/80 dark:border-red-900/60">
            <div className="text-[10px] font-semibold uppercase tracking-wider text-[#DC2626] dark:text-red-400">
              Rejeitados
            </div>
            <div className="text-lg font-mono tabular-nums font-extrabold text-[#DC2626] dark:text-red-300 mt-0.5">
              {totais.rejeitados}
            </div>
          </div>

          <div className="p-2.5 rounded-lg bg-[#09090B] text-white border border-zinc-800">
            <div className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
              Total Registado
            </div>
            <div className="text-lg font-mono tabular-nums font-extrabold text-white mt-0.5">
              {totais.total}
            </div>
          </div>
        </div>

        {/* Filtros e Pesquisa */}
        <div className="flex flex-col sm:flex-row gap-2 pt-1">
          <div className="flex items-center gap-1 p-1 rounded-lg bg-zinc-100 dark:bg-zinc-900 border border-zinc-200/70 dark:border-zinc-800 overflow-x-auto">
            {(
              [
                ['Todos', `Todas (${totais.total})`],
                ['Pendente', `Pendentes (${totais.pendentes})`],
                ['Aprovado', `Aprovados (${totais.aprovados})`],
                ['Recusado', `Rejeitados (${totais.rejeitados})`],
              ] as const
            ).map(([val, label]) => (
              <button
                key={val}
                type="button"
                onClick={() => setFiltroStatus(val)}
                className={`px-2.5 py-1.5 rounded-md text-[11px] font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  filtroStatus === val
                    ? 'bg-[#DC2626] text-white shadow-xs'
                    : 'text-zinc-600 dark:text-zinc-300 hover:text-[#111827] dark:hover:text-white'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="flex-1 flex flex-col sm:flex-row gap-2 min-w-0">
            <div className="relative flex-1 min-w-0">
              <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={busca}
                onChange={(e) => setBusca(e.target.value)}
                placeholder="Buscar colaborador ou motivo..."
                className="w-full pl-8 pr-2.5 py-1.5 text-xs rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-900 focus:outline-none focus:border-[#DC2626]"
              />
            </div>

            <select
              value={filtroTipo}
              onChange={(e) => setFiltroTipo(e.target.value as FiltroTipo)}
              className="px-2.5 py-1.5 text-xs rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-900 shrink-0"
              aria-label="Filtrar por tipo de solicitação"
            >
              <option value="Todos">Todos os tipos</option>
              <option value="Atestado Médico">Atestado Médico</option>
              <option value="Justificativa de Atraso">Justificativa de Atraso</option>
            </select>
          </div>
        </div>

        {feedback && (
          <div
            role="status"
            className={`flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium border ${
              feedback.tipo === 'ok'
                ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-900 text-emerald-700 dark:text-emerald-300'
                : 'bg-red-50 dark:bg-red-950/40 border-red-200 dark:border-red-900 text-[#DC2626] dark:text-red-300'
            }`}
          >
            {feedback.tipo === 'ok' ? (
              <CheckCircle2 className="w-4 h-4 shrink-0" />
            ) : (
              <XCircle className="w-4 h-4 shrink-0" />
            )}
            <span>{feedback.texto}</span>
          </div>
        )}
      </section>

      {/* Listagem das Solicitações */}
      <section className="bg-white dark:bg-[#1C1C20] text-[#111827] dark:text-zinc-100 rounded-xl p-3 md:p-4 shadow-sm border border-zinc-200/80 dark:border-zinc-800">
        {listaFiltrada.length === 0 ? (
          <div className="py-8 text-center space-y-1">
            <p className="text-xs font-semibold text-zinc-600 dark:text-zinc-300">
              Nenhuma solicitação encontrada para os filtros selecionados.
            </p>
            <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
              Quando os colaboradores enviarem atestados ou justificativas, aparecerão aqui em tempo real.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-zinc-200/80 dark:divide-zinc-800">
            {listaFiltrada.map((at) => {
              const colab = colabMap.get(at.colaboradorId);
              const colNome = colab?.nome || 'Colaborador';
              const periodoStr =
                at.dataFim && at.dataFim !== at.dataInicio
                  ? `${formatDateBR(at.dataInicio)} até ${formatDateBR(at.dataFim)}`
                  : formatDateBR(at.dataInicio);

              const ehImg = isImageAttachment(at.anexoDataUrl);
              const ehPdf = isPdfAttachment(at.anexoDataUrl, at.anexoNome);
              const temAnexo = Boolean(at.anexoDataUrl);
              const emProcessamento = processandoId === at.id;

              return (
                <article key={at.id} className="py-3.5 first:pt-1 last:pb-1 space-y-2.5">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="flex items-start gap-2.5 min-w-0">
                      <ColaboradorAvatar
                        nome={colNome}
                        fotoUrl={colab?.fotoUrl}
                        size="md"
                        className="mt-0.5"
                      />
                      <div className="min-w-0 space-y-0.5">
                        <div className="text-xs font-bold text-[#111827] dark:text-white truncate">
                          {colNome}
                        </div>
                        <div className="text-[11px] text-zinc-500 dark:text-zinc-400 flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
                          <span className="font-semibold text-[#111827] dark:text-zinc-200">
                            {at.tipo}
                          </span>
                          {colab?.lotacao && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span>{colab.lotacao}</span>
                            </>
                          )}
                          <span aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums">{periodoStr}</span>
                          {at.minutosAbonados !== undefined && at.minutosAbonados > 0 && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="font-mono tabular-nums font-semibold">
                                {at.minutosAbonados} min
                              </span>
                            </>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Status Explícito (cor + ícone + texto) */}
                    <div className="flex items-center gap-1.5 shrink-0 text-[11px] font-bold">
                      {at.status === 'Aprovado' && (
                        <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400">
                          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                          <span>{getStatusDisplayLabel(at.status)}</span>
                        </span>
                      )}
                      {at.status === 'Recusado' && (
                        <span className="inline-flex items-center gap-1 text-[#DC2626] dark:text-red-400">
                          <XCircle className="w-3.5 h-3.5 shrink-0" />
                          <span>{getStatusDisplayLabel(at.status)}</span>
                        </span>
                      )}
                      {at.status === 'Pendente' && (
                        <span className="inline-flex items-center gap-1 text-amber-700 dark:text-amber-400">
                          <Clock className="w-3.5 h-3.5 shrink-0" />
                          <span>{getStatusDisplayLabel(at.status)}</span>
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Motivo / Descrição e Miniatura do Anexo */}
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 pl-0 sm:pl-11">
                    <div className="flex-1 min-w-0 space-y-1">
                      <p className="text-xs text-zinc-700 dark:text-zinc-300 leading-relaxed whitespace-pre-wrap break-words">
                        {at.motivo}
                      </p>
                      <div className="text-[10px] font-mono tabular-nums text-zinc-400">
                        Enviado em {formatDateBR(at.criadoEm.slice(0, 10))}
                        {at.observacaoRh ? ` · ${at.observacaoRh}` : ''}
                      </div>
                    </div>

                    {/* Miniatura Clicável do Anexo (Imagem ou PDF) */}
                    {temAnexo && at.anexoDataUrl && (
                      <button
                        type="button"
                        onClick={() =>
                          setAnexoAmpliado({
                            colaboradorNome: colNome,
                            tipo: at.tipo,
                            periodo: periodoStr,
                            anexoNome: at.anexoNome || (ehPdf ? 'documento.pdf' : 'atestado.jpg'),
                            anexoDataUrl: at.anexoDataUrl!,
                            ehPdf,
                          })
                        }
                        className="group relative flex items-center gap-2 p-1.5 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-900 hover:border-[#DC2626] transition-colors cursor-pointer shrink-0 text-left"
                        title="Clique para ampliar anexo em tela cheia"
                      >
                        {ehImg ? (
                          <div className="relative w-16 h-16 rounded overflow-hidden bg-zinc-200 dark:bg-zinc-800 shrink-0">
                            <img
                              src={at.anexoDataUrl}
                              alt={at.anexoNome || `Anexo de ${colNome}`}
                              referrerPolicy="no-referrer"
                              className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                            />
                            <span className="absolute bottom-1 right-1 p-0.5 rounded bg-black/70 text-white">
                              <Maximize2 className="w-2.5 h-2.5" />
                            </span>
                          </div>
                        ) : (
                          <div className="w-12 h-12 rounded bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 flex items-center justify-center text-[#DC2626] shrink-0">
                            <FileText className="w-5 h-5" />
                          </div>
                        )}
                        <div className="min-w-0 max-w-[140px] pr-1">
                          <div className="text-[11px] font-semibold text-[#111827] dark:text-zinc-100 truncate">
                            {at.anexoNome || (ehPdf ? 'Atestado.pdf' : 'Imagem anexa')}
                          </div>
                          <div className="text-[10px] text-[#DC2626] font-medium flex items-center gap-1 mt-0.5">
                            <Maximize2 className="w-3 h-3 shrink-0" />
                            <span>Ampliar anexo</span>
                          </div>
                        </div>
                      </button>
                    )}
                  </div>

                  {/* Ações de Aprovação e Abono Automático (apenas Pendentes) */}
                  {at.status === 'Pendente' && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1 pl-0 sm:pl-11">
                      <button
                        type="button"
                        disabled={emProcessamento}
                        onClick={() => handleDecisao(at, 'Aprovado')}
                        className="min-h-[44px] py-2 px-4 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60 transition-colors"
                      >
                        <Check className="w-4 h-4 shrink-0" />
                        <span>
                          {emProcessamento ? 'Processando...' : 'Aprovar e Abonar'}
                        </span>
                      </button>

                      <button
                        type="button"
                        disabled={emProcessamento}
                        onClick={() => handleDecisao(at, 'Recusado')}
                        className="min-h-[44px] py-2 px-4 rounded-lg bg-[#DC2626] hover:bg-red-700 text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60 transition-colors"
                      >
                        <X className="w-4 h-4 shrink-0" />
                        <span>{emProcessamento ? 'Processando...' : 'Rejeitar'}</span>
                      </button>
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Modal em Tela Cheia para Visualização do Anexo (Foto ou PDF) */}
      {anexoAmpliado && (
        <div
          className="fixed inset-0 z-50 bg-black/90 flex flex-col p-3 md:p-6 no-print"
          role="dialog"
          aria-modal="true"
          aria-label={`Anexo de ${anexoAmpliado.colaboradorNome}`}
          onClick={() => setAnexoAmpliado(null)}
        >
          <div
            className="w-full max-w-4xl mx-auto flex items-center justify-between gap-3 pb-3 text-white shrink-0"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="min-w-0">
              <div className="text-sm font-bold truncate">
                {anexoAmpliado.colaboradorNome} · {anexoAmpliado.tipo}
              </div>
              <div className="text-[11px] text-zinc-400 truncate">
                {anexoAmpliado.periodo} · {anexoAmpliado.anexoNome}
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <a
                href={anexoAmpliado.anexoDataUrl}
                download={anexoAmpliado.anexoNome}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#474A51] hover:bg-zinc-600 text-white text-xs font-semibold transition-colors"
              >
                <Download className="w-3.5 h-3.5 shrink-0" />
                <span>Baixar</span>
              </a>
              <button
                type="button"
                onClick={() => setAnexoAmpliado(null)}
                className="p-2 rounded-lg bg-zinc-900 hover:bg-[#DC2626] text-white transition-colors cursor-pointer"
                aria-label="Fechar visualização"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          <div
            className="flex-1 min-h-0 w-full max-w-4xl mx-auto rounded-xl bg-[#09090B] border border-zinc-800 overflow-hidden flex items-center justify-center p-2"
            onClick={(e) => e.stopPropagation()}
          >
            {anexoAmpliado.ehPdf ? (
              <iframe
                src={anexoAmpliado.anexoDataUrl}
                title={anexoAmpliado.anexoNome}
                className="w-full h-full rounded-lg bg-white"
              />
            ) : (
              <img
                src={anexoAmpliado.anexoDataUrl}
                alt={anexoAmpliado.anexoNome}
                referrerPolicy="no-referrer"
                className="max-w-full max-h-full object-contain rounded-lg select-none"
              />
            )}
          </div>
        </div>
      )}
    </div>
  );
};
