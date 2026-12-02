import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CalendarCheck2,
  CalendarPlus,
  CalendarRange,
  CheckCircle2,
  Clock,
  Download,
  Edit3,
  Info,
  Plane,
  Plus,
  RotateCcw,
  Trash2,
  Umbrella,
  X,
  XCircle,
} from 'lucide-react';
import {
  Colaborador,
  ConfiguracaoEmpresa,
  Feriado,
  FeriasProgramacao,
  StatusFerias,
  Unidade,
  temPermissaoGestao,
} from '../../types/rh';
import { formatBRL, formatDateBR } from '../../utils/cltCalculations';
import { getEstimatedRecifeClock } from '../../services/serverTime';
import {
  addDaysStr,
  calcularPrevistoReciboFerias,
  calcularSituacaoAquisitivaColaborador,
  diffDaysInclusive,
  getStatusEfetivoFerias,
  validarFracionamentoFeriasCLT,
  validarInicioFeriasCLT,
} from '../../utils/feriasClt';
import { gerarReciboFeriasPDF } from '../../utils/feriasPdf';
import { ColaboradorAvatar } from '../ColaboradorAvatar';

interface ProgramacaoFeriasViewProps {
  colaboradorAtual: Colaborador;
  colaboradores: Colaborador[];
  feriados: Feriado[];
  ferias: FeriasProgramacao[];
  config: ConfiguracaoEmpresa;
  unidadeAtiva: Unidade;
  onSalvarFerias: (registro: FeriasProgramacao, ehEdicao: boolean) => Promise<boolean>;
  onRemoverFerias: (id: string) => Promise<boolean>;
}

const STATUS_BADGE: Record<StatusFerias, { cls: string }> = {
  'Em Gozo': {
    cls: 'bg-red-100 dark:bg-red-950/60 text-[#DC2626] dark:text-red-400 border border-red-200 dark:border-red-900',
  },
  Programada: {
    cls: 'bg-emerald-100 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-900',
  },
  Concluída: {
    cls: 'bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300 border border-zinc-200 dark:border-zinc-700',
  },
  Cancelada: {
    cls: 'bg-zinc-200/70 dark:bg-zinc-900 text-zinc-500 dark:text-zinc-500 border border-zinc-300 dark:border-zinc-800 line-through',
  },
};

function findNextValidStartDate(
  baseDate: string,
  colab: Colaborador,
  feriados: Feriado[]
): string {
  let candidate = baseDate;
  for (let i = 0; i < 15; i++) {
    const check = validarInicioFeriasCLT(candidate, colab, feriados);
    if (check.valido) return candidate;
    candidate = addDaysStr(candidate, 1);
  }
  return baseDate;
}

export const ProgramacaoFeriasView: React.FC<ProgramacaoFeriasViewProps> = ({
  colaboradorAtual,
  colaboradores,
  feriados,
  ferias,
  config,
  unidadeAtiva,
  onSalvarFerias,
  onRemoverFerias,
}) => {
  const isGestor = temPermissaoGestao(colaboradorAtual.funcao);
  const hojeStr = getEstimatedRecifeClock().data;

  const [filtroLotacao, setFiltroLotacao] = useState<'Todas' | Unidade>('Todas');
  const [filtroAlerta, setFiltroAlerta] = useState<'Todos' | 'Alertas'>('Todos');
  const [filtroStatusLista, setFiltroStatusLista] = useState<'Todos' | StatusFerias>('Todos');

  // Estado do Modal "+ Programar Férias" / Edição
  const [modalAberto, setModalAberto] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formColabId, setFormColabId] = useState<string>('');
  const [formPeriodoInicio, setFormPeriodoInicio] = useState<string>('');
  const [formPeriodoFim, setFormPeriodoFim] = useState<string>('');
  const [formDataInicio, setFormDataInicio] = useState<string>('');
  const [formDataFim, setFormDataFim] = useState<string>('');
  const [formDiasGozo, setFormDiasGozo] = useState<number>(30);
  const [formAbono, setFormAbono] = useState<boolean>(false);
  const [formDiasAbono, setFormDiasAbono] = useState<number>(10);
  const [formAdiantar13, setFormAdiantar13] = useState<boolean>(false);
  const [formDescontoInss, setFormDescontoInss] = useState<number>(0);
  const [formDescontoIrrf, setFormDescontoIrrf] = useState<number>(0);
  const [formOutrosDescontos, setFormOutrosDescontos] = useState<number>(0);
  const [inssEditadoManual, setInssEditadoManual] = useState<boolean>(false);
  const [irrfEditadoManual, setIrrfEditadoManual] = useState<boolean>(false);
  const [formObservacoes, setFormObservacoes] = useState<string>('');
  const [salvando, setSalvando] = useState<boolean>(false);
  const [erroForm, setErroForm] = useState<string>('');
  const [feedbackSucesso, setFeedbackSucesso] = useState<string | null>(null);

  const colaboradoresAtivos = useMemo(
    () =>
      colaboradores
        .filter((c) => c.ativo)
        .sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR')),
    [colaboradores]
  );

  const situacoes = useMemo(
    () =>
      colaboradoresAtivos.map((c) =>
        calcularSituacaoAquisitivaColaborador(c, ferias, hojeStr)
      ),
    [colaboradoresAtivos, ferias, hojeStr]
  );

  const resumoKpis = useMemo(() => {
    const emFeriasHoje = situacoes.filter((s) => Boolean(s.emFeriasHoje));
    const limite60Dias = addDaysStr(hojeStr, 60);
    const programadas60d = ferias.filter((f) => {
      const st = getStatusEfetivoFerias(f, hojeStr);
      return st === 'Programada' && f.dataInicio >= hojeStr && f.dataInicio <= limite60Dias;
    });
    const alertasClt = situacoes.filter((s) => s.alertaClt !== 'ok');
    const criticosClt = alertasClt.filter((s) => s.alertaClt === 'critico').length;
    return {
      emFeriasHoje,
      programadas60dCount: programadas60d.length,
      alertasCltCount: alertasClt.length,
      criticosClt,
    };
  }, [situacoes, ferias, hojeStr]);

  const situacoesFiltradas = useMemo(() => {
    return situacoes.filter((s) => {
      if (filtroLotacao !== 'Todas') {
        if (s.colaborador.lotacao !== filtroLotacao && s.colaborador.lotacao !== 'Ambas') {
          return false;
        }
      }
      if (filtroAlerta === 'Alertas' && s.alertaClt === 'ok') {
        return false;
      }
      return true;
    });
  }, [situacoes, filtroLotacao, filtroAlerta]);

  const listaFeriasOrdenada = useMemo(() => {
    return ferias
      .map((f) => ({
        registro: f,
        statusEfetivo: getStatusEfetivoFerias(f, hojeStr),
        colab: colaboradores.find((c) => c.id === f.colaboradorId) || null,
      }))
      .filter((item) => {
        if (filtroLotacao !== 'Todas' && item.colab) {
          if (item.colab.lotacao !== filtroLotacao && item.colab.lotacao !== 'Ambas') {
            return false;
          }
        }
        if (filtroStatusLista !== 'Todos' && item.statusEfetivo !== filtroStatusLista) {
          return false;
        }
        return true;
      })
      .sort((a, b) => b.registro.dataInicio.localeCompare(a.registro.dataInicio));
  }, [ferias, colaboradores, hojeStr, filtroLotacao, filtroStatusLista]);

  const formColab = useMemo(
    () => colaboradoresAtivos.find((c) => c.id === formColabId) || null,
    [colaboradoresAtivos, formColabId]
  );

  const formSituacao = useMemo(() => {
    if (!formColab) return null;
    return calcularSituacaoAquisitivaColaborador(formColab, ferias, hojeStr);
  }, [formColab, ferias, hojeStr]);

  const validacaoInicio = useMemo(() => {
    if (!formColab || !formDataInicio) {
      return { valido: true as const };
    }
    return validarInicioFeriasCLT(formDataInicio, formColab, feriados);
  }, [formColab, formDataInicio, feriados]);

  const validacaoFracionamento = useMemo(() => {
    if (!formColab || !formDataInicio || !formDataFim || !formPeriodoInicio) {
      return { valido: true, erros: [] as string[], parcelaNumero: 1 };
    }
    return validarFracionamentoFeriasCLT({
      colaboradorId: formColab.id,
      periodoAquisitivoInicio: formPeriodoInicio,
      dataInicio: formDataInicio,
      dataFim: formDataFim,
      diasGozo: formDiasGozo,
      abonoPecuniario: formAbono,
      diasAbono: formAbono ? formDiasAbono : 0,
      feriasExistentes: ferias,
      editingId,
    });
  }, [
    formColab,
    formPeriodoInicio,
    formDataInicio,
    formDataFim,
    formDiasGozo,
    formAbono,
    formDiasAbono,
    ferias,
    editingId,
  ]);

  const calculoRecibo = useMemo(() => {
    const salario = formColab?.salarioBase || 0;
    return calcularPrevistoReciboFerias(
      salario,
      formDiasGozo,
      formAbono,
      formDiasAbono,
      formAdiantar13,
      {
        descontoInss: inssEditadoManual ? formDescontoInss : undefined,
        descontoIrrf: irrfEditadoManual ? formDescontoIrrf : undefined,
        outrosDescontos: formOutrosDescontos,
      }
    );
  }, [
    formColab,
    formDiasGozo,
    formAbono,
    formDiasAbono,
    formAdiantar13,
    inssEditadoManual,
    irrfEditadoManual,
    formDescontoInss,
    formDescontoIrrf,
    formOutrosDescontos,
  ]);

  if (!isGestor) {
    return null;
  }

  const preencherPorColaborador = (colab: Colaborador) => {
    const sit = calcularSituacaoAquisitivaColaborador(colab, ferias, hojeStr);
    const saldo = Math.max(5, sit.periodoAtual.saldoDisponivel || 30);
    const diasSugeridos = Math.min(30, saldo);
    const baseStart = findNextValidStartDate(addDaysStr(hojeStr, 7), colab, feriados);

    setFormColabId(colab.id);
    setFormPeriodoInicio(sit.periodoAtual.inicio);
    setFormPeriodoFim(sit.periodoAtual.fim);
    setFormDiasGozo(diasSugeridos);
    setFormDataInicio(baseStart);
    setFormDataFim(addDaysStr(baseStart, diasSugeridos - 1));
    setFormAbono(false);
    setFormDiasAbono(Math.min(10, Math.max(1, saldo - Math.min(20, saldo)) || 10));
    setFormAdiantar13(false);
    setInssEditadoManual(false);
    setIrrfEditadoManual(false);
    setFormDescontoInss(0);
    setFormDescontoIrrf(0);
    setFormOutrosDescontos(0);
    setFormObservacoes('');
    setErroForm('');
  };

  const abrirModalNova = (colabPreferido?: Colaborador) => {
    const alvo = colabPreferido || colaboradoresAtivos[0];
    if (!alvo) return;
    setEditingId(null);
    preencherPorColaborador(alvo);
    setModalAberto(true);
  };

  const abrirModalEdicao = (f: FeriasProgramacao) => {
    setEditingId(f.id);
    setFormColabId(f.colaboradorId);
    setFormPeriodoInicio(f.periodoAquisitivoInicio);
    setFormPeriodoFim(f.periodoAquisitivoFim);
    setFormDataInicio(f.dataInicio);
    setFormDataFim(f.dataFim);
    setFormDiasGozo(f.diasGozo);
    setFormAbono(f.abonoPecuniario);
    setFormDiasAbono(f.diasAbono || 10);
    setFormAdiantar13(f.adiantar13);
    const possuiValoresDescontoSalvos =
      f.descontoInss > 0 || f.descontoIrrf > 0 || f.outrosDescontos > 0 || f.valorLiquido > 0;
    setInssEditadoManual(possuiValoresDescontoSalvos);
    setIrrfEditadoManual(possuiValoresDescontoSalvos);
    setFormDescontoInss(f.descontoInss ?? 0);
    setFormDescontoIrrf(f.descontoIrrf ?? 0);
    setFormOutrosDescontos(f.outrosDescontos ?? 0);
    setFormObservacoes(f.observacoes || '');
    setErroForm('');
    setModalAberto(true);
  };

  const handleChangeColabModal = (novoId: string) => {
    const alvo = colaboradoresAtivos.find((c) => c.id === novoId);
    if (!alvo) return;
    preencherPorColaborador(alvo);
  };

  const handleChangeDataInicio = (novaData: string) => {
    setFormDataInicio(novaData);
    if (novaData && formDiasGozo > 0) {
      setFormDataFim(addDaysStr(novaData, formDiasGozo - 1));
    }
    setErroForm('');
  };

  const handleChangeDiasGozo = (rawVal: number) => {
    const clamped = Math.max(1, Math.min(30, Math.round(rawVal || 0)));
    setFormDiasGozo(clamped);
    if (formDataInicio) {
      setFormDataFim(addDaysStr(formDataInicio, clamped - 1));
    }
    setErroForm('');
  };

  const handleChangeDataFim = (novaFim: string) => {
    setFormDataFim(novaFim);
    if (formDataInicio && novaFim && novaFim >= formDataInicio) {
      const diff = diffDaysInclusive(formDataInicio, novaFim);
      if (diff >= 1 && diff <= 30) {
        setFormDiasGozo(diff);
      }
    }
    setErroForm('');
  };

  const handleToggleAbono = (checked: boolean) => {
    setFormAbono(checked);
    if (checked) {
      const saldoAtual = formSituacao?.periodoAtual.saldoDisponivel ?? 30;
      const diasAb = Math.min(10, Math.max(1, formDiasAbono || 10));
      setFormDiasAbono(diasAb);
      if (formDiasGozo + diasAb > saldoAtual) {
        const novoGozo = Math.max(5, saldoAtual - diasAb);
        setFormDiasGozo(novoGozo);
        if (formDataInicio) {
          setFormDataFim(addDaysStr(formDataInicio, novoGozo - 1));
        }
      }
    }
    setErroForm('');
  };

  const handleSubmitModal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formColab) {
      setErroForm('Selecione um colaborador.');
      return;
    }
    if (!formDataInicio || !formDataFim || formDataFim < formDataInicio) {
      setErroForm('Informe um intervalo de datas válido.');
      return;
    }
    if (!validacaoInicio.valido) {
      setErroForm(validacaoInicio.motivo || 'Data de início bloqueada pela CLT.');
      return;
    }
    if (!validacaoFracionamento.valido) {
      setErroForm(validacaoFracionamento.erros[0] || 'Configuração fora das regras de fracionamento CLT.');
      return;
    }

    setSalvando(true);
    setErroForm('');

    const existente = editingId ? ferias.find((f) => f.id === editingId) : null;
    const agoraIso = new Date().toISOString();
    const diasAbonoFinal = formAbono ? Math.min(10, Math.max(1, Math.round(formDiasAbono))) : 0;

    const registro: FeriasProgramacao = {
      id: editingId || `fer-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      colaboradorId: formColab.id,
      periodoAquisitivoInicio: formPeriodoInicio,
      periodoAquisitivoFim: formPeriodoFim,
      dataInicio: formDataInicio,
      dataFim: formDataFim,
      diasGozo: formDiasGozo,
      parcelaNumero: validacaoFracionamento.parcelaNumero,
      abonoPecuniario: formAbono,
      diasAbono: diasAbonoFinal,
      adiantar13: formAdiantar13,
      valorFerias: calculoRecibo.valorFerias,
      valorTerco: calculoRecibo.valorTerco,
      valorAbono: calculoRecibo.valorAbono,
      valorAdiantamento13: calculoRecibo.valorAdiantamento13,
      valorTotalBruto: calculoRecibo.valorTotalBruto,
      descontoInss: calculoRecibo.descontoInss,
      descontoIrrf: calculoRecibo.descontoIrrf,
      outrosDescontos: calculoRecibo.outrosDescontos,
      valorLiquido: calculoRecibo.valorLiquido,
      status:
        existente?.status === 'Cancelada'
          ? 'Programada'
          : getStatusEfetivoFerias(
              {
                id: 'tmp',
                colaboradorId: formColab.id,
                periodoAquisitivoInicio: formPeriodoInicio,
                periodoAquisitivoFim: formPeriodoFim,
                dataInicio: formDataInicio,
                dataFim: formDataFim,
                diasGozo: formDiasGozo,
                parcelaNumero: 1,
                abonoPecuniario: formAbono,
                diasAbono: diasAbonoFinal,
                adiantar13: formAdiantar13,
                valorFerias: 0,
                valorTerco: 0,
                valorAbono: 0,
                valorAdiantamento13: 0,
                valorTotalBruto: 0,
                descontoInss: 0,
                descontoIrrf: 0,
                outrosDescontos: 0,
                valorLiquido: 0,
                status: 'Programada',
                criadoEm: agoraIso,
                atualizadoEm: agoraIso,
              },
              hojeStr
            ),
      observacoes: formObservacoes.trim() || undefined,
      programadoPor: colaboradorAtual.nome,
      criadoEm: existente?.criadoEm || agoraIso,
      atualizadoEm: agoraIso,
    };

    const ok = await onSalvarFerias(registro, Boolean(editingId));
    setSalvando(false);

    if (!ok) {
      setErroForm('Não foi possível gravar a programação no Supabase. Verifique a tabela ferias.');
      return;
    }

    setModalAberto(false);
    setFeedbackSucesso(
      editingId
        ? `Férias de ${formColab.nome} atualizadas com sucesso.`
        : `Férias de ${formColab.nome} programadas (${formatDateBR(formDataInicio)} a ${formatDateBR(formDataFim)}).`
    );
    setTimeout(() => setFeedbackSucesso(null), 5000);
  };

  const handleCancelarFerias = async (f: FeriasProgramacao) => {
    const atualizado: FeriasProgramacao = {
      ...f,
      status: 'Cancelada',
      atualizadoEm: new Date().toISOString(),
    };
    const ok = await onSalvarFerias(atualizado, true);
    if (ok) {
      setFeedbackSucesso('Programação de férias cancelada e dias liberados no ponto.');
      setTimeout(() => setFeedbackSucesso(null), 4000);
    }
  };

  const handleExcluirFerias = async (id: string) => {
    const ok = await onRemoverFerias(id);
    if (ok) {
      setFeedbackSucesso('Registro de férias removido.');
      setTimeout(() => setFeedbackSucesso(null), 4000);
    }
  };

  const temErroClt = !validacaoInicio.valido || !validacaoFracionamento.valido;

  return (
    <div className="space-y-3 md:space-y-4">
      {/* Cabeçalho principal */}
      <section className="bg-white dark:bg-[#1C1C20] text-[#111827] dark:text-zinc-100 rounded-xl p-3.5 md:p-4 shadow-sm border border-zinc-200/80 dark:border-zinc-800 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-lg bg-[#DC2626]/10 border border-[#DC2626]/25 flex items-center justify-center shrink-0">
              <Umbrella className="w-4 h-4 text-[#DC2626]" />
            </div>
            <div className="min-w-0">
              <h1 className="text-sm md:text-base font-bold truncate">Programação de Férias</h1>
              <p className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate">
                Gestão CLT de períodos aquisitivos, fracionamento e integração automática com o ponto
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => abrirModalNova()}
            disabled={colaboradoresAtivos.length === 0}
            className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#DC2626] hover:bg-red-700 text-white text-xs font-bold shadow-xs transition-colors cursor-pointer disabled:opacity-50 shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>Programar Férias</span>
          </button>
        </div>

        {feedbackSucesso && (
          <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900 text-emerald-700 dark:text-emerald-300 text-xs">
            <span className="flex items-center gap-1.5 font-medium">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              {feedbackSucesso}
            </span>
            <button
              type="button"
              onClick={() => setFeedbackSucesso(null)}
              className="p-0.5 rounded hover:bg-emerald-100 dark:hover:bg-emerald-900 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* 3 Cartões de Resumo / Alertas CLT */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
          {/* Em Férias Hoje */}
          <div className="rounded-xl p-3 bg-zinc-50 dark:bg-zinc-900/90 border border-zinc-200/80 dark:border-zinc-800">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                Em Férias Hoje
              </span>
              <Plane className="w-4 h-4 text-[#DC2626]" />
            </div>
            <div className="mt-1.5 flex items-baseline gap-2">
              <span className="text-xl font-black font-mono tabular-nums text-[#111827] dark:text-white">
                {resumoKpis.emFeriasHoje.length}
              </span>
              <span className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate">
                {resumoKpis.emFeriasHoje.length === 0
                  ? 'Equipe completa em atividade'
                  : resumoKpis.emFeriasHoje.map((s) => s.colaborador.nome.split(' ')[0]).join(', ')}
              </span>
            </div>
          </div>

          {/* Férias Programadas (Próximos 60 dias) */}
          <div className="rounded-xl p-3 bg-zinc-50 dark:bg-zinc-900/90 border border-zinc-200/80 dark:border-zinc-800">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                Programadas (Próx. 60 dias)
              </span>
              <CalendarCheck2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            </div>
            <div className="mt-1.5 flex items-baseline gap-2">
              <span className="text-xl font-black font-mono tabular-nums text-[#111827] dark:text-white">
                {resumoKpis.programadas60dCount}
              </span>
              <span className="text-[11px] text-zinc-500 dark:text-zinc-400">
                período(s) confirmado(s)
              </span>
            </div>
          </div>

          {/* Alertas de Vencimento CLT */}
          <div
            className={`rounded-xl p-3 border ${
              resumoKpis.criticosClt > 0
                ? 'bg-red-50 dark:bg-red-950/30 border-red-200 dark:border-red-900/80'
                : resumoKpis.alertasCltCount > 0
                  ? 'bg-amber-50 dark:bg-amber-950/30 border-amber-200 dark:border-amber-900/80'
                  : 'bg-zinc-50 dark:bg-zinc-900/90 border-zinc-200/80 dark:border-zinc-800'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-600 dark:text-zinc-300">
                Alertas de Vencimento CLT
              </span>
              <AlertTriangle
                className={`w-4 h-4 ${
                  resumoKpis.criticosClt > 0
                    ? 'text-[#DC2626]'
                    : resumoKpis.alertasCltCount > 0
                      ? 'text-amber-600 dark:text-amber-400'
                      : 'text-emerald-600'
                }`}
              />
            </div>
            <div className="mt-1.5 flex items-baseline gap-2">
              <span
                className={`text-xl font-black font-mono tabular-nums ${
                  resumoKpis.criticosClt > 0
                    ? 'text-[#DC2626]'
                    : resumoKpis.alertasCltCount > 0
                      ? 'text-amber-700 dark:text-amber-400'
                      : 'text-[#111827] dark:text-white'
                }`}
              >
                {resumoKpis.alertasCltCount}
              </span>
              <span className="text-[11px] text-zinc-600 dark:text-zinc-300 truncate">
                {resumoKpis.alertasCltCount === 0
                  ? 'Nenhum vencimento pendente (Art. 137)'
                  : '+11 meses sem férias agendadas'}
              </span>
            </div>
          </div>
        </div>

        {/* Filtros */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <div className="flex gap-1 bg-zinc-100 dark:bg-zinc-900 p-1 rounded-lg">
            {(['Todas', 'Recife', 'Jaboatão'] as const).map((u) => (
              <button
                key={u}
                type="button"
                onClick={() => setFiltroLotacao(u)}
                className={`px-2.5 py-1 text-[11px] font-semibold rounded-md cursor-pointer ${
                  filtroLotacao === u
                    ? 'bg-white dark:bg-zinc-800 text-[#111827] dark:text-white shadow-xs'
                    : 'text-zinc-500 dark:text-zinc-400'
                }`}
              >
                {u}
              </button>
            ))}
          </div>

          <div className="flex gap-1 bg-zinc-100 dark:bg-zinc-900 p-1 rounded-lg">
            <button
              type="button"
              onClick={() => setFiltroAlerta('Todos')}
              className={`px-2.5 py-1 text-[11px] font-semibold rounded-md cursor-pointer ${
                filtroAlerta === 'Todos'
                  ? 'bg-white dark:bg-zinc-800 text-[#111827] dark:text-white shadow-xs'
                  : 'text-zinc-500 dark:text-zinc-400'
              }`}
            >
              Todos ({colaboradoresAtivos.length})
            </button>
            <button
              type="button"
              onClick={() => setFiltroAlerta('Alertas')}
              className={`px-2.5 py-1 text-[11px] font-semibold rounded-md cursor-pointer ${
                filtroAlerta === 'Alertas'
                  ? 'bg-[#DC2626] text-white shadow-xs'
                  : 'text-zinc-500 dark:text-zinc-400'
              }`}
            >
              Apenas Alertas ({resumoKpis.alertasCltCount})
            </button>
          </div>
        </div>
      </section>

      {/* Tabela de Controle por Colaborador */}
      <section className="bg-white dark:bg-[#1C1C20] text-[#111827] dark:text-zinc-100 rounded-xl p-3.5 md:p-4 shadow-sm border border-zinc-200/80 dark:border-zinc-800 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <CalendarRange className="w-4 h-4 text-[#DC2626]" />
            <h2 className="text-xs font-bold uppercase tracking-wider text-zinc-600 dark:text-zinc-300">
              Controle de Períodos Aquisitivos por Colaborador
            </h2>
          </div>
          <span className="text-[11px] text-zinc-500 dark:text-zinc-400">
            Padrão CLT: 30 dias/ciclo
          </span>
        </div>

        {situacoesFiltradas.length === 0 ? (
          <p className="text-xs text-zinc-500 dark:text-zinc-400 py-3">
            Nenhum colaborador encontrado para os filtros aplicados.
          </p>
        ) : (
          <>
            {/* Mobile Cards */}
            <div className="divide-y divide-zinc-100 dark:divide-zinc-800 md:hidden">
              {situacoesFiltradas.map((sit) => {
                const { colaborador: c, periodoAtual, alertaClt, alertaTexto, emFeriasHoje, proximaFerias } = sit;
                const prox = emFeriasHoje || proximaFerias;
                const proxStatus = prox ? getStatusEfetivoFerias(prox, hojeStr) : null;
                return (
                  <div key={c.id} className="py-3 first:pt-1 last:pb-1 space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <ColaboradorAvatar nome={c.nome} fotoUrl={c.fotoUrl} size="sm" />
                        <div className="min-w-0">
                          <div className="text-xs font-bold truncate">{c.nome}</div>
                          <div className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate">
                            {c.funcao} · {c.lotacao} · Adm: {formatDateBR(c.dataAdmissao)}
                          </div>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => abrirModalNova(c)}
                        className="px-2 py-1 rounded-lg bg-[#DC2626] text-white text-[11px] font-semibold inline-flex items-center gap-1 shrink-0 cursor-pointer"
                      >
                        <CalendarPlus className="w-3 h-3" />
                        <span>Programar</span>
                      </button>
                    </div>

                    <div className="grid grid-cols-2 gap-2 text-[11px] bg-zinc-50 dark:bg-zinc-900 rounded-lg p-2 border border-zinc-200/60 dark:border-zinc-800">
                      <div>
                        <div className="text-zinc-500 dark:text-zinc-400">Período Aquisitivo</div>
                        <div className="font-mono tabular-nums font-semibold">
                          {formatDateBR(periodoAtual.inicio)} a {formatDateBR(periodoAtual.fim)}
                        </div>
                      </div>
                      <div>
                        <div className="text-zinc-500 dark:text-zinc-400">Saldo de Direito</div>
                        <div className="font-mono tabular-nums font-bold">
                          {periodoAtual.saldoDisponivel}d{' '}
                          <span className="font-normal text-zinc-400">de 30d</span>
                        </div>
                      </div>
                    </div>

                    {alertaClt !== 'ok' && (
                      <div
                        className={`text-[11px] font-semibold px-2 py-1 rounded-md flex items-center gap-1.5 ${
                          alertaClt === 'critico'
                            ? 'bg-red-100 dark:bg-red-950/60 text-[#DC2626] dark:text-red-400'
                            : 'bg-amber-100 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300'
                        }`}
                      >
                        <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                        <span>{alertaTexto}</span>
                      </div>
                    )}

                    <div className="text-[11px] flex items-center justify-between gap-2">
                      <span className="text-zinc-500 dark:text-zinc-400">Próximas Férias:</span>
                      {prox && proxStatus ? (
                        <span className="font-mono tabular-nums font-semibold">
                          {formatDateBR(prox.dataInicio)} a {formatDateBR(prox.dataFim)} ({prox.diasGozo}d)
                        </span>
                      ) : (
                        <span className="text-zinc-400">Sem programação</span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Desktop Table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-zinc-200 dark:border-zinc-800 text-[11px] uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                    <th className="py-2 pr-3 font-semibold">Nome</th>
                    <th className="py-2 px-2 font-semibold">Lotação</th>
                    <th className="py-2 px-2 font-semibold">Admissão</th>
                    <th className="py-2 px-2 font-semibold">Período Aquisitivo Atual</th>
                    <th className="py-2 px-2 font-semibold text-center">Dias / Saldo</th>
                    <th className="py-2 px-2 font-semibold">Próximas Férias</th>
                    <th className="py-2 pl-2 font-semibold text-right">Ação</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
                  {situacoesFiltradas.map((sit) => {
                    const { colaborador: c, periodoAtual, alertaClt, alertaTexto, emFeriasHoje, proximaFerias } = sit;
                    const prox = emFeriasHoje || proximaFerias;
                    const proxStatus = prox ? getStatusEfetivoFerias(prox, hojeStr) : null;
                    return (
                      <tr key={c.id} className="hover:bg-zinc-50/70 dark:hover:bg-zinc-900/50">
                        <td className="py-2.5 pr-3">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <ColaboradorAvatar nome={c.nome} fotoUrl={c.fotoUrl} size="sm" />
                            <div className="min-w-0">
                              <div className="font-bold text-[#111827] dark:text-white truncate">
                                {c.nome}
                              </div>
                              <div className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate">
                                {c.funcao}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="py-2.5 px-2 whitespace-nowrap">{c.lotacao}</td>
                        <td className="py-2.5 px-2 font-mono tabular-nums whitespace-nowrap">
                          {formatDateBR(c.dataAdmissao)}
                        </td>
                        <td className="py-2.5 px-2">
                          <div className="font-mono tabular-nums font-medium whitespace-nowrap">
                            {formatDateBR(periodoAtual.inicio)} a {formatDateBR(periodoAtual.fim)}
                          </div>
                          {alertaClt !== 'ok' ? (
                            <div
                              className={`mt-1 inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-bold ${
                                alertaClt === 'critico'
                                  ? 'bg-red-100 dark:bg-red-950/60 text-[#DC2626] dark:text-red-400'
                                  : 'bg-amber-100 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300'
                              }`}
                            >
                              <AlertTriangle className="w-3 h-3 shrink-0" />
                              <span>{alertaTexto}</span>
                            </div>
                          ) : (
                            <div className="text-[10px] text-zinc-400">
                              Concessivo até {formatDateBR(periodoAtual.dataLimiteConcessao)}
                            </div>
                          )}
                        </td>
                        <td className="py-2.5 px-2 text-center font-mono tabular-nums whitespace-nowrap">
                          <span className="font-bold text-[#111827] dark:text-white">
                            {periodoAtual.saldoDisponivel}d
                          </span>
                          <span className="text-zinc-400"> / 30d</span>
                          {periodoAtual.parcelasUsadas > 0 && (
                            <div className="text-[10px] text-zinc-500">
                              {periodoAtual.parcelasUsadas}/3 parcela(s)
                            </div>
                          )}
                        </td>
                        <td className="py-2.5 px-2">
                          {prox && proxStatus ? (
                            <div className="space-y-0.5">
                              <div className="font-mono tabular-nums font-semibold whitespace-nowrap">
                                {formatDateBR(prox.dataInicio)} a {formatDateBR(prox.dataFim)}
                              </div>
                              <div className="flex items-center gap-1.5">
                                <span
                                  className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${STATUS_BADGE[proxStatus].cls}`}
                                >
                                  {proxStatus}
                                </span>
                                <span className="text-[10px] text-zinc-500">
                                  {prox.diasGozo}d gozo{prox.abonoPecuniario ? ` + ${prox.diasAbono}d abono` : ''}
                                </span>
                              </div>
                            </div>
                          ) : (
                            <span className="text-zinc-400 text-[11px]">Sem programação</span>
                          )}
                        </td>
                        <td className="py-2.5 pl-2 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => abrirModalNova(c)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-zinc-100 dark:bg-zinc-800 hover:bg-[#DC2626] hover:text-white text-[11px] font-semibold transition-colors cursor-pointer"
                          >
                            <Plus className="w-3.5 h-3.5" />
                            <span>Programar</span>
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </>
        )}
      </section>

      {/* Histórico e Agenda de Férias Lançadas */}
      <section className="bg-white dark:bg-[#1C1C20] text-[#111827] dark:text-zinc-100 rounded-xl p-3.5 md:p-4 shadow-sm border border-zinc-200/80 dark:border-zinc-800 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Clock className="w-4 h-4 text-[#DC2626]" />
            <h2 className="text-xs font-bold uppercase tracking-wider text-zinc-600 dark:text-zinc-300">
              Férias Programadas & Histórico
            </h2>
          </div>

          <div className="flex flex-wrap gap-1 bg-zinc-100 dark:bg-zinc-900 p-1 rounded-lg">
            {(['Todos', 'Em Gozo', 'Programada', 'Concluída', 'Cancelada'] as const).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setFiltroStatusLista(st)}
                className={`px-2 py-0.5 text-[11px] font-semibold rounded-md cursor-pointer ${
                  filtroStatusLista === st
                    ? 'bg-white dark:bg-zinc-800 text-[#111827] dark:text-white shadow-xs'
                    : 'text-zinc-500 dark:text-zinc-400'
                }`}
              >
                {st}
              </button>
            ))}
          </div>
        </div>

        {listaFeriasOrdenada.length === 0 ? (
          <p className="text-xs text-zinc-500 dark:text-zinc-400 py-3">
            Nenhuma programação de férias registrada para o filtro selecionado.
          </p>
        ) : (
          <div className="divide-y divide-zinc-100 dark:divide-zinc-800">
            {listaFeriasOrdenada.map(({ registro: f, statusEfetivo, colab }) => (
              <div
                key={f.id}
                className="py-2.5 first:pt-1 last:pb-1 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-xs"
              >
                <div className="min-w-0 flex items-start gap-2.5">
                  <ColaboradorAvatar
                    nome={colab?.nome || 'Colaborador'}
                    fotoUrl={colab?.fotoUrl}
                    size="sm"
                    className="mt-0.5"
                  />
                  <div className="min-w-0 space-y-0.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-bold text-[#111827] dark:text-white">
                      {colab?.nome || 'Colaborador'}
                    </span>
                    <span
                      className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${STATUS_BADGE[statusEfetivo].cls}`}
                    >
                      {statusEfetivo}
                    </span>
                    <span className="text-[11px] font-mono tabular-nums text-zinc-500 dark:text-zinc-400">
                      {f.parcelaNumero}ª parcela · {f.diasGozo}d
                    </span>
                  </div>

                  <div className="text-[11px] text-zinc-500 dark:text-zinc-400 flex flex-wrap gap-x-2 gap-y-0.5">
                    <span className="font-mono tabular-nums text-[#111827] dark:text-zinc-200 font-semibold">
                      Gozo: {formatDateBR(f.dataInicio)} a {formatDateBR(f.dataFim)}
                    </span>
                    <span>·</span>
                    <span>
                      Aquisitivo: {formatDateBR(f.periodoAquisitivoInicio)} a{' '}
                      {formatDateBR(f.periodoAquisitivoFim)}
                    </span>
                    {f.abonoPecuniario && (
                      <>
                        <span>·</span>
                        <span className="text-emerald-600 dark:text-emerald-400 font-semibold">
                          Abono {f.diasAbono}d
                        </span>
                      </>
                    )}
                    {f.adiantar13 && (
                      <>
                        <span>·</span>
                        <span className="text-sky-600 dark:text-sky-400 font-semibold">
                          +50% 13º
                        </span>
                      </>
                    )}
                  </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between sm:justify-end gap-2.5 shrink-0">
                  <div className="text-left sm:text-right">
                    <div className="text-[10px] text-zinc-400">
                      Bruto {formatBRL(f.valorTotalBruto)} · Desc.{' '}
                      {formatBRL((f.descontoInss || 0) + (f.descontoIrrf || 0) + (f.outrosDescontos || 0))}
                    </div>
                    <div className="font-mono tabular-nums font-bold text-[#DC2626]">
                      Líquido: {formatBRL(f.valorLiquido > 0 ? f.valorLiquido : f.valorTotalBruto)}
                    </div>
                  </div>

                  <div className="flex items-center gap-1">
                    {colab && (
                      <button
                        type="button"
                        onClick={() =>
                          gerarReciboFeriasPDF({
                            ferias: f,
                            colaborador: colab,
                            unidadeAtiva,
                            config,
                          })
                        }
                        title="Baixar Recibo de Férias (PDF)"
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#DC2626] hover:bg-red-700 text-white text-[11px] font-bold cursor-pointer transition-colors"
                      >
                        <Download className="w-3.5 h-3.5 shrink-0" />
                        <span className="hidden sm:inline">Baixar Recibo de Férias (PDF)</span>
                        <span className="sm:hidden">PDF</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => abrirModalEdicao(f)}
                      title="Editar férias"
                      className="p-1.5 rounded-lg bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 text-zinc-700 dark:text-zinc-200 cursor-pointer"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                    </button>
                    {f.status !== 'Cancelada' && (
                      <button
                        type="button"
                        onClick={() => void handleCancelarFerias(f)}
                        title="Cancelar programação"
                        className="p-1.5 rounded-lg bg-amber-50 dark:bg-amber-950/50 hover:bg-amber-100 text-amber-700 dark:text-amber-400 cursor-pointer"
                      >
                        <XCircle className="w-3.5 h-3.5" />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => void handleExcluirFerias(f.id)}
                      title="Excluir registro"
                      className="p-1.5 rounded-lg bg-red-50 dark:bg-red-950/40 hover:bg-red-100 text-[#DC2626] dark:text-red-400 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Modal "+ Programar Férias" */}
      {modalAberto && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-3 no-print"
          onClick={() => setModalAberto(false)}
        >
          <div
            className="w-full max-w-[540px] max-h-[90vh] overflow-y-auto rounded-xl bg-white dark:bg-[#1C1C20] text-[#111827] dark:text-zinc-100 p-4 shadow-2xl border border-zinc-200 dark:border-zinc-800 space-y-3"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2 pb-2 border-b border-zinc-100 dark:border-zinc-800">
              <div className="flex items-center gap-2 min-w-0">
                <CalendarPlus className="w-4 h-4 text-[#DC2626] shrink-0" />
                <h3 className="text-sm font-bold truncate">
                  {editingId ? 'Editar Programação de Férias' : 'Programar Férias (CLT)'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setModalAberto(false)}
                className="p-1 rounded-lg hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
                aria-label="Fechar"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmitModal} className="space-y-3 text-xs">
              {/* Seletor de Colaborador */}
              <div>
                <label className="block text-[11px] font-semibold text-zinc-600 dark:text-zinc-300 mb-1">
                  Colaborador
                </label>
                <select
                  value={formColabId}
                  onChange={(e) => handleChangeColabModal(e.target.value)}
                  disabled={Boolean(editingId)}
                  className="w-full px-2.5 py-2 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-900 font-medium focus:outline-none focus:border-[#DC2626] disabled:opacity-60"
                >
                  {colaboradoresAtivos.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.nome} ({c.funcao} · {c.lotacao})
                    </option>
                  ))}
                </select>
              </div>

              {/* Período Aquisitivo (preenchido automaticamente) */}
              {formSituacao && (
                <div className="rounded-lg bg-zinc-50 dark:bg-zinc-900 border border-zinc-200/80 dark:border-zinc-800 p-2.5 space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold text-zinc-500 dark:text-zinc-400">
                      Período Aquisitivo (Auto)
                    </span>
                    <span className="text-[11px] font-mono tabular-nums font-bold text-[#111827] dark:text-white">
                      Saldo: {formSituacao.periodoAtual.saldoDisponivel}d · Parcela{' '}
                      {validacaoFracionamento.parcelaNumero}/3
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-[10px] text-zinc-500 mb-0.5">Início Ciclo</label>
                      <input
                        type="date"
                        value={formPeriodoInicio}
                        onChange={(e) => setFormPeriodoInicio(e.target.value)}
                        className="w-full px-2 py-1 rounded border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 font-mono text-[11px]"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] text-zinc-500 mb-0.5">Fim Ciclo</label>
                      <input
                        type="date"
                        value={formPeriodoFim}
                        onChange={(e) => setFormPeriodoFim(e.target.value)}
                        className="w-full px-2 py-1 rounded border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 font-mono text-[11px]"
                      />
                    </div>
                  </div>
                </div>
              )}

              {/* Datas e Dias de Gozo */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <div>
                  <label className="block text-[11px] font-semibold text-zinc-600 dark:text-zinc-300 mb-1">
                    Data de Início
                  </label>
                  <input
                    type="date"
                    value={formDataInicio}
                    onChange={(e) => handleChangeDataInicio(e.target.value)}
                    required
                    className="w-full px-2.5 py-1.5 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-900 font-mono focus:outline-none focus:border-[#DC2626]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-zinc-600 dark:text-zinc-300 mb-1">
                    Dias de Gozo (CLT)
                  </label>
                  <input
                    type="number"
                    min={5}
                    max={30}
                    value={formDiasGozo}
                    onChange={(e) => handleChangeDiasGozo(Number(e.target.value))}
                    required
                    className="w-full px-2.5 py-1.5 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-900 font-mono font-bold focus:outline-none focus:border-[#DC2626]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-zinc-600 dark:text-zinc-300 mb-1">
                    Data de Fim
                  </label>
                  <input
                    type="date"
                    value={formDataFim}
                    onChange={(e) => handleChangeDataFim(e.target.value)}
                    required
                    className="w-full px-2.5 py-1.5 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-900 font-mono focus:outline-none focus:border-[#DC2626]"
                  />
                </div>
              </div>

              {/* Regras CLT (feedback instantâneo) */}
              {(!validacaoInicio.valido || !validacaoFracionamento.valido) && (
                <div className="rounded-lg bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 p-2.5 text-[11px] text-[#DC2626] dark:text-red-300 space-y-1">
                  {!validacaoInicio.valido && validacaoInicio.motivo && (
                    <div className="flex items-start gap-1.5 font-semibold">
                      <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                      <span>{validacaoInicio.motivo}</span>
                    </div>
                  )}
                  {validacaoFracionamento.erros.map((err, idx) => (
                    <div key={idx} className="flex items-start gap-1.5 font-semibold">
                      <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                      <span>{err}</span>
                    </div>
                  ))}
                </div>
              )}

              {!temErroClt && (
                <div className="flex items-center gap-1.5 text-[11px] text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900/70 rounded-lg px-2.5 py-1.5">
                  <Info className="w-3.5 h-3.5 shrink-0" />
                  <span>
                    Início válido pela CLT (Art. 134 §1º e §3º): retorno previsto em{' '}
                    <strong>{formatDateBR(addDaysStr(formDataFim, 1))}</strong>.
                  </span>
                </div>
              )}

              {/* Abono Pecuniário e Adiantamento 13º */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <div className="rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900 p-2.5 space-y-2">
                  <label className="flex items-center gap-2 cursor-pointer font-semibold">
                    <input
                      type="checkbox"
                      checked={formAbono}
                      onChange={(e) => handleToggleAbono(e.target.checked)}
                      className="accent-[#DC2626] w-4 h-4"
                    />
                    <span>Abono Pecuniário (Venda 1/3)</span>
                  </label>
                  {formAbono && (
                    <div className="flex items-center justify-between gap-2 pl-6">
                      <span className="text-[11px] text-zinc-500 dark:text-zinc-400">
                        Dias vendidos (máx. 10d):
                      </span>
                      <input
                        type="number"
                        min={1}
                        max={10}
                        value={formDiasAbono}
                        onChange={(e) =>
                          setFormDiasAbono(Math.max(1, Math.min(10, Number(e.target.value) || 1)))
                        }
                        className="w-16 px-2 py-1 rounded border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 font-mono text-center font-bold"
                      />
                    </div>
                  )}
                </div>

                <div className="rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900 p-2.5 flex items-center">
                  <label className="flex items-center gap-2 cursor-pointer font-semibold">
                    <input
                      type="checkbox"
                      checked={formAdiantar13}
                      onChange={(e) => setFormAdiantar13(e.target.checked)}
                      className="accent-[#DC2626] w-4 h-4"
                    />
                    <span>Adiantar 50% do 13º Salário</span>
                  </label>
                </div>
              </div>

              {/* Observações */}
              <div>
                <label className="block text-[11px] font-semibold text-zinc-600 dark:text-zinc-300 mb-1">
                  Observações (opcional)
                </label>
                <input
                  type="text"
                  value={formObservacoes}
                  onChange={(e) => setFormObservacoes(e.target.value)}
                  placeholder="Ex.: Férias fracionadas conforme acordo individual"
                  className="w-full px-2.5 py-1.5 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-900 focus:outline-none focus:border-[#DC2626]"
                />
              </div>

              {/* Secção DESCONTOS LEGAIS (INSS 2026, IRRF 2026 e Outros) */}
              <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900/90 p-3 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-700 dark:text-zinc-200">
                      DESCONTOS LEGAIS (EDITÁVEIS)
                    </span>
                    <p className="text-[10px] text-zinc-500 dark:text-zinc-400">
                      Base INSS: {formatBRL(calculoRecibo.baseInss)} · Base IRRF:{' '}
                      {formatBRL(calculoRecibo.baseIrrf)} (sem abono/13º)
                    </p>
                  </div>
                  {(inssEditadoManual || irrfEditadoManual) && (
                    <button
                      type="button"
                      onClick={() => {
                        setInssEditadoManual(false);
                        setIrrfEditadoManual(false);
                      }}
                      className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-white dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 text-[10px] font-semibold text-zinc-700 dark:text-zinc-200 hover:border-[#DC2626] cursor-pointer shrink-0"
                    >
                      <RotateCcw className="w-3 h-3" />
                      <span>Recalcular 2026</span>
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <div>
                    <label className="block text-[10px] font-semibold text-zinc-600 dark:text-zinc-300 mb-1">
                      INSS s/ Férias (2026)
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      min={0}
                      value={calculoRecibo.descontoInss}
                      onChange={(e) => {
                        setInssEditadoManual(true);
                        setFormDescontoInss(Math.max(0, Number(e.target.value) || 0));
                      }}
                      className="w-full px-2.5 py-1.5 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 font-mono tabular-nums text-xs font-semibold focus:outline-none focus:border-[#DC2626]"
                    />
                    <span className="block mt-0.5 text-[10px] text-zinc-400 font-mono">
                      Auto: {formatBRL(calculoRecibo.descontoInssSugerido)}
                    </span>
                  </div>

                  <div>
                    <label className="block text-[10px] font-semibold text-zinc-600 dark:text-zinc-300 mb-1">
                      IRRF s/ Férias (2026)
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      min={0}
                      value={calculoRecibo.descontoIrrf}
                      onChange={(e) => {
                        setIrrfEditadoManual(true);
                        setFormDescontoIrrf(Math.max(0, Number(e.target.value) || 0));
                      }}
                      className="w-full px-2.5 py-1.5 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 font-mono tabular-nums text-xs font-semibold focus:outline-none focus:border-[#DC2626]"
                    />
                    <span className="block mt-0.5 text-[10px] text-zinc-400 font-mono">
                      Auto: {formatBRL(calculoRecibo.descontoIrrfSugerido)}
                    </span>
                  </div>

                  <div>
                    <label className="block text-[10px] font-semibold text-zinc-600 dark:text-zinc-300 mb-1">
                      Outros Descontos (Opcional)
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      min={0}
                      value={formOutrosDescontos}
                      onChange={(e) =>
                        setFormOutrosDescontos(Math.max(0, Number(e.target.value) || 0))
                      }
                      className="w-full px-2.5 py-1.5 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 font-mono tabular-nums text-xs font-semibold focus:outline-none focus:border-[#DC2626]"
                    />
                    <span className="block mt-0.5 text-[10px] text-zinc-400">
                      Vales / adiantamentos
                    </span>
                  </div>
                </div>
              </div>

              {/* Prévia Completa do Recibo de Férias (Bruto, Descontos e Líquido) */}
              <div className="rounded-xl bg-[#09090B] text-zinc-100 p-3 border border-zinc-800 space-y-1.5">
                <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-zinc-800">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-300">
                    Resumo Financeiro do Recibo de Férias
                  </span>
                  <span className="text-[11px] font-mono text-zinc-400">
                    Base: {formatBRL(calculoRecibo.salarioBase)}
                  </span>
                </div>

                <div className="flex justify-between text-[11px]">
                  <span className="text-zinc-400">Valor Férias ({formDiasGozo} dias)</span>
                  <span className="font-mono tabular-nums font-semibold">
                    {formatBRL(calculoRecibo.valorFerias)}
                  </span>
                </div>
                <div className="flex justify-between text-[11px]">
                  <span className="text-zinc-400">1/3 Constitucional (Art. 7º XVII CF)</span>
                  <span className="font-mono tabular-nums font-semibold">
                    {formatBRL(calculoRecibo.valorTerco)}
                  </span>
                </div>
                {formAbono && (
                  <div className="flex justify-between text-[11px]">
                    <span className="text-emerald-400">
                      Abono Pecuniário ({formDiasAbono}d + 1/3)
                    </span>
                    <span className="font-mono tabular-nums font-semibold text-emerald-400">
                      {formatBRL(calculoRecibo.valorAbono)}
                    </span>
                  </div>
                )}
                {formAdiantar13 && (
                  <div className="flex justify-between text-[11px]">
                    <span className="text-sky-400">Adiantamento 50% do 13º Salário</span>
                    <span className="font-mono tabular-nums font-semibold text-sky-400">
                      {formatBRL(calculoRecibo.valorAdiantamento13)}
                    </span>
                  </div>
                )}

                <div className="pt-1.5 border-t border-zinc-800 space-y-1">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="text-zinc-300 font-semibold">Total Bruto</span>
                    <span className="font-mono tabular-nums font-bold text-white">
                      {formatBRL(calculoRecibo.valorTotalBruto)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="text-amber-400">
                      Total de Descontos (INSS + IRRF + Outros)
                    </span>
                    <span className="font-mono tabular-nums font-semibold text-amber-400">
                      - {formatBRL(calculoRecibo.totalDescontos)}
                    </span>
                  </div>
                </div>

                <div className="pt-1.5 border-t border-zinc-800 flex items-center justify-between">
                  <span className="font-bold text-xs text-white">
                    Valor Líquido das Férias a Pagar
                  </span>
                  <span className="font-mono tabular-nums text-base font-black text-[#DC2626]">
                    {formatBRL(calculoRecibo.valorLiquido)}
                  </span>
                </div>
              </div>

              {erroForm && (
                <div className="text-[11px] font-semibold text-[#DC2626] bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 rounded-lg px-2.5 py-2">
                  {erroForm}
                </div>
              )}

              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setModalAberto(false)}
                  className="px-3 py-2 rounded-lg border border-zinc-200 dark:border-zinc-700 text-xs font-semibold hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={salvando || temErroClt}
                  className="px-4 py-2 rounded-lg bg-[#DC2626] hover:bg-red-700 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
                >
                  {salvando ? 'Salvando...' : editingId ? 'Salvar Alterações' : 'Confirmar Férias'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
