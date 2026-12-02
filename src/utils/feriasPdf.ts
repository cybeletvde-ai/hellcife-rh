import { jsPDF } from 'jspdf';
import {
  Colaborador,
  ConfiguracaoEmpresa,
  FeriasProgramacao,
  Unidade,
  getDadosEmpresaUnidade,
} from '../types/rh';
import {
  calcularINSS2026,
  calcularIRRF2026,
  formatBRL,
  formatDateBR,
} from './cltCalculations';
import { addDaysStr } from './feriasClt';

function sanitizeFileSegment(text: string): string {
  const clean = (text || 'Colaborador')
    .trim()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
  return clean || 'Colaborador';
}

export interface GerarReciboFeriasPdfParams {
  ferias: FeriasProgramacao;
  colaborador: Colaborador;
  unidadeAtiva: Unidade;
  config: ConfiguracaoEmpresa;
}

export function gerarReciboFeriasPDF({
  ferias,
  colaborador,
  unidadeAtiva,
  config,
}: GerarReciboFeriasPdfParams): string {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  const pageWidth = 210;
  const margin = 14;
  const contentWidth = pageWidth - margin * 2; // 182 mm
  let y = 14;

  const unidadeEmpresa: Unidade =
    colaborador.lotacao === 'Ambas' ? unidadeAtiva : colaborador.lotacao;
  const empresa = getDadosEmpresaUnidade(config, unidadeEmpresa);

  const enderecoEmpresa = [
    empresa.logradouro &&
      `${empresa.logradouro}${empresa.numero ? `, ${empresa.numero}` : ''}`,
    empresa.complemento,
    empresa.bairro,
    empresa.cidade && `${empresa.cidade}${empresa.uf ? `/${empresa.uf}` : ''}`,
    empresa.cep && `CEP ${empresa.cep}`,
  ]
    .filter(Boolean)
    .join(' · ');

  const contatosEmpresa = [empresa.telefone, empresa.email, empresa.site]
    .filter(Boolean)
    .join(' · ');

  const dataRetorno = addDaysStr(ferias.dataFim, 1);

  const baseInss = Number((ferias.valorFerias + ferias.valorTerco).toFixed(2));
  const descontoInss =
    ferias.descontoInss > 0
      ? Number(ferias.descontoInss.toFixed(2))
      : ferias.descontoInss === 0 && ferias.valorLiquido > 0
        ? 0
        : calcularINSS2026(baseInss).valor;
  const baseIrrf = Math.max(0, Number((baseInss - descontoInss).toFixed(2)));
  const descontoIrrf =
    ferias.descontoIrrf > 0
      ? Number(ferias.descontoIrrf.toFixed(2))
      : ferias.descontoIrrf === 0 && ferias.valorLiquido > 0
        ? 0
        : calcularIRRF2026(baseIrrf);
  const outrosDescontos = Math.max(0, Number((ferias.outrosDescontos || 0).toFixed(2)));
  const totalDescontos = Number(
    (descontoInss + descontoIrrf + outrosDescontos).toFixed(2)
  );
  const valorLiquido =
    ferias.valorLiquido > 0 || totalDescontos > 0
      ? Math.max(0, Number((ferias.valorTotalBruto - totalDescontos).toFixed(2)))
      : ferias.valorTotalBruto;

  // -------------------------------------------------------------------------
  // 1. Cabeçalho Superior do Recibo de Férias
  // -------------------------------------------------------------------------
  doc.setDrawColor(180, 180, 185);
  doc.setFillColor(244, 244, 245);
  doc.rect(margin, y, contentWidth, 14, 'FD');

  doc.setTextColor(17, 24, 39);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text('RECIBO DE FÉRIAS', margin + 3, y + 6);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(75, 85, 99);
  doc.text('Aviso e Recibo de Pagamento de Férias · CLT Art. 145', margin + 3, y + 10.8);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(220, 38, 38);
  doc.text(`${ferias.parcelaNumero}ª Parcela · ${ferias.diasGozo} dia(s)`, pageWidth - margin - 3, y + 8.5, {
    align: 'right',
  });

  y += 17;

  // -------------------------------------------------------------------------
  // 2. Cabeçalho Oficial da Empresa (empresas_unidades)
  // -------------------------------------------------------------------------
  const razaoSocial = empresa.razaoSocial || config.razaoSocial;
  const nomeFantasia =
    empresa.nomeFantasia || config.nomeFantasia || 'Hellcife Tattoo Supply';
  const cnpjLinha = `CNPJ: ${empresa.cnpj || config.cnpj}${
    empresa.inscricaoEstadual ? `   |   IE: ${empresa.inscricaoEstadual}` : ''
  }   |   ${config.regimeTributario}`;

  const endLines: string[] = enderecoEmpresa
    ? doc.splitTextToSize(enderecoEmpresa, contentWidth - 6)
    : [];
  const contatoLines: string[] = contatosEmpresa
    ? doc.splitTextToSize(contatosEmpresa, contentWidth - 6)
    : [];

  const empBoxHeight =
    17 + endLines.length * 4 + contatoLines.length * 4 + 2;

  doc.setDrawColor(200, 200, 205);
  doc.setFillColor(255, 255, 255);
  doc.rect(margin, y, contentWidth, empBoxHeight, 'FD');

  let ey = y + 4.5;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);
  doc.setTextColor(100, 116, 139);
  doc.text(`EMPREGADOR · UNIDADE ${unidadeEmpresa.toUpperCase()}`, margin + 3, ey);

  ey += 4.5;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(17, 24, 39);
  doc.text(razaoSocial, margin + 3, ey);

  ey += 4.2;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(55, 65, 81);
  doc.text(nomeFantasia, margin + 3, ey);

  ey += 4.2;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(55, 65, 81);
  doc.text(cnpjLinha, margin + 3, ey);

  if (endLines.length > 0) {
    ey += 4.2;
    doc.text(endLines, margin + 3, ey);
    ey += (endLines.length - 1) * 4;
  }

  if (contatoLines.length > 0) {
    ey += 4.2;
    doc.setTextColor(107, 114, 128);
    doc.text(contatoLines, margin + 3, ey);
  }

  y += empBoxHeight + 3;

  // -------------------------------------------------------------------------
  // 3. Dados do Colaborador
  // -------------------------------------------------------------------------
  const colBoxHeight = 25;
  doc.setDrawColor(200, 200, 205);
  doc.setFillColor(250, 250, 251);
  doc.rect(margin, y, contentWidth, colBoxHeight, 'FD');

  let cy = y + 4.5;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);
  doc.setTextColor(100, 116, 139);
  doc.text('DADOS DO COLABORADOR', margin + 3, cy);

  cy += 4.8;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(107, 114, 128);
  doc.text('Nome Completo', margin + 3, cy);
  doc.text('Função / Cargo', margin + 105, cy);

  cy += 3.8;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(17, 24, 39);
  doc.text(colaborador.nome, margin + 3, cy);
  doc.setFontSize(8.5);
  doc.text(colaborador.funcao || 'Não informada', margin + 105, cy);

  cy += 5.2;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(107, 114, 128);
  doc.text('CPF', margin + 3, cy);
  doc.text('Data de Admissão', margin + 52, cy);
  doc.text('Lotação / Unidade', margin + 105, cy);
  doc.text('Salário Base', margin + 148, cy);

  cy += 3.8;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(17, 24, 39);
  doc.text(colaborador.cpf || 'Não informado', margin + 3, cy);
  doc.text(formatDateBR(colaborador.dataAdmissao), margin + 52, cy);
  doc.text(colaborador.lotacao, margin + 105, cy);
  doc.text(formatBRL(colaborador.salarioBase), margin + 148, cy);

  y += colBoxHeight + 3;

  // -------------------------------------------------------------------------
  // 4. Período Aquisitivo, Gozo e Retorno ao Trabalho
  // -------------------------------------------------------------------------
  const perBoxHeight = 22;
  doc.setDrawColor(200, 200, 205);
  doc.setFillColor(255, 255, 255);
  doc.rect(margin, y, contentWidth, perBoxHeight, 'FD');

  let py = y + 4.5;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);
  doc.setTextColor(100, 116, 139);
  doc.text('PERÍODOS E PROGRAMAÇÃO DAS FÉRIAS', margin + 3, py);

  py += 5;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(107, 114, 128);
  doc.text('Período Aquisitivo', margin + 3, py);
  doc.text('Período de Gozo', margin + 56, py);
  doc.text('Dias de Gozo / Abono', margin + 108, py);
  doc.text('Retorno ao Trabalho', margin + 148, py);

  py += 4.2;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.3);
  doc.setTextColor(17, 24, 39);
  doc.text(
    `${formatDateBR(ferias.periodoAquisitivoInicio)} a ${formatDateBR(ferias.periodoAquisitivoFim)}`,
    margin + 3,
    py
  );
  doc.text(
    `${formatDateBR(ferias.dataInicio)} a ${formatDateBR(ferias.dataFim)}`,
    margin + 56,
    py
  );
  doc.text(
    `${ferias.diasGozo}d${ferias.abonoPecuniario ? ` + ${ferias.diasAbono}d abono` : ''}`,
    margin + 108,
    py
  );
  doc.setTextColor(220, 38, 38);
  doc.text(formatDateBR(dataRetorno), margin + 148, py);

  y += perBoxHeight + 4;

  // -------------------------------------------------------------------------
  // 5. Tabela Detalhada de Proventos e Descontos
  // -------------------------------------------------------------------------
  const colDescX = margin + 3;
  const colRefX = margin + 114;
  const colVencX = margin + 146;
  const colDescValX = pageWidth - margin - 3;

  doc.setDrawColor(160, 160, 168);
  doc.setFillColor(238, 238, 240);
  doc.rect(margin, y, contentWidth, 7, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(17, 24, 39);
  doc.text('Descrição da Verba', colDescX, y + 4.7);
  doc.text('Ref.', colRefX, y + 4.7, { align: 'right' });
  doc.text('Proventos', colVencX, y + 4.7, { align: 'right' });
  doc.text('Descontos', colDescValX, y + 4.7, { align: 'right' });
  y += 7;

  interface LinhaFerias {
    descricao: string;
    ref: string;
    provento?: string;
    desconto?: string;
  }

  const linhas: LinhaFerias[] = [
    {
      descricao: 'Férias Normais (Remuneração do Período)',
      ref: `${ferias.diasGozo}d`,
      provento: formatBRL(ferias.valorFerias),
    },
    {
      descricao: '1/3 Constitucional sobre Férias (Art. 7º XVII CF)',
      ref: '1/3',
      provento: formatBRL(ferias.valorTerco),
    },
    {
      descricao: 'Abono Pecuniário + 1/3 (Art. 143 CLT)',
      ref: ferias.abonoPecuniario ? `${ferias.diasAbono}d` : 'Não optante',
      provento: formatBRL(ferias.valorAbono),
    },
  ];

  if (ferias.adiantar13 || ferias.valorAdiantamento13 > 0) {
    linhas.push({
      descricao: 'Adiantamento de 13º Salário (1ª Parcela)',
      ref: '50%',
      provento: formatBRL(ferias.valorAdiantamento13),
    });
  }

  linhas.push({
    descricao: 'INSS sobre Férias (Tabela Progressiva 2026)',
    ref:
      baseInss > 0
        ? `${((descontoInss / baseInss) * 100).toFixed(1).replace('.', ',')}%`
        : '0%',
    desconto: formatBRL(descontoInss),
  });

  linhas.push({
    descricao: 'IRRF sobre Férias (Tabela 2026)',
    ref: 'IRRF',
    desconto: formatBRL(descontoIrrf),
  });

  if (outrosDescontos > 0) {
    linhas.push({
      descricao: 'Outros Descontos / Adiantamentos',
      ref: '-',
      desconto: formatBRL(outrosDescontos),
    });
  }

  const rowH = 6.8;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.2);

  for (const ln of linhas) {
    doc.setDrawColor(225, 225, 230);
    doc.line(margin, y + rowH, pageWidth - margin, y + rowH);
    doc.line(margin, y, margin, y + rowH);
    doc.line(pageWidth - margin, y, pageWidth - margin, y + rowH);

    doc.setTextColor(17, 24, 39);
    doc.text(ln.descricao, colDescX, y + 4.5);

    doc.setTextColor(82, 82, 91);
    doc.text(ln.ref, colRefX, y + 4.5, { align: 'right' });

    doc.setTextColor(17, 24, 39);
    doc.text(ln.provento || '-', colVencX, y + 4.5, { align: 'right' });
    doc.text(ln.desconto || '-', colDescValX, y + 4.5, { align: 'right' });

    y += rowH;
  }

  // Linha de Totais
  doc.setDrawColor(160, 160, 168);
  doc.setFillColor(244, 244, 245);
  doc.rect(margin, y, contentWidth, 7.5, 'FD');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(17, 24, 39);
  doc.text('TOTAIS (TOTAL BRUTO / TOTAL DESCONTOS)', colDescX, y + 5);
  doc.text(formatBRL(ferias.valorTotalBruto), colVencX, y + 5, { align: 'right' });
  doc.text(formatBRL(totalDescontos), colDescValX, y + 5, { align: 'right' });
  y += 7.5;

  // Linha Valor Líquido
  doc.setDrawColor(17, 24, 39);
  doc.setFillColor(249, 250, 251);
  doc.rect(margin, y, contentWidth, 9.5, 'FD');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(17, 24, 39);
  doc.text('VALOR LÍQUIDO DAS FÉRIAS A PAGAR', colDescX, y + 6.2);
  doc.setFontSize(10.5);
  doc.setTextColor(220, 38, 38);
  doc.text(formatBRL(valorLiquido), colDescValX, y + 6.2, { align: 'right' });
  y += 13;

  // -------------------------------------------------------------------------
  // 6. Bases Legais e Observações do RH
  // -------------------------------------------------------------------------
  const fgtsEstimado = Number((baseInss * 0.08).toFixed(2));
  const baseBoxH = ferias.observacoes && ferias.observacoes.trim() ? 24 : 16;

  doc.setDrawColor(200, 200, 205);
  doc.setFillColor(255, 255, 255);
  doc.rect(margin, y, contentWidth, baseBoxH, 'FD');

  let by = y + 4.5;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);
  doc.setTextColor(100, 116, 139);
  doc.text('BASES DE INCIDÊNCIA LEGAL', margin + 3, by);

  by += 4.5;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.8);
  doc.setTextColor(55, 65, 81);
  doc.text(`Base INSS: ${formatBRL(baseInss)}`, margin + 3, by);
  doc.text(`Base IRRF: ${formatBRL(baseIrrf)}`, margin + 62, by);
  doc.text(`FGTS Estimado (8%): ${formatBRL(fgtsEstimado)}`, margin + 120, by);

  if (ferias.observacoes && ferias.observacoes.trim()) {
    by += 5;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.setTextColor(75, 85, 99);
    const obsTexto = doc.splitTextToSize(
      `Observações RH: ${ferias.observacoes.trim()}`,
      contentWidth - 6
    );
    doc.text(obsTexto[0] || '', margin + 3, by);
  }

  y += baseBoxH + 8;

  // -------------------------------------------------------------------------
  // 7. Aviso e Recibo Formal de Quitação (Art. 145 da CLT)
  // -------------------------------------------------------------------------
  doc.setDrawColor(180, 180, 185);
  doc.setFillColor(250, 250, 251);
  doc.rect(margin, y, contentWidth, 42, 'FD');

  let qy = y + 5;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(17, 24, 39);
  doc.text('AVISO E RECIBO DE QUITAÇÃO DE FÉRIAS (ART. 145 DA CLT)', margin + 3, qy);

  qy += 4.8;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.8);
  doc.setTextColor(55, 65, 81);
  const textoQuitacao = doc.splitTextToSize(
    `Recebi de ${razaoSocial} a importância líquida de ${formatBRL(
      valorLiquido
    )}, discriminada neste recibo de férias referente ao período de gozo de ${formatDateBR(
      ferias.dataInicio
    )} a ${formatDateBR(
      ferias.dataFim
    )} (retorno ao trabalho em ${formatDateBR(
      dataRetorno
    )}), paga até 2 (dois) dias antes do início do respectivo período, conforme art. 145 da CLT, dando plena quitação.`,
    contentWidth - 6
  );
  doc.text(textoQuitacao, margin + 3, qy);

  const signY = y + 32;
  doc.setDrawColor(75, 85, 99);
  doc.line(margin + 3, signY, margin + 60, signY);
  doc.line(margin + 74, signY, pageWidth - margin - 3, signY);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.8);
  doc.setTextColor(55, 65, 81);
  doc.text('Data: ____ / ____ / ________', margin + 3, signY + 4.2);
  doc.text(
    `Assinatura do Colaborador: ${colaborador.nome}${colaborador.cpf ? ` (${colaborador.cpf})` : ''}`,
    margin + 74,
    signY + 4.2
  );

  // -------------------------------------------------------------------------
  // Download direto via Blob
  // -------------------------------------------------------------------------
  const nomeArquivo = `Recibo_Ferias_${sanitizeFileSegment(colaborador.nome)}.pdf`;

  const blob = doc.output('blob');
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = nomeArquivo;
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1500);

  return nomeArquivo;
}
