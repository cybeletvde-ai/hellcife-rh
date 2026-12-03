import React, { useEffect, useRef, useState } from 'react';
import {
  Camera,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Copy,
  Download,
  Eye,
  FileText,
  FolderArchive,
  Info,
  Landmark,
  Loader2,
  Lock,
  Megaphone,
  Paperclip,
  Plus,
  Trash2,
  Upload,
  Users,
  X,
} from 'lucide-react';
import {
  Atestado,
  AvisoEmpresa,
  Colaborador,
  DocumentoAnexoColaborador,
  TipoContaBancaria,
  Unidade,
  avisoAplicaAoColaborador,
  isAvisoNaoLido,
  temPermissaoGestao,
} from '../../types/rh';
import { formatBRL, formatDateBR, getTodayStr } from '../../utils/cltCalculations';
import { ColaboradorAvatar } from '../ColaboradorAvatar';
import { compressProfilePhotoToBase64 } from '../../utils/imageCompression';
import { cloudSync } from '../../services/supabaseSync';
import { formatDataHoraAviso } from '../AvisoAlertaModal';

interface AtestadosViewProps {
  colaborador: Colaborador;
  atestados: Atestado[];
  onAdicionarAtestado: (novo: Atestado) => Promise<boolean>;
}

export const AtestadosView: React.FC<AtestadosViewProps> = ({
  colaborador,
  atestados,
  onAdicionarAtestado,
}) => {
  const [tipo, setTipo] = useState<'Atestado Médico' | 'Justificativa de Atraso'>('Atestado Médico');
  const [dataInicio, setDataInicio] = useState(getTodayStr);
  const [dataFim, setDataFim] = useState(getTodayStr);
  const [minutosAbonados, setMinutosAbonados] = useState('30');
  const [motivo, setMotivo] = useState('');
  const [anexoNome, setAnexoNome] = useState<string | undefined>();
  const [anexoDataUrl, setAnexoDataUrl] = useState<string | undefined>();
  const [sucesso, setSucesso] = useState('');

  const meusAtestados = atestados
    .filter((a) => a.colaboradorId === colaborador.id)
    .sort((a, b) => b.criadoEm.localeCompare(a.criadoEm));

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setAnexoNome(file.name);
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setAnexoDataUrl(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!motivo.trim()) return;

    const novo: Atestado = {
      id: `at-${Date.now()}`,
      colaboradorId: colaborador.id,
      tipo,
      dataInicio,
      dataFim: tipo === 'Justificativa de Atraso' ? dataInicio : dataFim,
      minutosAbonados:
        tipo === 'Justificativa de Atraso' ? Math.max(0, parseInt(minutosAbonados, 10) || 0) : undefined,
      motivo: motivo.trim(),
      anexoNome,
      anexoDataUrl,
      status: 'Pendente',
      criadoEm: new Date().toISOString(),
    };

    const ok = await onAdicionarAtestado(novo);
    if (ok) {
      setMotivo('');
      setAnexoNome(undefined);
      setAnexoDataUrl(undefined);
      setSucesso('Solicitação enviada para análise do RH.');
      setTimeout(() => setSucesso(''), 3500);
    }
  };

  return (
    <div className="space-y-3">
      <section className="bg-white dark:bg-[#1C1C20] text-[#111827] dark:text-zinc-100 rounded-xl p-3 shadow-sm border border-zinc-200/80 dark:border-zinc-800">
        <div className="flex items-center gap-2 mb-2.5">
          <Paperclip className="w-4 h-4 text-[#DC2626] shrink-0" />
          <h1 className="text-sm font-bold">Atestados & Justificativas</h1>
        </div>

        {sucesso && (
          <div className="mb-2.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900 px-3 py-2 text-xs text-emerald-700 dark:text-emerald-300">
            {sucesso}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-2.5">
          <div className="grid grid-cols-2 gap-1.5">
            {(['Atestado Médico', 'Justificativa de Atraso'] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setTipo(t)}
                className={`py-2 px-2 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                  tipo === t
                    ? 'border-[#DC2626] bg-red-50 dark:bg-red-950/30 text-[#DC2626]'
                    : 'border-zinc-200 dark:border-zinc-700 text-zinc-600 dark:text-zinc-300'
                }`}
              >
                {t}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-[11px] font-semibold text-zinc-600 dark:text-zinc-300 mb-1">
                {tipo === 'Atestado Médico' ? 'Data início' : 'Data do ocorrido'}
              </label>
              <input
                type="date"
                value={dataInicio}
                onChange={(e) => setDataInicio(e.target.value)}
                required
                className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-900"
              />
            </div>
            {tipo === 'Atestado Médico' ? (
              <div>
                <label className="block text-[11px] font-semibold text-zinc-600 dark:text-zinc-300 mb-1">
                  Data fim
                </label>
                <input
                  type="date"
                  value={dataFim}
                  onChange={(e) => setDataFim(e.target.value)}
                  required
                  className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-900"
                />
              </div>
            ) : (
              <div>
                <label className="block text-[11px] font-semibold text-zinc-600 dark:text-zinc-300 mb-1">
                  Minutos a abonar
                </label>
                <input
                  type="number"
                  min={1}
                  max={480}
                  value={minutosAbonados}
                  onChange={(e) => setMinutosAbonados(e.target.value)}
                  className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-900"
                />
              </div>
            )}
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-zinc-600 dark:text-zinc-300 mb-1">
              Descrição / Motivo
            </label>
            <textarea
              rows={2}
              required
              value={motivo}
              onChange={(e) => setMotivo(e.target.value)}
              placeholder="Descreva o motivo ou CID (opcional)..."
              className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-900 focus:outline-none focus:border-[#DC2626]"
            />
          </div>

          <div>
            <label className="flex items-center justify-center gap-2 w-full py-2 px-3 rounded-lg border border-dashed border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-900 text-xs font-medium text-zinc-600 dark:text-zinc-300 cursor-pointer hover:border-[#DC2626]">
              <Upload className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">{anexoNome || 'Anexar foto ou PDF do atestado'}</span>
              <input
                type="file"
                accept="image/*,.pdf"
                onChange={handleFileChange}
                className="hidden"
              />
            </label>
          </div>

          <button
            type="submit"
            className="w-full py-2 px-3 rounded-lg bg-[#DC2626] hover:bg-red-700 text-white text-xs font-bold cursor-pointer"
          >
            ENVIAR PARA ANÁLISE
          </button>
        </form>
      </section>

      <section className="bg-white dark:bg-[#1C1C20] text-[#111827] dark:text-zinc-100 rounded-xl p-3 shadow-sm border border-zinc-200/80 dark:border-zinc-800">
        <h2 className="text-xs font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400 mb-2">
          Minhas Solicitações
        </h2>
        {meusAtestados.length === 0 ? (
          <p className="text-xs text-zinc-500 dark:text-zinc-400 py-2">
            Nenhum atestado ou justificativa enviado.
          </p>
        ) : (
          <div className="divide-y divide-zinc-100 dark:divide-zinc-800 space-y-2">
            {meusAtestados.map((a) => (
              <div key={a.id} className="pt-2 first:pt-0 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold">{a.tipo}</span>
                  <span
                    className={`font-semibold ${
                      a.status === 'Aprovado'
                        ? 'text-emerald-600'
                        : a.status === 'Recusado'
                          ? 'text-red-600'
                          : 'text-amber-600'
                    }`}
                  >
                    {a.status === 'Recusado' ? 'Rejeitado' : a.status}
                  </span>
                </div>
                <div className="text-[11px] text-zinc-500 dark:text-zinc-400">
                  {formatDateBR(a.dataInicio)}
                  {a.dataFim !== a.dataInicio ? ` até ${formatDateBR(a.dataFim)}` : ''}
                  {a.minutosAbonados ? ` · ${a.minutosAbonados} min` : ''}
                </div>
                <p className="mt-0.5 text-zinc-700 dark:text-zinc-300">{a.motivo}</p>
                {a.anexoDataUrl && a.anexoDataUrl.startsWith('data:image') && (
                  <img
                    src={a.anexoDataUrl}
                    alt={a.anexoNome || 'Anexo'}
                    className="mt-1.5 max-h-28 rounded-lg border border-zinc-200 dark:border-zinc-700 object-cover"
                  />
                )}
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};

interface InformacoesViewProps {
  colaborador: Colaborador;
  unidadeAtiva: Unidade;
  avisos: AvisoEmpresa[];
  colaboradores?: Colaborador[];
  onAdicionarAviso: (aviso: AvisoEmpresa) => Promise<boolean>;
  onConfirmarLeituraAviso?: (aviso: AvisoEmpresa) => Promise<boolean>;
  onRemoverAviso?: (avisoId: string) => Promise<boolean>;
  onAtualizarFoto?: (fotoUrl: string | null) => Promise<boolean>;
}

export const InformacoesView: React.FC<InformacoesViewProps> = ({
  colaborador,
  unidadeAtiva: _unidadeAtiva,
  avisos,
  colaboradores = [],
  onAdicionarAviso,
  onConfirmarLeituraAviso,
  onRemoverAviso,
  onAtualizarFoto,
}) => {
  const [titulo, setTitulo] = useState('');
  const [mensagem, setMensagem] = useState('');
  const [unidadeAlvoAviso, setUnidadeAlvoAviso] = useState<'Todas' | Unidade>('Todas');
  const [mostrarForm, setMostrarForm] = useState(false);
  const [publicandoAviso, setPublicandoAviso] = useState(false);
  const [confirmandoAvisoId, setConfirmandoAvisoId] = useState<string | null>(null);
  const [detalhesLeituraAbertos, setDetalhesLeituraAbertos] = useState<Record<string, boolean>>({});
  const [salvandoFoto, setSalvandoFoto] = useState(false);
  const [erroFoto, setErroFoto] = useState('');
  const [sucessoFoto, setSucessoFoto] = useState('');
  const [pixCopiado, setPixCopiado] = useState(false);
  const [docVisualizando, setDocVisualizando] = useState<DocumentoAnexoColaborador | null>(null);
  const [dadosSupabase, setDadosSupabase] = useState<{
    bancoNome: string;
    bancoAgencia: string;
    bancoConta: string;
    bancoTipoConta: TipoContaBancaria;
    chavePix: string;
    documentosAnexos: DocumentoAnexoColaborador[];
  }>({
    bancoNome: colaborador.bancoNome || '',
    bancoAgencia: colaborador.bancoAgencia || '',
    bancoConta: colaborador.bancoConta || '',
    bancoTipoConta: colaborador.bancoTipoConta || '',
    chavePix: colaborador.chavePix || '',
    documentosAnexos: colaborador.documentosAnexos || [],
  });
  const fotoInputRef = useRef<HTMLInputElement | null>(null);

  const isGestor = temPermissaoGestao(colaborador.funcao);

  // Mantém sincronizado com alterações em tempo real vindas do prop e confirma leitura direta do próprio colaborador no Supabase
  useEffect(() => {
    setDadosSupabase({
      bancoNome: colaborador.bancoNome || '',
      bancoAgencia: colaborador.bancoAgencia || '',
      bancoConta: colaborador.bancoConta || '',
      bancoTipoConta: colaborador.bancoTipoConta || '',
      chavePix: colaborador.chavePix || '',
      documentosAnexos: colaborador.documentosAnexos || [],
    });
  }, [
    colaborador.id,
    colaborador.bancoNome,
    colaborador.bancoAgencia,
    colaborador.bancoConta,
    colaborador.bancoTipoConta,
    colaborador.chavePix,
    colaborador.documentosAnexos,
  ]);

  useEffect(() => {
    let ativo = true;
    cloudSync
      .fetchColaboradorBancarioEDocumentos(colaborador.id)
      .then((res) => {
        if (!ativo || !res) return;
        setDadosSupabase(res);
      })
      .catch(() => {
        // Mantém fallback silencioso com os dados já sincronizados na sessão
      });
    return () => {
      ativo = false;
    };
  }, [colaborador.id]);

  useEffect(() => {
    if (!docVisualizando) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setDocVisualizando(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [docVisualizando]);

  const handleCopiarPix = async () => {
    const chave = dadosSupabase.chavePix.trim();
    if (!chave) return;
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(chave);
      } else {
        const area = document.createElement('textarea');
        area.value = chave;
        area.style.position = 'fixed';
        area.style.opacity = '0';
        document.body.appendChild(area);
        area.focus();
        area.select();
        document.execCommand('copy');
        document.body.removeChild(area);
      }
      setPixCopiado(true);
      setTimeout(() => setPixCopiado(false), 2200);
    } catch {
      setPixCopiado(false);
    }
  };

  const handleSelecionarFotoPerfil = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !onAtualizarFoto) return;

    setErroFoto('');
    setSucessoFoto('');
    setSalvandoFoto(true);
    try {
      const base64 = await compressProfilePhotoToBase64(file, 200, 0.75);
      const ok = await onAtualizarFoto(base64);
      if (ok) {
        setSucessoFoto('Foto de perfil atualizada com sucesso!');
        setTimeout(() => setSucessoFoto(''), 3000);
      } else {
        setErroFoto('Não foi possível guardar a foto no Supabase.');
      }
    } catch (err) {
      setErroFoto(err instanceof Error ? err.message : 'Erro ao processar a imagem.');
    } finally {
      setSalvandoFoto(false);
    }
  };

  const handleRemoverFotoPerfil = async () => {
    if (!onAtualizarFoto) return;
    setErroFoto('');
    setSucessoFoto('');
    setSalvandoFoto(true);
    try {
      const ok = await onAtualizarFoto(null);
      if (ok) {
        setSucessoFoto('Foto removida.');
        setTimeout(() => setSucessoFoto(''), 2500);
      }
    } finally {
      setSalvandoFoto(false);
    }
  };

  const avisosVisiveis = avisos
    .filter((av) => (isGestor ? true : avisoAplicaAoColaborador(av, colaborador)))
    .sort((a, b) => b.criadoEm.localeCompare(a.criadoEm));

  const handlePublicar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!titulo.trim() || !mensagem.trim() || publicandoAviso) return;
    setPublicandoAviso(true);
    try {
      const ok = await onAdicionarAviso({
        id: `av-${Date.now()}`,
        titulo: titulo.trim(),
        mensagem: mensagem.trim(),
        unidadeAlvo: unidadeAlvoAviso,
        criadoEm: new Date().toISOString(),
        autorNome: colaborador.nome,
        lidoPor: [],
      });
      if (ok) {
        setTitulo('');
        setMensagem('');
        setUnidadeAlvoAviso('Todas');
        setMostrarForm(false);
      }
    } finally {
      setPublicandoAviso(false);
    }
  };

  const handleConfirmarLeituraLocal = async (av: AvisoEmpresa) => {
    if (!onConfirmarLeituraAviso || confirmandoAvisoId) return;
    setConfirmandoAvisoId(av.id);
    try {
      await onConfirmarLeituraAviso(av);
    } finally {
      setConfirmandoAvisoId(null);
    }
  };

  const toggleDetalhesLeitura = (avisoId: string) => {
    setDetalhesLeituraAbertos((prev) => ({
      ...prev,
      [avisoId]: !prev[avisoId],
    }));
  };

  return (
    <div className="space-y-3">
      <section className="bg-white dark:bg-[#1C1C20] text-[#111827] dark:text-zinc-100 rounded-xl p-3 shadow-sm border border-zinc-200/80 dark:border-zinc-800">
        <div className="flex items-center gap-2 mb-3">
          <Info className="w-4 h-4 text-[#DC2626] shrink-0" />
          <h1 className="text-sm font-bold">Meus Dados Cadastrais</h1>
        </div>

        {/* Foto de Perfil do Próprio Colaborador */}
        <div className="mb-3 p-3 rounded-xl bg-zinc-50 dark:bg-zinc-900/70 border border-zinc-200/80 dark:border-zinc-800 flex flex-col sm:flex-row items-center gap-3">
          <ColaboradorAvatar
            nome={colaborador.nome}
            fotoUrl={colaborador.fotoUrl}
            size="xl"
          />
          <div className="flex-1 min-w-0 text-center sm:text-left space-y-1.5">
            <div>
              <div className="text-xs font-bold text-[#111827] dark:text-white">
                Foto de Perfil
              </div>
              <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                Escolha uma foto da galeria ou tire pela câmara (otimizada automaticamente até 200×200px).
              </p>
            </div>
            {onAtualizarFoto && (
              <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
                <input
                  ref={fotoInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleSelecionarFotoPerfil}
                  className="hidden"
                />
                <button
                  type="button"
                  disabled={salvandoFoto}
                  onClick={() => fotoInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#DC2626] hover:bg-red-700 text-white text-[11px] font-semibold cursor-pointer disabled:opacity-60 transition-colors"
                >
                  {salvandoFoto ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
                  ) : (
                    <Camera className="w-3.5 h-3.5 shrink-0" />
                  )}
                  <span>
                    {salvandoFoto
                      ? 'A comprimir e salvar...'
                      : colaborador.fotoUrl
                        ? 'Alterar foto / Câmara'
                        : 'Adicionar foto / Câmara'}
                  </span>
                </button>
                {colaborador.fotoUrl && (
                  <button
                    type="button"
                    disabled={salvandoFoto}
                    onClick={handleRemoverFotoPerfil}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 hover:border-[#DC2626] hover:text-[#DC2626] text-[11px] font-semibold text-zinc-600 dark:text-zinc-300 cursor-pointer disabled:opacity-60 transition-colors"
                  >
                    <Trash2 className="w-3.5 h-3.5 shrink-0" />
                    <span>Remover foto</span>
                  </button>
                )}
              </div>
            )}
            {erroFoto && (
              <div className="text-[11px] text-[#DC2626] font-medium">{erroFoto}</div>
            )}
            {sucessoFoto && (
              <div className="text-[11px] text-emerald-600 dark:text-emerald-400 font-semibold">
                {sucessoFoto}
              </div>
            )}
          </div>
        </div>

        <div className="divide-y divide-zinc-100 dark:divide-zinc-800 text-xs">
          <div className="py-1.5 flex justify-between gap-2">
            <span className="text-zinc-500 dark:text-zinc-400">Nome</span>
            <span className="font-semibold text-right">{colaborador.nome}</span>
          </div>
          <div className="py-1.5 flex justify-between gap-2">
            <span className="text-zinc-500 dark:text-zinc-400">E-mail</span>
            <span className="font-medium text-right truncate">{colaborador.email}</span>
          </div>
          <div className="py-1.5 flex justify-between gap-2">
            <span className="text-zinc-500 dark:text-zinc-400">CPF</span>
            <span className="font-mono text-right">{colaborador.cpf || 'Não informado'}</span>
          </div>
          <div className="py-1.5 flex justify-between gap-2">
            <span className="text-zinc-500 dark:text-zinc-400">Telefone</span>
            <span className="font-mono text-right">{colaborador.telefone || 'Não informado'}</span>
          </div>
          <div className="py-1.5 flex justify-between gap-2">
            <span className="text-zinc-500 dark:text-zinc-400">Endereço</span>
            <span className="text-right max-w-[210px] break-words">
              {colaborador.endereco || 'Não informado'}
            </span>
          </div>
          <div className="py-1.5 flex justify-between gap-2">
            <span className="text-zinc-500 dark:text-zinc-400">Função</span>
            <span className="font-semibold text-right">{colaborador.funcao}</span>
          </div>
          <div className="py-1.5 flex justify-between gap-2">
            <span className="text-zinc-500 dark:text-zinc-400">Lotação</span>
            <span className="font-semibold text-right">{colaborador.lotacao}</span>
          </div>
          <div className="py-1.5 flex justify-between gap-2">
            <span className="text-zinc-500 dark:text-zinc-400">Admissão</span>
            <span className="font-mono tabular-nums text-right">
              {formatDateBR(colaborador.dataAdmissao)}
            </span>
          </div>
          <div className="py-1.5 flex justify-between gap-2">
            <span className="text-zinc-500 dark:text-zinc-400">Salário Base</span>
            <span className="font-mono tabular-nums font-semibold text-right">
              {formatBRL(colaborador.salarioBase)}
            </span>
          </div>
          <div className="py-1.5 flex justify-between gap-2">
            <span className="text-zinc-500 dark:text-zinc-400">VA / VT Diário</span>
            <span className="font-mono tabular-nums text-right">
              {formatBRL(colaborador.vaDiario)} · {formatBRL(colaborador.vtDiario)}
            </span>
          </div>
        </div>
      </section>

      {/* Cartão "Meus Dados Bancários & Pix" (Somente Leitura) */}
      <section className="bg-white dark:bg-[#1C1C20] text-[#111827] dark:text-zinc-100 rounded-xl p-3 shadow-sm border border-zinc-200/80 dark:border-zinc-800">
        <div className="flex items-center justify-between gap-2 mb-2.5">
          <div className="flex items-center gap-2 min-w-0">
            <Landmark className="w-4 h-4 text-[#DC2626] shrink-0" />
            <h2 className="text-sm font-bold truncate">Meus Dados Bancários & Pix</h2>
          </div>
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 text-[10px] font-semibold text-[#474A51] dark:text-zinc-300 shrink-0">
            <Lock className="w-3 h-3 shrink-0" />
            <span>Somente leitura</span>
          </span>
        </div>

        <div className="divide-y divide-zinc-100 dark:divide-zinc-800 text-xs">
          <div className="py-1.5 flex justify-between gap-2">
            <span className="text-zinc-500 dark:text-zinc-400">Banco</span>
            <span className="font-semibold text-right select-none">
              {dadosSupabase.bancoNome || 'Não informado'}
            </span>
          </div>
          <div className="py-1.5 flex justify-between gap-2">
            <span className="text-zinc-500 dark:text-zinc-400">Agência</span>
            <span className="font-mono tabular-nums text-right select-none">
              {dadosSupabase.bancoAgencia || 'Não informado'}
            </span>
          </div>
          <div className="py-1.5 flex justify-between gap-2">
            <span className="text-zinc-500 dark:text-zinc-400">Conta</span>
            <span className="font-mono tabular-nums text-right select-none">
              {dadosSupabase.bancoConta || 'Não informado'}
            </span>
          </div>
          <div className="py-1.5 flex justify-between gap-2">
            <span className="text-zinc-500 dark:text-zinc-400">Tipo de Conta</span>
            <span className="font-medium text-right select-none">
              {dadosSupabase.bancoTipoConta || 'Não informado'}
            </span>
          </div>
          <div className="py-2 flex items-center justify-between gap-2">
            <span className="text-zinc-500 dark:text-zinc-400 shrink-0">Chave Pix</span>
            <div className="flex items-center justify-end gap-2 min-w-0">
              <span className="font-mono text-right truncate max-w-[180px] sm:max-w-[260px]">
                {dadosSupabase.chavePix || 'Não informada'}
              </span>
              {dadosSupabase.chavePix && (
                <button
                  type="button"
                  onClick={handleCopiarPix}
                  className={`inline-flex items-center gap-1 px-2 py-1 rounded-md border text-[11px] font-semibold cursor-pointer transition-colors shrink-0 ${
                    pixCopiado
                      ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-300 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300'
                      : 'bg-zinc-50 dark:bg-zinc-900 border-zinc-200 dark:border-zinc-700 hover:border-[#DC2626] hover:text-[#DC2626] text-[#474A51] dark:text-zinc-200'
                  }`}
                  title="Copiar Chave Pix"
                >
                  {pixCopiado ? (
                    <>
                      <Check className="w-3 h-3 shrink-0" />
                      <span>Copiado</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3 h-3 shrink-0" />
                      <span>Copiar</span>
                    </>
                  )}
                </button>
              )}
            </div>
          </div>
        </div>

        <p className="mt-2.5 pt-2 border-t border-zinc-100 dark:border-zinc-800 text-[11px] text-zinc-500 dark:text-zinc-400">
          Caso precise atualizar sua conta bancária ou Chave Pix, solicite ao RH.
        </p>
      </section>

      {/* Cartão "Meus Documentos Arquivados" */}
      <section className="bg-white dark:bg-[#1C1C20] text-[#111827] dark:text-zinc-100 rounded-xl p-3 shadow-sm border border-zinc-200/80 dark:border-zinc-800">
        <div className="flex items-center justify-between gap-2 mb-2.5">
          <div className="flex items-center gap-2 min-w-0">
            <FolderArchive className="w-4 h-4 text-[#DC2626] shrink-0" />
            <h2 className="text-sm font-bold truncate">Meus Documentos Arquivados</h2>
          </div>
          {dadosSupabase.documentosAnexos.length > 0 && (
            <span className="text-[11px] font-mono font-semibold text-zinc-500 dark:text-zinc-400 shrink-0">
              {dadosSupabase.documentosAnexos.length}{' '}
              {dadosSupabase.documentosAnexos.length === 1 ? 'ficheiro' : 'ficheiros'}
            </span>
          )}
        </div>

        {dadosSupabase.documentosAnexos.length === 0 ? (
          <p className="text-xs text-zinc-500 dark:text-zinc-400 py-1.5">
            Nenhum documento anexado pelo RH até o momento.
          </p>
        ) : (
          <div className="divide-y divide-zinc-200/80 dark:divide-zinc-800 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50/70 dark:bg-zinc-900/50">
            {dadosSupabase.documentosAnexos.map((doc) => {
              const ehPdf =
                doc.tipo_arquivo === 'application/pdf' ||
                doc.arquivo_url.startsWith('data:application/pdf');
              return (
                <div
                  key={doc.id}
                  className="p-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    {ehPdf ? (
                      <div className="w-10 h-10 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 flex items-center justify-center text-[#DC2626] shrink-0">
                        <FileText className="w-4 h-4" />
                      </div>
                    ) : (
                      <img
                        src={doc.arquivo_url}
                        alt={doc.nome_documento}
                        referrerPolicy="no-referrer"
                        className="w-10 h-10 rounded-lg object-cover border border-zinc-200 dark:border-zinc-700 shrink-0 bg-white"
                      />
                    )}
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-[#111827] dark:text-zinc-100 truncate">
                        {doc.nome_documento}
                      </div>
                      <div className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate">
                        <span className="font-semibold text-[#474A51] dark:text-zinc-300">
                          {doc.categoria}
                        </span>{' '}
                        · Enviado em{' '}
                        <span className="font-mono tabular-nums">
                          {doc.data_upload ? formatDateBR(doc.data_upload.slice(0, 10)) : '—'}
                        </span>
                      </div>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => setDocVisualizando(doc)}
                    className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-700 hover:border-[#DC2626] hover:text-[#DC2626] text-[11px] font-semibold text-[#111827] dark:text-zinc-200 cursor-pointer transition-colors shrink-0"
                  >
                    <Eye className="w-3.5 h-3.5 shrink-0" />
                    <span>Visualizar / Baixar</span>
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </section>

      <section className="bg-white dark:bg-[#1C1C20] text-[#111827] dark:text-zinc-100 rounded-xl p-3 shadow-sm border border-zinc-200/80 dark:border-zinc-800">
        <div className="flex items-center justify-between gap-2 mb-2.5">
          <div className="flex items-center gap-2">
            <Megaphone className="w-4 h-4 text-[#DC2626] shrink-0" />
            <h2 className="text-sm font-bold">Avisos da Empresa</h2>
          </div>
          {isGestor && (
            <button
              type="button"
              onClick={() => setMostrarForm((v) => !v)}
              className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#DC2626] hover:bg-red-700 text-white text-xs font-semibold cursor-pointer transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{mostrarForm ? 'Fechar' : 'Novo aviso'}</span>
            </button>
          )}
        </div>

        {mostrarForm && isGestor && (
          <form
            onSubmit={handlePublicar}
            className="mb-3 p-3 rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 space-y-2.5"
          >
            <div className="grid grid-cols-1 sm:grid-cols-[1fr_170px] gap-2">
              <input
                type="text"
                required
                value={titulo}
                onChange={(e) => setTitulo(e.target.value)}
                placeholder="Título do comunicado"
                className="w-full px-2.5 py-2 text-xs rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 focus:outline-none focus:border-[#DC2626]"
              />
              <select
                value={unidadeAlvoAviso}
                onChange={(e) => setUnidadeAlvoAviso(e.target.value as 'Todas' | Unidade)}
                className="w-full px-2.5 py-2 text-xs rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 focus:outline-none focus:border-[#DC2626]"
                aria-label="Unidade de destino do aviso"
              >
                <option value="Todas">Todas as unidades</option>
                <option value="Recife">Somente Recife</option>
                <option value="Jaboatão">Somente Jaboatão</option>
              </select>
            </div>
            <textarea
              rows={3}
              required
              value={mensagem}
              onChange={(e) => setMensagem(e.target.value)}
              placeholder="Mensagem aos colaboradores..."
              className="w-full px-2.5 py-2 text-xs rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 focus:outline-none focus:border-[#DC2626]"
            />
            <button
              type="submit"
              disabled={publicandoAviso}
              className="w-full py-2 rounded-lg bg-[#DC2626] hover:bg-red-700 text-white text-xs font-bold cursor-pointer disabled:opacity-60 transition-colors"
            >
              {publicandoAviso ? 'PUBLICANDO EM TEMPO REAL...' : 'PUBLICAR AVISO'}
            </button>
          </form>
        )}

        {avisosVisiveis.length === 0 ? (
          <p className="text-xs text-zinc-500 dark:text-zinc-400 py-2">
            Nenhum aviso publicado no momento.
          </p>
        ) : (
          <div className="space-y-2.5">
            {avisosVisiveis.map((av) => {
              const naoLido = isAvisoNaoLido(av, colaborador);
              const leituras = av.lidoPor || [];
              const minhaLeitura = leituras.find((l) => l.colaborador_id === colaborador.id);

              // Dados do Painel de Ciência do RH
              const colaboradoresAlvo = colaboradores.filter(
                (c) => c.ativo && avisoAplicaAoColaborador(av, c)
              );
              const leiturasMap = new Map(leituras.map((l) => [l.colaborador_id, l]));
              const confirmados = colaboradoresAlvo
                .filter((c) => leiturasMap.has(c.id))
                .map((c) => ({
                  colaborador: c,
                  registro: leiturasMap.get(c.id)!,
                }));
              const pendentes = colaboradoresAlvo.filter((c) => !leiturasMap.has(c.id));
              const totalAlvo = colaboradoresAlvo.length;
              const pctLeitura =
                totalAlvo > 0 ? Math.round((confirmados.length / totalAlvo) * 100) : 0;
              const detalhesAberto = Boolean(detalhesLeituraAbertos[av.id]);

              return (
                <article
                  key={av.id}
                  className={`p-3 rounded-xl border text-xs transition-colors ${
                    naoLido
                      ? 'border-[#DC2626] bg-red-50/40 dark:bg-red-950/15'
                      : 'border-zinc-200/80 dark:border-zinc-800 bg-zinc-50/60 dark:bg-zinc-900/50'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {naoLido && (
                          <span className="px-1.5 py-0.5 rounded bg-[#DC2626] text-white text-[10px] font-bold uppercase tracking-wide">
                            Não lido
                          </span>
                        )}
                        <span className="px-1.5 py-0.5 rounded bg-zinc-200/80 dark:bg-zinc-800 text-[#474A51] dark:text-zinc-300 text-[10px] font-semibold">
                          {av.unidadeAlvo === 'Todas' ? 'Todas as unidades' : av.unidadeAlvo}
                        </span>
                        <span className="text-[11px] text-zinc-500 dark:text-zinc-400 font-mono tabular-nums">
                          {formatDataHoraAviso(av.criadoEm)}
                        </span>
                      </div>
                      <h3 className="text-sm font-bold text-[#09090B] dark:text-white leading-snug">
                        {av.titulo}
                      </h3>
                    </div>

                    {isGestor && onRemoverAviso && (
                      <button
                        type="button"
                        onClick={() => onRemoverAviso(av.id)}
                        className="p-1.5 rounded-lg text-zinc-400 hover:text-[#DC2626] hover:bg-red-50 dark:hover:bg-red-950/30 transition-colors cursor-pointer shrink-0"
                        title="Excluir comunicado"
                        aria-label="Excluir comunicado"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>

                  <p className="text-zinc-700 dark:text-zinc-300 mt-1.5 whitespace-pre-line leading-relaxed">
                    {av.mensagem}
                  </p>

                  <div className="mt-2 flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-zinc-200/70 dark:border-zinc-800">
                    <span className="text-[11px] text-zinc-500 dark:text-zinc-400">
                      Publicado por <strong className="text-zinc-700 dark:text-zinc-200">{av.autorNome}</strong>
                    </span>

                    {naoLido && onConfirmarLeituraAviso ? (
                      <button
                        type="button"
                        disabled={confirmandoAvisoId === av.id}
                        onClick={() => handleConfirmarLeituraLocal(av)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#DC2626] hover:bg-red-700 text-white text-[11px] font-bold cursor-pointer disabled:opacity-60 transition-colors"
                      >
                        {confirmandoAvisoId === av.id ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
                        ) : (
                          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                        )}
                        <span>LI E ESTOU CIENTE</span>
                      </button>
                    ) : minhaLeitura ? (
                      <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                        <span>
                          Ciente confirmado em {formatDataHoraAviso(minhaLeitura.lido_em)}
                        </span>
                      </span>
                    ) : null}
                  </div>

                  {/* Painel de Ciência para Administradora e Diretor */}
                  {isGestor && totalAlvo > 0 && (
                    <div className="mt-2.5 p-2.5 rounded-lg bg-white dark:bg-[#141417] border border-zinc-200/90 dark:border-zinc-800 space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <Users className="w-3.5 h-3.5 text-[#DC2626] shrink-0" />
                          <span className="text-[11px] font-bold text-[#111827] dark:text-zinc-100">
                            Lido por {confirmados.length} de {totalAlvo}{' '}
                            {totalAlvo === 1 ? 'colaborador' : 'colaboradores'}
                          </span>
                          <span className="text-[10px] font-mono tabular-nums text-zinc-500 dark:text-zinc-400">
                            ({pctLeitura}%)
                          </span>
                        </div>

                        <button
                          type="button"
                          onClick={() => toggleDetalhesLeitura(av.id)}
                          className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#DC2626] hover:underline cursor-pointer shrink-0"
                        >
                          <span>{detalhesAberto ? 'Ocultar lista' : 'Ver quem leu / pendentes'}</span>
                          {detalhesAberto ? (
                            <ChevronUp className="w-3.5 h-3.5" />
                          ) : (
                            <ChevronDown className="w-3.5 h-3.5" />
                          )}
                        </button>
                      </div>

                      <div className="w-full h-1.5 rounded-full bg-zinc-200 dark:bg-zinc-800 overflow-hidden">
                        <div
                          className={`h-full transition-all duration-300 ${
                            confirmados.length === totalAlvo
                              ? 'bg-emerald-600'
                              : 'bg-[#DC2626]'
                          }`}
                          style={{ width: `${pctLeitura}%` }}
                        />
                      </div>

                      {detalhesAberto && (
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-2 pt-1.5">
                          <div className="p-2 rounded-lg bg-emerald-50/60 dark:bg-emerald-950/20 border border-emerald-200/70 dark:border-emerald-900/50 space-y-1.5">
                            <div className="text-[10px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400 flex items-center gap-1">
                              <CheckCircle2 className="w-3 h-3 shrink-0" />
                              <span>Confirmaram leitura ({confirmados.length})</span>
                            </div>
                            {confirmados.length === 0 ? (
                              <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                                Nenhuma confirmação ainda.
                              </p>
                            ) : (
                              <ul className="space-y-1 max-h-40 overflow-y-auto">
                                {confirmados.map(({ colaborador: c, registro }) => (
                                  <li
                                    key={c.id}
                                    className="flex items-center justify-between gap-2 text-[11px]"
                                  >
                                    <span className="font-medium text-zinc-800 dark:text-zinc-200 truncate">
                                      {c.nome}
                                    </span>
                                    <span className="font-mono text-[10px] text-emerald-700 dark:text-emerald-400 shrink-0">
                                      {formatDataHoraAviso(registro.lido_em)}
                                    </span>
                                  </li>
                                ))}
                              </ul>
                            )}
                          </div>

                          <div className="p-2 rounded-lg bg-red-50/50 dark:bg-red-950/20 border border-red-200/70 dark:border-red-900/50 space-y-1.5">
                            <div className="text-[10px] font-bold uppercase tracking-wider text-[#DC2626] dark:text-red-400 flex items-center gap-1">
                              <Clock className="w-3 h-3 shrink-0" />
                              <span>Pendentes de leitura ({pendentes.length})</span>
                            </div>
                            {pendentes.length === 0 ? (
                              <p className="text-[11px] text-emerald-700 dark:text-emerald-400 font-medium">
                                Todos os colaboradores confirmaram leitura.
                              </p>
                            ) : (
                              <ul className="space-y-1 max-h-40 overflow-y-auto">
                                {pendentes.map((c) => (
                                  <li
                                    key={c.id}
                                    className="flex items-center justify-between gap-2 text-[11px]"
                                  >
                                    <span className="font-medium text-zinc-800 dark:text-zinc-200 truncate">
                                      {c.nome}
                                    </span>
                                    <span className="text-[10px] text-zinc-500 dark:text-zinc-400 shrink-0">
                                      {c.lotacao}
                                    </span>
                                  </li>
                                ))}
                              </ul>
                            )}
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Modal Limpo de Visualização / Download do Documento do Colaborador */}
      {docVisualizando && (
        <div
          className="fixed inset-0 z-50 bg-black/90 flex flex-col p-3 md:p-6 no-print"
          role="dialog"
          aria-modal="true"
          aria-label={docVisualizando.nome_documento}
          onClick={() => setDocVisualizando(null)}
        >
          <div
            className="w-full max-w-4xl mx-auto flex items-center justify-between gap-3 pb-3 text-white shrink-0"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="min-w-0">
              <div className="text-sm font-bold truncate">{docVisualizando.nome_documento}</div>
              <div className="text-[11px] text-zinc-400 truncate">
                {docVisualizando.categoria} · Enviado em{' '}
                {docVisualizando.data_upload
                  ? formatDateBR(docVisualizando.data_upload.slice(0, 10))
                  : '—'}
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <a
                href={docVisualizando.arquivo_url}
                download={docVisualizando.nome_documento}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#474A51] hover:bg-zinc-600 text-white text-xs font-semibold transition-colors"
              >
                <Download className="w-3.5 h-3.5 shrink-0" />
                <span>Baixar</span>
              </a>
              <button
                type="button"
                onClick={() => setDocVisualizando(null)}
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
            {docVisualizando.tipo_arquivo === 'application/pdf' ||
            docVisualizando.arquivo_url.startsWith('data:application/pdf') ? (
              <iframe
                src={docVisualizando.arquivo_url}
                title={docVisualizando.nome_documento}
                className="w-full h-full rounded-lg bg-white"
              />
            ) : (
              <img
                src={docVisualizando.arquivo_url}
                alt={docVisualizando.nome_documento}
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
