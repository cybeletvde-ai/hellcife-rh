import {
  Colaborador,
  Feriado,
  FeriasProgramacao,
  StatusFerias,
  Unidade,
} from '../types/rh';
import {
  calcularINSS2026,
  calcularIRRF2026,
  formatDateBR,
  isFeriadoParaUnidade,
} from './cltCalculations';

/**
 * Converte YYYY-MM-DD para Date UTC ao meio-dia (evita desvios de fuso horário).
 */
export function parseUtcDate(yyyyMmDd: string): Date | null {
  const parts = yyyyMmDd.split('-').map((n) => parseInt(n, 10));
  if (parts.length !== 3 || parts.some((n) => !Number.isFinite(n))) return null;
  const [y, m, d] = parts;
  if (!y || !m || !d) return null;
  return new Date(Date.UTC(y, m - 1, d, 12, 0, 0));
}

export function formatUtcDate(dt: Date): string {
  return dt.toISOString().slice(0, 10);
}

export function addDaysStr(yyyyMmDd: string, days: number): string {
  const dt = parseUtcDate(yyyyMmDd);
  if (!dt) return yyyyMmDd;
  dt.setUTCDate(dt.getUTCDate() + days);
  return formatUtcDate(dt);
}

export function addYearsStr(yyyyMmDd: string, years: number): string {
  const parts = yyyyMmDd.split('-').map((n) => parseInt(n, 10));
  if (parts.length !== 3 || parts.some((n) => !Number.isFinite(n))) return yyyyMmDd;
  const [y, m, d] = parts;
  const targetYear = y + years;
  // Trata 29/02 em ano não bissexto ajustando para 28/02
  const maxDay = new Date(Date.UTC(targetYear, m, 0, 12, 0, 0)).getUTCDate();
  const safeDay = Math.min(d, maxDay);
  return `${String(targetYear).padStart(4, '0')}-${String(m).padStart(2, '0')}-${String(safeDay).padStart(2, '0')}`;
}

export function diffDaysInclusive(dataInicio: string, dataFim: string): number {
  const d1 = parseUtcDate(dataInicio);
  const d2 = parseUtcDate(dataFim);
  if (!d1 || !d2) return 0;
  const diff = Math.round((d2.getTime() - d1.getTime()) / 86400000) + 1;
  return diff;
}

export function getDayOfWeekUtc(yyyyMmDd: string): number {
  const dt = parseUtcDate(yyyyMmDd);
  return dt ? dt.getUTCDay() : 1;
}

/**
 * Calcula meses completos decorridos entre inicioStr e fimStr.
 */
export function monthsBetweenStr(inicioStr: string, fimStr: string): number {
  const a = parseUtcDate(inicioStr);
  const b = parseUtcDate(fimStr);
  if (!a || !b || b < a) return 0;
  let months = (b.getUTCFullYear() - a.getUTCFullYear()) * 12 + (b.getUTCMonth() - a.getUTCMonth());
  if (b.getUTCDate() < a.getUTCDate()) {
    months -= 1;
  }
  return Math.max(0, months);
}

/**
 * Determina o status efetivo em tempo real para uma programação de férias
 * (preservando 'Cancelada' quando cancelada pelo RH).
 */
export function getStatusEfetivoFerias(
  f: FeriasProgramacao,
  hojeStr: string
): StatusFerias {
  if (f.status === 'Cancelada') return 'Cancelada';
  if (hojeStr >= f.dataInicio && hojeStr <= f.dataFim) return 'Em Gozo';
  if (hojeStr > f.dataFim) return 'Concluída';
  return 'Programada';
}

export function findFeriasAtivaNaData(
  ferias: FeriasProgramacao[],
  colaboradorId: string,
  dataStr: string
): FeriasProgramacao | undefined {
  return ferias.find(
    (f) =>
      f.colaboradorId === colaboradorId &&
      f.status !== 'Cancelada' &&
      dataStr >= f.dataInicio &&
      dataStr <= f.dataFim
  );
}

export interface PeriodoAquisitivoInfo {
  inicio: string;
  fim: string;
  dataLimiteConcessao: string; // fim + 1 ano (CLT art. 134 / 137)
  diasUtilizados: number;
  saldoDisponivel: number;
  parcelasUsadas: number;
}

export interface SituacaoFeriasColaborador {
  colaborador: Colaborador;
  periodoAtual: PeriodoAquisitivoInfo;
  mesesDesdeAdmissao: number;
  mesesNoPeriodoAtual: number;
  emFeriasHoje: FeriasProgramacao | null;
  proximaFerias: FeriasProgramacao | null;
  alertaClt: 'critico' | 'atencao' | 'ok';
  alertaTexto: string;
  feriasAtivasDoPeriodo: FeriasProgramacao[];
}

/**
 * Calcula todos os períodos aquisitivos desde a admissão e retorna o período
 * pendente mais antigo (prioritário para gozo/alerta CLT) ou o ciclo em curso.
 */
export function calcularSituacaoAquisitivaColaborador(
  colab: Colaborador,
  feriasList: FeriasProgramacao[],
  hojeStr: string
): SituacaoFeriasColaborador {
  const admissao = colab.dataAdmissao || hojeStr;
  const feriasColab = feriasList
    .filter((f) => f.colaboradorId === colab.id && f.status !== 'Cancelada')
    .sort((a, b) => a.dataInicio.localeCompare(b.dataInicio));

  const ciclos: PeriodoAquisitivoInfo[] = [];
  let cursorInicio = admissao;
  let safety = 0;

  while (safety < 40) {
    safety++;
    const cursorFim = addDaysStr(addYearsStr(cursorInicio, 1), -1);
    const dataLimiteConcessao = addYearsStr(cursorFim, 1);

    const doCiclo = feriasColab.filter(
      (f) => f.periodoAquisitivoInicio === cursorInicio
    );
    const diasUtilizados = doCiclo.reduce(
      (acc, f) => acc + (Number(f.diasGozo) || 0) + (f.abonoPecuniario ? Number(f.diasAbono) || 0 : 0),
      0
    );

    ciclos.push({
      inicio: cursorInicio,
      fim: cursorFim,
      dataLimiteConcessao,
      diasUtilizados,
      saldoDisponivel: Math.max(0, 30 - diasUtilizados),
      parcelasUsadas: doCiclo.length,
    });

    const proximoInicio = addYearsStr(cursorInicio, 1);
    if (proximoInicio > hojeStr) {
      break;
    }
    cursorInicio = proximoInicio;
  }

  // Seleciona o período mais antigo com saldo > 0 (para não deixar vencer período aquisitivo anterior)
  const periodoAtual =
    ciclos.find((c) => c.saldoDisponivel > 0) || ciclos[ciclos.length - 1];

  const emFeriasHoje =
    feriasColab.find((f) => hojeStr >= f.dataInicio && hojeStr <= f.dataFim) || null;

  const proximaFerias =
    feriasColab.find((f) => f.dataInicio >= hojeStr) || null;

  const feriasAtivasDoPeriodo = feriasColab.filter(
    (f) => f.periodoAquisitivoInicio === periodoAtual.inicio
  );

  const mesesDesdeAdmissao = monthsBetweenStr(admissao, hojeStr);
  const mesesNoPeriodoAtual = monthsBetweenStr(periodoAtual.inicio, hojeStr);
  const temFeriasAgendadaNoPeriodo = feriasAtivasDoPeriodo.length > 0;

  let alertaClt: 'critico' | 'atencao' | 'ok' = 'ok';
  let alertaTexto = 'Regular';

  if (emFeriasHoje) {
    alertaClt = 'ok';
    alertaTexto = 'Em gozo de férias';
  } else if (!temFeriasAgendadaNoPeriodo && periodoAtual.saldoDisponivel > 0) {
    if (hojeStr >= periodoAtual.dataLimiteConcessao) {
      alertaClt = 'critico';
      alertaTexto = 'Art. 137 CLT: Período concessivo vencido (risco de dobra)';
    } else if (mesesNoPeriodoAtual >= 22) {
      alertaClt = 'critico';
      alertaTexto = `Art. 137 CLT: Limite em ${formatDateBR(periodoAtual.dataLimiteConcessao)} (urgente)`;
    } else if (mesesNoPeriodoAtual >= 12) {
      alertaClt = 'critico';
      alertaTexto = `Período vencido (${mesesNoPeriodoAtual}m) sem férias programadas`;
    } else if (mesesNoPeriodoAtual >= 11) {
      alertaClt = 'atencao';
      alertaTexto = '11+ meses sem programação de férias (alerta CLT)';
    }
  } else if (periodoAtual.saldoDisponivel > 0 && hojeStr >= addDaysStr(periodoAtual.dataLimiteConcessao, -60)) {
    alertaClt = 'atencao';
    alertaTexto = `Saldo de ${periodoAtual.saldoDisponivel}d vence em ${formatDateBR(periodoAtual.dataLimiteConcessao)}`;
  }

  return {
    colaborador: colab,
    periodoAtual,
    mesesDesdeAdmissao,
    mesesNoPeriodoAtual,
    emFeriasHoje,
    proximaFerias,
    alertaClt,
    alertaTexto,
    feriasAtivasDoPeriodo,
  };
}

/**
 * Verifica se um feriado se aplica à lotação do colaborador.
 */
function findFeriadoAplicavel(
  dataStr: string,
  colab: Colaborador,
  feriados: Feriado[]
): Feriado | undefined {
  const unidades: Unidade[] =
    colab.lotacao === 'Ambas' ? ['Recife', 'Jaboatão'] : [colab.lotacao];
  return feriados.find(
    (f) => f.data === dataStr && unidades.some((u) => isFeriadoParaUnidade(f, u))
  );
}

/**
 * Regra CLT Art. 134 §3º:
 * É vedado o início das férias no período de dois dias que antecede feriado ou dia de repouso semanal remunerado (domingo).
 * Ou seja, nem D (dataInicio), nem D+1, nem D+2 podem ser domingo ou feriado aplicável.
 */
export function validarInicioFeriasCLT(
  dataInicio: string,
  colab: Colaborador,
  feriados: Feriado[]
): { valido: boolean; motivo?: string } {
  if (!dataInicio) {
    return { valido: false, motivo: 'Informe a data de início das férias.' };
  }

  if (colab.dataAdmissao && dataInicio < colab.dataAdmissao) {
    return {
      valido: false,
      motivo: `A data de início não pode ser anterior à admissão (${formatDateBR(colab.dataAdmissao)}).`,
    };
  }

  const checagens: { offset: number; label: string }[] = [
    { offset: 0, label: 'próprio dia de início' },
    { offset: 1, label: '1 dia após o início' },
    { offset: 2, label: '2 dias após o início' },
  ];

  for (const chk of checagens) {
    const dtStr = addDaysStr(dataInicio, chk.offset);
    const diaSem = getDayOfWeekUtc(dtStr);
    const feriado = findFeriadoAplicavel(dtStr, colab, feriados);

    if (diaSem === 0) {
      return {
        valido: false,
        motivo: `Regra CLT (Art. 134 §3º): as férias não podem iniciar nos 2 dias que antecedem o repouso semanal/domingo (${formatDateBR(dtStr)} é domingo · ${chk.label}).`,
      };
    }
    if (feriado) {
      return {
        valido: false,
        motivo: `Regra CLT (Art. 134 §3º): as férias não podem iniciar nos 2 dias que antecedem feriado (${formatDateBR(dtStr)} · ${feriado.nome}).`,
      };
    }
  }

  return { valido: true };
}

/**
 * Regra CLT Art. 134 §1º e Art. 143:
 * - Até 3 períodos por período aquisitivo;
 * - Pelo menos um período com >= 14 dias corridos;
 * - Nenhum período inferior a 5 dias corridos;
 * - Abono pecuniário limitado a 1/3 (máximo 10 dias);
 * - Soma (diasGozo + diasAbono) <= 30 dias no mesmo período aquisitivo;
 * - Sem sobreposição de datas com outra programação não cancelada do mesmo colaborador.
 */
export function validarFracionamentoFeriasCLT(params: {
  colaboradorId: string;
  periodoAquisitivoInicio: string;
  dataInicio: string;
  dataFim: string;
  diasGozo: number;
  abonoPecuniario: boolean;
  diasAbono: number;
  feriasExistentes: FeriasProgramacao[];
  editingId?: string | null;
}): { valido: boolean; erros: string[]; parcelaNumero: number } {
  const {
    colaboradorId,
    periodoAquisitivoInicio,
    dataInicio,
    dataFim,
    diasGozo,
    abonoPecuniario,
    diasAbono,
    feriasExistentes,
    editingId,
  } = params;

  const erros: string[] = [];

  const outrasColab = feriasExistentes.filter(
    (f) => f.colaboradorId === colaboradorId && f.status !== 'Cancelada' && f.id !== editingId
  );

  // Sobreposição de datas
  const conflito = outrasColab.find(
    (f) => dataInicio <= f.dataFim && dataFim >= f.dataInicio
  );
  if (conflito) {
    erros.push(
      `Há sobreposição de datas com outra programação (${formatDateBR(conflito.dataInicio)} a ${formatDateBR(conflito.dataFim)}).`
    );
  }

  const doMesmoPeriodo = outrasColab.filter(
    (f) => f.periodoAquisitivoInicio === periodoAquisitivoInicio
  );

  const parcelaNumero = doMesmoPeriodo.length + 1;

  if (parcelaNumero > 3) {
    erros.push(
      'Regra CLT (Art. 134 §1º): o gozo de férias pode ser fracionado em no máximo 3 períodos no mesmo ciclo aquisitivo.'
    );
  }

  if (!Number.isFinite(diasGozo) || diasGozo < 5) {
    erros.push('Regra CLT (Art. 134 §1º): nenhum período de férias pode ser inferior a 5 dias corridos.');
  }

  if (diasGozo > 30) {
    erros.push('O total de dias de gozo não pode exceder 30 dias.');
  }

  const abonoEfetivo = abonoPecuniario ? Math.max(0, Math.round(diasAbono)) : 0;
  if (abonoPecuniario && (abonoEfetivo < 1 || abonoEfetivo > 10)) {
    erros.push('Regra CLT (Art. 143): o abono pecuniário deve ser entre 1 e 10 dias (até 1/3 das férias).');
  }

  const diasJaUsados = doMesmoPeriodo.reduce(
    (acc, f) => acc + (Number(f.diasGozo) || 0) + (f.abonoPecuniario ? Number(f.diasAbono) || 0 : 0),
    0
  );
  const saldoRestanteAntes = Math.max(0, 30 - diasJaUsados);
  const totalSolicitado = diasGozo + abonoEfetivo;

  if (totalSolicitado > saldoRestanteAntes) {
    erros.push(
      `Saldo insuficiente neste período aquisitivo: disponível ${saldoRestanteAntes} dia(s), solicitado ${totalSolicitado} dia(s) (gozo + abono).`
    );
  }

  // Verificar regra de pelo menos 1 período com >= 14 dias
  const jaTem14Dias = doMesmoPeriodo.some((f) => Number(f.diasGozo) >= 14);
  if (!jaTem14Dias && diasGozo < 14) {
    const saldoApos = saldoRestanteAntes - totalSolicitado;
    if (parcelaNumero >= 3 || saldoApos < 14) {
      erros.push(
        'Regra CLT (Art. 134 §1º): pelo menos um dos períodos de férias deve ter no mínimo 14 dias corridos.'
      );
    }
  }

  return {
    valido: erros.length === 0,
    erros,
    parcelaNumero,
  };
}

export interface CalculoReciboFeriasEstimado {
  salarioBase: number;
  valorDiario: number;
  valorFerias: number;
  valorTerco: number;
  abonoBase: number;
  abonoTerco: number;
  valorAbono: number;
  valorAdiantamento13: number;
  valorTotalBruto: number;
  baseInss: number;
  inssAliquotaEfetiva: number;
  descontoInssSugerido: number;
  descontoInss: number;
  baseIrrf: number;
  descontoIrrfSugerido: number;
  descontoIrrf: number;
  outrosDescontos: number;
  totalDescontos: number;
  valorLiquido: number;
}

/**
 * Calcula a prévia completa do recibo de férias (Proventos + Descontos Legais 2026 + Líquido):
 * - Valor dos dias de gozo = (Salário Base / 30) * diasGozo
 * - 1/3 Constitucional = valorFerias / 3
 * - Abono Pecuniário (se marcado) = ((Salário Base / 30) * diasAbono) + 1/3 sobre o abono (isento INSS/IRRF)
 * - Adiantamento de 50% do 13º Salário (se marcado) = Salário Base * 0,5 (sem incidência de INSS/IRRF nas férias)
 * - INSS 2026 (progressivo) sobre Valor Férias + 1/3 Constitucional
 * - IRRF 2026 sobre (Valor Férias + 1/3 Constitucional - INSS)
 */
export function calcularPrevistoReciboFerias(
  salarioBase: number,
  diasGozo: number,
  abonoPecuniario: boolean,
  diasAbono: number,
  adiantar13: boolean,
  ajustesManuais?: {
    descontoInss?: number;
    descontoIrrf?: number;
    outrosDescontos?: number;
  }
): CalculoReciboFeriasEstimado {
  const base = Math.max(0, Number(salarioBase) || 0);
  const diasG = Math.max(0, Math.min(30, Number(diasGozo) || 0));
  const diasA = abonoPecuniario ? Math.max(0, Math.min(10, Number(diasAbono) || 0)) : 0;

  const valorDiario = base / 30;
  const valorFerias = Number((valorDiario * diasG).toFixed(2));
  const valorTerco = Number((valorFerias / 3).toFixed(2));

  const abonoBase = Number((valorDiario * diasA).toFixed(2));
  const abonoTerco = Number((abonoBase / 3).toFixed(2));
  const valorAbono = Number((abonoBase + abonoTerco).toFixed(2));

  const valorAdiantamento13 = adiantar13 ? Number((base * 0.5).toFixed(2)) : 0;
  const valorTotalBruto = Number(
    (valorFerias + valorTerco + valorAbono + valorAdiantamento13).toFixed(2)
  );

  // Base INSS: apenas Férias + 1/3 Constitucional (sem Abono Pecuniário nem Adiantamento 13º)
  const baseInss = Number((valorFerias + valorTerco).toFixed(2));
  const inssCalc = calcularINSS2026(baseInss);
  const descontoInssSugerido = inssCalc.valor;
  const descontoInss =
    ajustesManuais?.descontoInss !== undefined
      ? Math.max(0, Number(ajustesManuais.descontoInss) || 0)
      : descontoInssSugerido;

  // Base IRRF: Férias + 1/3 Constitucional - INSS
  const baseIrrf = Math.max(0, Number((baseInss - descontoInss).toFixed(2)));
  const descontoIrrfSugerido = calcularIRRF2026(baseIrrf);
  const descontoIrrf =
    ajustesManuais?.descontoIrrf !== undefined
      ? Math.max(0, Number(ajustesManuais.descontoIrrf) || 0)
      : descontoIrrfSugerido;

  const outrosDescontos = Math.max(0, Number(ajustesManuais?.outrosDescontos) || 0);
  const totalDescontos = Number(
    (descontoInss + descontoIrrf + outrosDescontos).toFixed(2)
  );
  const valorLiquido = Math.max(
    0,
    Number((valorTotalBruto - totalDescontos).toFixed(2))
  );

  return {
    salarioBase: base,
    valorDiario: Number(valorDiario.toFixed(2)),
    valorFerias,
    valorTerco,
    abonoBase,
    abonoTerco,
    valorAbono,
    valorAdiantamento13,
    valorTotalBruto,
    baseInss,
    inssAliquotaEfetiva: inssCalc.aliquotaEfetiva,
    descontoInssSugerido,
    descontoInss: Number(descontoInss.toFixed(2)),
    baseIrrf,
    descontoIrrfSugerido,
    descontoIrrf: Number(descontoIrrf.toFixed(2)),
    outrosDescontos: Number(outrosDescontos.toFixed(2)),
    totalDescontos,
    valorLiquido,
  };
}
