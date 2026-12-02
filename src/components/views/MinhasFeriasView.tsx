import React, { useMemo } from 'react';
import {
  CalendarCheck2,
  CalendarDays,
  CalendarRange,
  CheckCircle2,
  Clock,
  Download,
  FileText,
  Plane,
  Umbrella,
  Wallet,
} from 'lucide-react';
import {
  Colaborador,
  ConfiguracaoEmpresa,
  FeriasProgramacao,
  StatusFerias,
  Unidade,
} from '../../types/rh';
import { formatBRL, formatDateBR } from '../../utils/cltCalculations';
import { getEstimatedRecifeClock } from '../../services/serverTime';
import {
  calcularSituacaoAquisitivaColaborador,
  getStatusEfetivoFerias,
} from '../../utils/feriasClt';
import { gerarReciboFeriasPDF } from '../../utils/feriasPdf';

interface MinhasFeriasViewProps {
  colaborador: Colaborador;
  ferias: FeriasProgramacao[];
  config: ConfiguracaoEmpresa;
  unidadeAtiva: Unidade;
}

const STATUS_BADGE: Record<StatusFerias, { cls: string }> = {
  'Em Gozo': {
    cls: 'bg-red-100 dark:bg-red-950/60 text-[#DC2626] dark:text-red-400 border border-red-200 dark:border-red-900',
  },
  Programada: {
    cls: 'bg-emerald-100 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-900',
  },
  Concluída: {
    cls: 'bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300 border border-zinc-200 dark:border-zinc-700',
  },
  Cancelada: {
    cls: 'bg-zinc-200/80 dark:bg-zinc-900 text-zinc-500 dark:text-zinc-500 border border-zinc-300 dark:border-zinc-800',
  },
};

export const MinhasFeriasView: React.FC<MinhasFeriasViewProps> = ({
  colaborador,
  ferias,
  config,
  unidadeAtiva,
}) => {
  const hojeStr = getEstimatedRecifeClock().data;

  // Filtro estrito garantindo apenas registos do colaborador autenticado
  const minhasFerias = useMemo(() => {
    return ferias
      .filter((f) => f.colaboradorId === colaborador.id)
      .map((f) => ({
        registro: f,
        statusEfetivo: getStatusEfetivoFerias(f, hojeStr),
      }))
      .sort((a, b) => b.registro.dataInicio.localeCompare(a.registro.dataInicio));
  }, [ferias, colaborador.id, hojeStr]);

  const situacao = useMemo(
    () =>
      calcularSituacaoAquisitivaColaborador(
        colaborador,
        minhasFerias.map((m) => m.registro),
        hojeStr
      ),
    [colaborador, minhasFerias, hojeStr]
  );

  const diasProgramadosAtivos = useMemo(() => {
    return minhasFerias.reduce((acc, item) => {
      if (item.statusEfetivo === 'Programada' || item.statusEfetivo === 'Em Gozo') {
        return acc + (Number(item.registro.diasGozo) || 0);
      }
      return acc;
    }, 0);
  }, [minhasFerias]);

  return (
    <div className="space-y-3 md:space-y-4">
      {/* Cabeçalho e Resumo do Período Aquisitivo */}
      <section className="bg-white dark:bg-[#1C1C20] text-[#111827] dark:text-zinc-100 rounded-xl p-3.5 md:p-4 shadow-sm border border-zinc-200/80 dark:border-zinc-800 space-y-3.5">
        <div className="flex items-center justify-between gap-2.5">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-lg bg-[#DC2626]/10 border border-[#DC2626]/25 flex items-center justify-center shrink-0">
              <Umbrella className="w-4 h-4 text-[#DC2626]" />
            </div>
            <div className="min-w-0">
              <h1 className="text-sm md:text-base font-bold truncate">Minhas Férias</h1>
              <p className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate">
                Acompanhamento individual do período aquisitivo e programações do RH
              </p>
            </div>
          </div>

          {situacao.emFeriasHoje && (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#DC2626] text-white text-[11px] font-bold shrink-0">
              <Plane className="w-3.5 h-3.5" />
              <span>Em Gozo Hoje</span>
            </span>
          )}
        </div>

        {/* Cartões de Resumo do Período Aquisitivo */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          {/* Data de Admissão */}
          <div className="rounded-xl p-3 bg-zinc-50 dark:bg-zinc-900/90 border border-zinc-200/80 dark:border-zinc-800">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                Data de Admissão
              </span>
              <CalendarDays className="w-4 h-4 text-[#474A51] dark:text-zinc-400 shrink-0" />
            </div>
            <div className="mt-1.5 text-base font-extrabold font-mono tabular-nums text-[#111827] dark:text-white">
              {colaborador.dataAdmissao ? formatDateBR(colaborador.dataAdmissao) : 'Não informada'}
            </div>
            <div className="mt-0.5 text-[11px] text-zinc-500 dark:text-zinc-400">
              {situacao.mesesDesdeAdmissao} mês(es) de empresa
            </div>
          </div>

          {/* Período Aquisitivo Atual */}
          <div className="rounded-xl p-3 bg-zinc-50 dark:bg-zinc-900/90 border border-zinc-200/80 dark:border-zinc-800">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                Período Aquisitivo Atual
              </span>
              <CalendarRange className="w-4 h-4 text-[#DC2626] shrink-0" />
            </div>
            <div className="mt-1.5 text-xs md:text-sm font-extrabold font-mono tabular-nums text-[#111827] dark:text-white">
              {formatDateBR(situacao.periodoAtual.inicio)} a{' '}
              {formatDateBR(situacao.periodoAtual.fim)}
            </div>
            <div className="mt-0.5 text-[11px] text-zinc-500 dark:text-zinc-400 font-mono tabular-nums">
              Limite concessivo: {formatDateBR(situacao.periodoAtual.dataLimiteConcessao)}
            </div>
          </div>

          {/* Saldo de Dias Disponíveis / Programados */}
          <div className="rounded-xl p-3 bg-zinc-50 dark:bg-zinc-900/90 border border-zinc-200/80 dark:border-zinc-800">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                Saldo de Dias
              </span>
              <CalendarCheck2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
            </div>
            <div className="mt-1.5 flex items-baseline gap-2">
              <span className="text-lg font-black font-mono tabular-nums text-[#111827] dark:text-white">
                {situacao.periodoAtual.saldoDisponivel}d
              </span>
              <span className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
                disponível(is) de 30d
              </span>
            </div>
            <div className="mt-0.5 text-[11px] text-zinc-500 dark:text-zinc-400 font-mono tabular-nums">
              Programados ativos: <strong className="text-[#111827] dark:text-zinc-200">{diasProgramadosAtivos}d</strong>
              {situacao.periodoAtual.diasUtilizados > 0
                ? ` · Ciclo: ${situacao.periodoAtual.diasUtilizados}d`
                : ''}
            </div>
          </div>
        </div>
      </section>

      {/* Histórico e Programação Realizada pelo RH */}
      <section className="bg-white dark:bg-[#1C1C20] text-[#111827] dark:text-zinc-100 rounded-xl p-3.5 md:p-4 shadow-sm border border-zinc-200/80 dark:border-zinc-800 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Clock className="w-4 h-4 text-[#DC2626] shrink-0" />
            <h2 className="text-xs font-bold uppercase tracking-wider text-zinc-600 dark:text-zinc-300">
              Histórico e Programação Realizada pelo RH
            </h2>
          </div>
          {minhasFerias.length > 0 && (
            <span className="text-[11px] font-mono tabular-nums text-zinc-500 dark:text-zinc-400">
              {minhasFerias.length} registo(s)
            </span>
          )}
        </div>

        {minhasFerias.length === 0 ? (
          <div className="rounded-xl bg-zinc-50 dark:bg-zinc-900/80 border border-zinc-200/80 dark:border-zinc-800 px-4 py-8 text-center space-y-2">
            <div className="w-10 h-10 rounded-full bg-zinc-200/70 dark:bg-zinc-800 flex items-center justify-center mx-auto">
              <Umbrella className="w-5 h-5 text-[#474A51] dark:text-zinc-400" />
            </div>
            <p className="text-xs md:text-sm font-semibold text-[#111827] dark:text-zinc-100">
              Nenhuma programação de férias registada pelo RH até o momento.
            </p>
            <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
              Assim que a gestão lançar o seu período de férias, as datas e detalhes aparecerão aqui.
            </p>
          </div>
        ) : (
          <div className="space-y-2.5">
            {minhasFerias.map(({ registro: f, statusEfetivo }) => (
              <article
                key={f.id}
                className={`rounded-xl p-3.5 border transition-colors space-y-2.5 ${
                  statusEfetivo === 'Em Gozo'
                    ? 'bg-red-50/40 dark:bg-red-950/15 border-[#DC2626]/40'
                    : 'bg-zinc-50/70 dark:bg-zinc-900/70 border-zinc-200/80 dark:border-zinc-800'
                }`}
              >
                {/* Linha superior: Período + Dias + Selo de Status */}
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="space-y-0.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs md:text-sm font-extrabold font-mono tabular-nums text-[#111827] dark:text-white">
                        {formatDateBR(f.dataInicio)} até {formatDateBR(f.dataFim)}
                      </span>
                      <span className="text-[11px] font-semibold text-zinc-500 dark:text-zinc-400 font-mono tabular-nums">
                        · {f.parcelaNumero}ª parcela
                      </span>
                    </div>
                    <div className="text-[11px] text-zinc-500 dark:text-zinc-400 font-mono tabular-nums">
                      Período aquisitivo: {formatDateBR(f.periodoAquisitivoInicio)} a{' '}
                      {formatDateBR(f.periodoAquisitivoFim)}
                    </div>
                  </div>

                  <span
                    className={`px-2 py-0.5 rounded-md text-[11px] font-bold shrink-0 ${STATUS_BADGE[statusEfetivo].cls}`}
                  >
                    {statusEfetivo}
                  </span>
                </div>

                {/* Detalhes: Dias de Gozo, Abono Pecuniário e Adiantamento 13º */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-2 border-t border-zinc-200/70 dark:border-zinc-800 text-xs">
                  <div className="flex items-center gap-2">
                    <CalendarDays className="w-3.5 h-3.5 text-[#DC2626] shrink-0" />
                    <div>
                      <div className="text-[10px] uppercase tracking-wider text-zinc-500 dark:text-zinc-400 font-semibold">
                        Dias de Gozo
                      </div>
                      <div className="font-mono tabular-nums font-bold text-[#111827] dark:text-white">
                        {f.diasGozo} dia(s)
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <Wallet className="w-3.5 h-3.5 text-[#474A51] dark:text-zinc-400 shrink-0" />
                    <div>
                      <div className="text-[10px] uppercase tracking-wider text-zinc-500 dark:text-zinc-400 font-semibold">
                        Abono Pecuniário
                      </div>
                      <div
                        className={`font-semibold ${
                          f.abonoPecuniario
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : 'text-zinc-600 dark:text-zinc-300'
                        }`}
                      >
                        {f.abonoPecuniario
                          ? `Sim (${f.diasAbono} dia(s) vendido(s))`
                          : 'Não incluído'}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="w-3.5 h-3.5 text-[#474A51] dark:text-zinc-400 shrink-0" />
                    <div>
                      <div className="text-[10px] uppercase tracking-wider text-zinc-500 dark:text-zinc-400 font-semibold">
                        Adiantamento 13.º Salário
                      </div>
                      <div
                        className={`font-semibold ${
                          f.adiantar13
                            ? 'text-sky-700 dark:text-sky-400'
                            : 'text-zinc-600 dark:text-zinc-300'
                        }`}
                      >
                        {f.adiantar13 ? 'Sim (50% adiantado)' : 'Não incluído'}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Resumo Financeiro e Botão Baixar Recibo de Férias (PDF) */}
                <div className="pt-2 border-t border-zinc-200/70 dark:border-zinc-800 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5">
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px]">
                    <span className="text-zinc-500 dark:text-zinc-400">
                      Bruto:{' '}
                      <strong className="font-mono tabular-nums text-[#111827] dark:text-zinc-200">
                        {formatBRL(f.valorTotalBruto)}
                      </strong>
                    </span>
                    <span className="text-zinc-500 dark:text-zinc-400">
                      Descontos:{' '}
                      <strong className="font-mono tabular-nums text-amber-700 dark:text-amber-400">
                        {formatBRL(
                          (f.descontoInss || 0) + (f.descontoIrrf || 0) + (f.outrosDescontos || 0)
                        )}
                      </strong>
                    </span>
                    <span className="text-zinc-500 dark:text-zinc-400">
                      Líquido:{' '}
                      <strong className="font-mono tabular-nums text-[#DC2626]">
                        {formatBRL(f.valorLiquido > 0 ? f.valorLiquido : f.valorTotalBruto)}
                      </strong>
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      gerarReciboFeriasPDF({
                        ferias: f,
                        colaborador,
                        unidadeAtiva,
                        config,
                      })
                    }
                    className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#DC2626] hover:bg-red-700 text-white text-[11px] font-bold transition-colors cursor-pointer shrink-0"
                  >
                    <Download className="w-3.5 h-3.5 shrink-0" />
                    <span>Baixar Recibo de Férias (PDF)</span>
                  </button>
                </div>

                {/* Observações do RH */}
                {f.observacoes && f.observacoes.trim().length > 0 && (
                  <div className="rounded-lg bg-white dark:bg-zinc-950/70 border border-zinc-200/80 dark:border-zinc-800 px-3 py-2 flex items-start gap-2 text-xs">
                    <FileText className="w-3.5 h-3.5 text-[#DC2626] shrink-0 mt-0.5" />
                    <div className="min-w-0">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400 block">
                        Observações do RH
                      </span>
                      <p className="text-zinc-700 dark:text-zinc-200 mt-0.5 break-words leading-relaxed">
                        {f.observacoes}
                      </p>
                    </div>
                  </div>
                )}
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
