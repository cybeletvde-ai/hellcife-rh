import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AlertTriangle, Bell, Menu, X } from 'lucide-react';
import {
  AjusteEscala,
  Atestado,
  AvisoEmpresa,
  AvisoLeituraRegistro,
  Colaborador,
  ConfiguracaoEmpresa,
  FechamentoMensal,
  Feriado,
  FeriasProgramacao,
  HoleriteConfigurado,
  JornadaTemplate,
  MenuRoute,
  RegistroPonto,
  StatusAtestado,
  Unidade,
  isAvisoNaoLido,
  temPermissaoGestao,
} from './types/rh';
import { DEFAULT_CONFIG, DEFAULT_JORNADAS, storage } from './services/storage';
import {
  cloudSync,
  fetchAllCloudData,
  subscribeCloudRealtime,
} from './services/supabaseSync';
import { syncOfficialRecifeOffset } from './services/serverTime';
import {
  dispararAlertaAviso,
  registrarDesbloqueioAudioGlobal,
} from './utils/avisoAudio';
import { LoginScreen } from './components/LoginScreen';
import { DesktopSidebar, SidebarMenu } from './components/SidebarMenu';
import { OfflineIndicator } from './components/OfflineIndicator';
import { BrandLogo } from './components/BrandLogo';
import { ColaboradorAvatar } from './components/ColaboradorAvatar';
import { SplashScreen } from './components/SplashScreen';
import { AvisoAlertaModal } from './components/AvisoAlertaModal';
import { MarcacoesAoVivoPanel } from './components/MarcacoesAoVivoPanel';
import { PontoView } from './components/views/PontoView';
import { EspelhoView } from './components/views/EspelhoView';
import { EscalasView, JornadasView } from './components/views/JornadasEscalasView';
import { BancoHorasView, HorasExtrasView } from './components/views/ExtrasBancoView';
import { HoleriteView } from './components/views/HoleriteView';
import { AtestadosView, InformacoesView } from './components/views/AtestadosInfoView';
import { FechamentoView, RelatorioView, RetribuicaoView } from './components/views/RHViews';
import { RHAtestadosView } from './components/views/RHAtestadosView';
import { ConfiguracaoHoleriteView } from './components/views/ConfiguracaoHoleriteView';
import { ProgramacaoFeriasView } from './components/views/ProgramacaoFeriasView';
import { MinhasFeriasView } from './components/views/MinhasFeriasView';
import {
  ColaboradoresCrudView,
  ConfiguracoesView,
  ImportarNotificacoesView,
  LocalizacaoView,
} from './components/views/SistemaViews';
import { CadastroEmpresaView } from './components/views/CadastroEmpresaView';

const ROTAS_VALIDAS: MenuRoute[] = [
  'ponto',
  'espelho',
  'jornadas',
  'escalas',
  'horas-extras',
  'banco-horas',
  'holerite',
  'atestados',
  'minhas-ferias',
  'informacoes',
  'rh-ao-vivo',
  'rh-atestados',
  'rh-fechamento',
  'rh-relatorio',
  'rh-retribuicao',
  'rh-holerite-config',
  'rh-ferias',
  'sys-colaboradores',
  'sys-empresa',
  'sys-configuracoes',
  'sys-localizacao',
  'sys-importar',
];

function isRotaRestrita(rota: MenuRoute): boolean {
  return rota.startsWith('rh-') || rota.startsWith('sys-');
}

function parseRouteFromLocation(): MenuRoute {
  if (typeof window === 'undefined') return 'ponto';
  const hashSlug = window.location.hash.replace(/^#\/?/, '').trim();
  if (ROTAS_VALIDAS.includes(hashSlug as MenuRoute)) {
    return hashSlug as MenuRoute;
  }
  const pathSlug = window.location.pathname.replace(/^\/+|\/+$/g, '').trim();
  if (ROTAS_VALIDAS.includes(pathSlug as MenuRoute)) {
    return pathSlug as MenuRoute;
  }
  return 'ponto';
}

export default function App() {
  const [colaboradores, setColaboradores] = useState<Colaborador[]>([]);
  const [pontos, setPontos] = useState<RegistroPonto[]>([]);
  const [atestados, setAtestados] = useState<Atestado[]>([]);
  const [ajustes, setAjustes] = useState<AjusteEscala[]>([]);
  const [fechamentos, setFechamentos] = useState<FechamentoMensal[]>([]);
  const [feriados, setFeriados] = useState<Feriado[]>([]);
  const [jornadas, setJornadas] = useState<JornadaTemplate[]>(DEFAULT_JORNADAS);
  const [avisos, setAvisos] = useState<AvisoEmpresa[]>([]);
  const [holeritesConfigurados, setHoleritesConfigurados] = useState<HoleriteConfigurado[]>([]);
  const [feriasList, setFeriasList] = useState<FeriasProgramacao[]>([]);
  const [config, setConfig] = useState<ConfiguracaoEmpresa>(DEFAULT_CONFIG);
  const [session, setSession] = useState<{ colaboradorId: string; unidadeAtiva: Unidade } | null>(
    () => storage.getSession()
  );
  const [darkMode, setDarkMode] = useState<boolean>(() => storage.getDarkMode());

  const [menuOpen, setMenuOpen] = useState(false);
  const [activeRoute, setActiveRoute] = useState<MenuRoute>(() => parseRouteFromLocation());
  const [carregandoInicial, setCarregandoInicial] = useState(true);
  const [splashVisivel, setSplashVisivel] = useState(true);
  const [splashSaindo, setSplashSaindo] = useState(false);
  const [erroBanco, setErroBanco] = useState<string | null>(null);

  useEffect(() => {
    const fadeTimer = setTimeout(() => setSplashSaindo(true), 1500);
    const hideTimer = setTimeout(() => setSplashVisivel(false), 2000);
    return () => {
      clearTimeout(fadeTimer);
      clearTimeout(hideTimer);
    };
  }, []);

  const sincronizarNuvem = useCallback(async (ehInicial = false) => {
    try {
      const { snapshot, errorMessage } = await fetchAllCloudData();
      setColaboradores(snapshot.colaboradores);
      setPontos(snapshot.pontos);
      setAtestados(snapshot.atestados);
      setAjustes(snapshot.ajustes);
      setFechamentos(snapshot.fechamentos);
      setFeriados(snapshot.feriados);
      setJornadas(snapshot.jornadas);
      setAvisos(snapshot.avisos);
      setHoleritesConfigurados(snapshot.holeritesConfigurados);
      setFeriasList(snapshot.ferias);
      setConfig(snapshot.config);
      if (errorMessage) {
        setErroBanco(errorMessage);
      } else {
        setErroBanco(null);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Erro ao consultar dados no Supabase.';
      setErroBanco(msg);
    } finally {
      if (ehInicial) {
        setCarregandoInicial(false);
      }
    }
  }, []);

  useEffect(() => {
    return registrarDesbloqueioAudioGlobal();
  }, []);

  useEffect(() => {
    void syncOfficialRecifeOffset(true);
    void sincronizarNuvem(true);
    let lastSyncTrigger = 0;
    const dispararSync = () => {
      const now = Date.now();
      if (now - lastSyncTrigger < 600) return;
      lastSyncTrigger = now;
      void sincronizarNuvem(false);
    };

    const unsub = subscribeCloudRealtime(
      () => {
        void sincronizarNuvem(false);
      },
      (novoAviso) => {
        setAvisos((prev) =>
          prev.some((item) => item.id === novoAviso.id) ? prev : [novoAviso, ...prev]
        );
        const colab = colaboradorAtualRef.current;
        if (
          colab &&
          isAvisoNaoLido(novoAviso, colab) &&
          !avisosDisparadosModalRef.current.has(novoAviso.id)
        ) {
          avisosDisparadosModalRef.current.add(novoAviso.id);
          setAvisoModalId(novoAviso.id);
          dispararAlertaAviso(novoAviso.id);
        }
      }
    );
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        dispararSync();
      }
    };

    window.addEventListener('online', dispararSync);
    window.addEventListener('focus', dispararSync);
    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => {
      unsub();
      window.removeEventListener('online', dispararSync);
      window.removeEventListener('focus', dispararSync);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [sincronizarNuvem]);

  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    storage.saveDarkMode(darkMode);
  }, [darkMode]);

  const colaboradorAtual = useMemo(() => {
    if (!session) return null;
    return colaboradores.find((c) => c.id === session.colaboradorId && c.ativo) || null;
  }, [session, colaboradores]);

  const colaboradorAtualRef = useRef<Colaborador | null>(null);
  useEffect(() => {
    colaboradorAtualRef.current = colaboradorAtual;
  }, [colaboradorAtual]);

  useEffect(() => {
    if (!carregandoInicial && session && !colaboradorAtual) {
      setSession(null);
      storage.saveSession(null);
    }
  }, [carregandoInicial, session, colaboradorAtual]);

  const isGestorAtual = useMemo(
    () => (colaboradorAtual ? temPermissaoGestao(colaboradorAtual.funcao) : false),
    [colaboradorAtual]
  );

  const [avisoModalId, setAvisoModalId] = useState<string | null>(null);
  const avisosDisparadosModalRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    avisosDisparadosModalRef.current = new Set();
    setAvisoModalId(null);
  }, [colaboradorAtual?.id]);

  const avisosNaoLidos = useMemo(() => {
    if (!colaboradorAtual) return [];
    return avisos
      .filter((av) => isAvisoNaoLido(av, colaboradorAtual))
      .sort((a, b) => b.criadoEm.localeCompare(a.criadoEm));
  }, [avisos, colaboradorAtual]);

  useEffect(() => {
    if (!colaboradorAtual || carregandoInicial || splashVisivel) return;
    const naoDisparados = avisosNaoLidos.filter(
      (av) => !avisosDisparadosModalRef.current.has(av.id)
    );
    if (naoDisparados.length > 0) {
      naoDisparados.forEach((av) => avisosDisparadosModalRef.current.add(av.id));
      setAvisoModalId(naoDisparados[0].id);
    }
  }, [colaboradorAtual, carregandoInicial, splashVisivel, avisosNaoLidos]);

  const avisoModalAtivo = useMemo(() => {
    if (!avisoModalId) return null;
    return avisosNaoLidos.find((av) => av.id === avisoModalId) || null;
  }, [avisoModalId, avisosNaoLidos]);

  const navegarParaRota = (rota: MenuRoute) => {
    const rotaDestino: MenuRoute = !isGestorAtual && isRotaRestrita(rota) ? 'ponto' : rota;
    setActiveRoute(rotaDestino);
    if (typeof window !== 'undefined') {
      const targetHash = `#${rotaDestino}`;
      if (window.location.hash !== targetHash) {
        window.history.replaceState(null, '', `/${targetHash}`);
      }
    }
  };

  useEffect(() => {
    const sincronizarRotaUrl = () => {
      const rotaUrl = parseRouteFromLocation();
      if (colaboradorAtual && !isGestorAtual && isRotaRestrita(rotaUrl)) {
        setActiveRoute('ponto');
        window.history.replaceState(null, '', '/#ponto');
        return;
      }
      setActiveRoute(rotaUrl);
    };

    window.addEventListener('hashchange', sincronizarRotaUrl);
    window.addEventListener('popstate', sincronizarRotaUrl);
    return () => {
      window.removeEventListener('hashchange', sincronizarRotaUrl);
      window.removeEventListener('popstate', sincronizarRotaUrl);
    };
  }, [colaboradorAtual, isGestorAtual]);

  useEffect(() => {
    if (!colaboradorAtual) return;
    if (!isGestorAtual && isRotaRestrita(activeRoute)) {
      setActiveRoute('ponto');
      if (typeof window !== 'undefined') {
        window.history.replaceState(null, '', '/#ponto');
      }
    } else if (typeof window !== 'undefined') {
      const targetHash = `#${activeRoute}`;
      if (window.location.hash !== targetHash || window.location.pathname !== '/') {
        window.history.replaceState(null, '', `/${targetHash}`);
      }
    }
  }, [colaboradorAtual, isGestorAtual, activeRoute]);

  const unidadeAtiva: Unidade = useMemo(() => {
    if (!colaboradorAtual) return 'Recife';
    if (colaboradorAtual.lotacao === 'Ambas') {
      return session?.unidadeAtiva || 'Recife';
    }
    return colaboradorAtual.lotacao;
  }, [colaboradorAtual, session]);

  const jornadaAtual = useMemo(() => {
    if (!colaboradorAtual) return jornadas[0];
    return jornadas.find((j) => j.id === colaboradorAtual.jornadaId) || jornadas[0];
  }, [colaboradorAtual, jornadas]);

  const handleLogin = (colab: Colaborador, unidade: Unidade) => {
    const novaSession = { colaboradorId: colab.id, unidadeAtiva: unidade };
    setSession(novaSession);
    storage.saveSession(novaSession);
    setActiveRoute('ponto');
    if (typeof window !== 'undefined') {
      window.history.replaceState(null, '', '/#ponto');
    }
  };

  const executarGravacao = async (acao: () => Promise<void>): Promise<boolean> => {
    setErroBanco(null);
    try {
      await acao();
      return true;
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Erro desconhecido ao gravar dados no Supabase.';
      setErroBanco(msg);
      return false;
    }
  };

  const handlePrimeiroAcesso = async (novoColab: Colaborador, unidade: Unidade): Promise<boolean> => {
    const ok = await executarGravacao(() => cloudSync.insertColaborador(novoColab));
    if (!ok) return false;
    setColaboradores((prev) => [...prev, novoColab]);
    handleLogin(novoColab, unidade);
    return true;
  };

  const handleLogout = () => {
    setSession(null);
    storage.saveSession(null);
    setMenuOpen(false);
    setActiveRoute('ponto');
    if (typeof window !== 'undefined') {
      window.history.replaceState(null, '', '/#ponto');
    }
  };

  const handleRegistrarPonto = async (reg: RegistroPonto): Promise<RegistroPonto | null> => {
    setErroBanco(null);
    try {
      const gravado = await cloudSync.insertPonto(reg);
      setPontos((prev) => [...prev, gravado]);
      return gravado;
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Erro desconhecido ao gravar registo de ponto no Supabase.';
      setErroBanco(msg);
      return null;
    }
  };

  const handleAtualizarPonto = async (reg: RegistroPonto): Promise<boolean> => {
    setErroBanco(null);
    try {
      const atualizado = await cloudSync.updatePonto(reg);
      setPontos((prev) => prev.map((p) => (p.id === atualizado.id ? atualizado : p)));
      return true;
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Erro desconhecido ao atualizar registo de ponto no Supabase.';
      setErroBanco(msg);
      return false;
    }
  };

  const handleRemoverPonto = async (id: string): Promise<boolean> => {
    const ok = await executarGravacao(() => cloudSync.deletePonto(id));
    if (!ok) return false;
    setPontos((prev) => prev.filter((p) => p.id !== id));
    return true;
  };

  const handleAdicionarAtestado = async (novo: Atestado): Promise<boolean> => {
    const ok = await executarGravacao(() => cloudSync.insertAtestado(novo));
    if (!ok) return false;
    setAtestados((prev) => [novo, ...prev]);
    return true;
  };

  const handleAtualizarAtestado = async (id: string, status: StatusAtestado): Promise<boolean> => {
    const atestadoAlvo = atestados.find((a) => a.id === id);
    const observacaoRh =
      status === 'Aprovado'
        ? `Aprovado e abonado por ${colaboradorAtual?.nome || 'RH'}`
        : status === 'Recusado'
          ? `Rejeitado por ${colaboradorAtual?.nome || 'RH'}`
          : undefined;

    const ok = await executarGravacao(() =>
      cloudSync.updateAtestadoStatus(id, status, observacaoRh)
    );
    if (!ok) return false;

    setAtestados((prev) =>
      prev.map((a) => (a.id === id ? { ...a, status, observacaoRh } : a))
    );

    if (status === 'Aprovado' && atestadoAlvo) {
      const start = atestadoAlvo.dataInicio;
      const end =
        atestadoAlvo.dataFim && atestadoAlvo.dataFim >= start ? atestadoAlvo.dataFim : start;
      const [sy, sm, sd] = start.split('-').map((n) => parseInt(n, 10));
      const [ey, em, ed] = end.split('-').map((n) => parseInt(n, 10));

      const datasPeriodo: string[] = [];
      if (sy && sm && sd && ey && em && ed) {
        const cur = new Date(sy, sm - 1, sd);
        const limit = new Date(ey, em - 1, ed);
        let safety = 0;
        while (cur <= limit && safety < 60) {
          const y = cur.getFullYear();
          const m = String(cur.getMonth() + 1).padStart(2, '0');
          const d = String(cur.getDate()).padStart(2, '0');
          datasPeriodo.push(`${y}-${m}-${d}`);
          cur.setDate(cur.getDate() + 1);
          safety += 1;
        }
      }
      if (datasPeriodo.length === 0 && start) {
        datasPeriodo.push(start);
      }

      const motivoAbono =
        atestadoAlvo.tipo === 'Atestado Médico'
          ? `Abono automático · Atestado Médico aprovado (${colaboradorAtual?.nome || 'RH'})`
          : `Abono automático · Justificativa de Atraso aprovada (${
              atestadoAlvo.minutosAbonados ? `${atestadoAlvo.minutosAbonados} min · ` : ''
            }${colaboradorAtual?.nome || 'RH'})`;

      const novosAjustes: AjusteEscala[] = datasPeriodo.map((data) => {
        const existente = ajustes.find(
          (a) => a.colaboradorId === atestadoAlvo.colaboradorId && a.data === data
        );
        return {
          id: existente?.id || `aj-abono-${atestadoAlvo.id}-${data}`,
          colaboradorId: atestadoAlvo.colaboradorId,
          data,
          tipo: 'normal',
          motivo: motivoAbono,
        };
      });

      const okAjuste = await executarGravacao(() =>
        cloudSync.upsertAjustesBatch(novosAjustes)
      );
      if (okAjuste && novosAjustes.length > 0) {
        setAjustes((prev) => {
          const datasSet = new Set(novosAjustes.map((a) => `${a.colaboradorId}__${a.data}`));
          const restantes = prev.filter(
            (a) => !datasSet.has(`${a.colaboradorId}__${a.data}`)
          );
          return [...restantes, ...novosAjustes];
        });
      }
    }

    return true;
  };

  const handleSalvarAjuste = async (ajuste: AjusteEscala): Promise<boolean> => {
    const ok = await executarGravacao(() => cloudSync.upsertAjuste(ajuste));
    if (!ok) return false;
    setAjustes((prev) => [
      ...prev.filter((a) => !(a.colaboradorId === ajuste.colaboradorId && a.data === ajuste.data)),
      ajuste,
    ]);
    return true;
  };

  const handleRemoverAjuste = async (id: string): Promise<boolean> => {
    const ok = await executarGravacao(() => cloudSync.deleteAjuste(id));
    if (!ok) return false;
    setAjustes((prev) => prev.filter((a) => a.id !== id));
    return true;
  };

  const handleAlternarFechamento = async (
    mes: string,
    unidade: 'Todas' | Unidade
  ): Promise<boolean> => {
    const existe = fechamentos.some((f) => f.mes === mes && f.unidade === unidade);
    const novoFechamento: FechamentoMensal | undefined = existe
      ? undefined
      : {
          mes,
          unidade,
          fechadoEm: new Date().toISOString(),
          fechadoPor: colaboradorAtual?.nome || 'RH',
        };
    const ok = await executarGravacao(() =>
      cloudSync.toggleFechamento(mes, unidade, novoFechamento)
    );
    if (!ok) return false;
    if (existe) {
      setFechamentos((prev) => prev.filter((f) => !(f.mes === mes && f.unidade === unidade)));
    } else if (novoFechamento) {
      setFechamentos((prev) => [...prev, novoFechamento]);
    }
    return true;
  };

  const handleSalvarColaborador = async (colab: Colaborador): Promise<boolean> => {
    const ok = await executarGravacao(() => cloudSync.upsertColaborador(colab));
    if (!ok) return false;
    setColaboradores((prev) => {
      const existe = prev.some((c) => c.id === colab.id);
      return existe ? prev.map((c) => (c.id === colab.id ? colab : c)) : [...prev, colab];
    });
    return true;
  };

  const handleAlternarAtivoColaborador = async (id: string): Promise<boolean> => {
    const atual = colaboradores.find((c) => c.id === id);
    const novoAtivo = atual ? !atual.ativo : false;
    const ok = await executarGravacao(() => cloudSync.toggleColaboradorAtivo(id, novoAtivo));
    if (!ok) return false;
    setColaboradores((prev) => prev.map((c) => (c.id === id ? { ...c, ativo: novoAtivo } : c)));
    return true;
  };

  const handleAtualizarBiometriaColaborador = async (
    id: string,
    payload: {
      credentialId: string;
      dispositivo: string;
      ativadaEm: string;
    } | null
  ): Promise<boolean> => {
    const ok = await executarGravacao(() =>
      cloudSync.updateColaboradorBiometria(id, {
        credentialId: payload ? payload.credentialId : null,
        dispositivo: payload ? payload.dispositivo : null,
        ativadaEm: payload ? payload.ativadaEm : null,
      })
    );
    if (!ok) return false;
    setColaboradores((prev) =>
      prev.map((c) =>
        c.id === id
          ? {
              ...c,
              biometriaCredentialId: payload ? payload.credentialId : undefined,
              biometriaDispositivo: payload ? payload.dispositivo : undefined,
              biometriaAtivadaEm: payload ? payload.ativadaEm : undefined,
            }
          : c
      )
    );
    return true;
  };

  const handleAtualizarFotoColaborador = async (
    id: string,
    fotoUrl: string | null
  ): Promise<boolean> => {
    const ok = await executarGravacao(() => cloudSync.updateColaboradorFoto(id, fotoUrl));
    if (!ok) return false;
    setColaboradores((prev) =>
      prev.map((c) =>
        c.id === id
          ? {
              ...c,
              fotoUrl: fotoUrl || undefined,
            }
          : c
      )
    );
    return true;
  };

  const handleImportarColaboradores = async (novos: Colaborador[]): Promise<boolean> => {
    const ok = await executarGravacao(() => cloudSync.insertColaboradoresBatch(novos));
    if (!ok) return false;
    setColaboradores((prev) => [...prev, ...novos]);
    return true;
  };

  const handleSalvarConfig = async (cfg: ConfiguracaoEmpresa): Promise<boolean> => {
    const ok = await executarGravacao(() => cloudSync.saveConfig(cfg));
    if (!ok) return false;
    setConfig(cfg);
    return true;
  };

  const handleSalvarFeriados = async (list: Feriado[]): Promise<boolean> => {
    const anteriores = feriados;
    const ok = await executarGravacao(() => cloudSync.syncFeriados(anteriores, list));
    if (!ok) return false;
    setFeriados(list);
    return true;
  };

  const handleAdicionarAviso = async (aviso: AvisoEmpresa): Promise<boolean> => {
    const ok = await executarGravacao(() => cloudSync.insertAviso(aviso));
    if (!ok) return false;
    avisosDisparadosModalRef.current.add(aviso.id);
    setAvisos((prev) => [aviso, ...prev]);
    return true;
  };

  const handleConfirmarLeituraAviso = async (aviso: AvisoEmpresa): Promise<boolean> => {
    if (!colaboradorAtual) return false;
    const leitura: AvisoLeituraRegistro = {
      colaborador_id: colaboradorAtual.id,
      nome: colaboradorAtual.nome,
      lido_em: new Date().toISOString(),
    };
    setErroBanco(null);
    try {
      const atualizado = await cloudSync.confirmarLeituraAviso(aviso.id, leitura);
      setAvisos((prev) =>
        prev.map((item) => {
          if (item.id !== aviso.id) return item;
          if (atualizado) return atualizado;
          const existentes = item.lidoPor || [];
          const jaExiste = existentes.some((r) => r.colaborador_id === leitura.colaborador_id);
          return {
            ...item,
            lidoPor: jaExiste ? existentes : [...existentes, leitura],
          };
        })
      );
      setAvisoModalId(null);
      return true;
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Erro ao registrar confirmação de leitura do aviso no Supabase.';
      setErroBanco(msg);
      return false;
    }
  };

  const handleRemoverAviso = async (avisoId: string): Promise<boolean> => {
    const ok = await executarGravacao(() => cloudSync.deleteAviso(avisoId));
    if (!ok) return false;
    setAvisos((prev) => prev.filter((a) => a.id !== avisoId));
    if (avisoModalId === avisoId) {
      setAvisoModalId(null);
    }
    return true;
  };

  const handleSalvarHoleriteConfigurado = async (
    cfg: HoleriteConfigurado
  ): Promise<boolean> => {
    setErroBanco(null);
    try {
      const gravado = await cloudSync.upsertHoleriteConfigurado(cfg);
      setHoleritesConfigurados((prev) => [
        gravado,
        ...prev.filter(
          (h) => !(h.colaboradorId === gravado.colaboradorId && h.mes === gravado.mes)
        ),
      ]);
      return true;
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Erro desconhecido ao salvar configuração do holerite no Supabase.';
      setErroBanco(msg);
      return false;
    }
  };

  const handleSalvarFerias = async (
    registro: FeriasProgramacao,
    ehEdicao: boolean
  ): Promise<boolean> => {
    setErroBanco(null);
    try {
      const gravado = ehEdicao
        ? await cloudSync.updateFerias(registro)
        : await cloudSync.insertFerias(registro);
      setFeriasList((prev) => {
        const semAntigo = prev.filter((f) => f.id !== gravado.id);
        return [gravado, ...semAntigo];
      });
      return true;
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Erro desconhecido ao salvar programação de férias no Supabase.';
      setErroBanco(msg);
      return false;
    }
  };

  const handleRemoverFerias = async (id: string): Promise<boolean> => {
    const ok = await executarGravacao(() => cloudSync.deleteFerias(id));
    if (!ok) return false;
    setFeriasList((prev) => prev.filter((f) => f.id !== id));
    return true;
  };

  const bannerErroSupabase = erroBanco ? (
    <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-[60] w-[calc(100%-24px)] max-w-[390px] rounded-xl bg-red-600 text-white px-3 py-2.5 shadow-2xl border border-red-400/50 flex items-start gap-2 text-xs no-print">
      <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
      <div className="flex-1 min-w-0">
        <div className="font-bold">Erro de Banco de Dados (Supabase)</div>
        <div className="text-[11px] text-red-50 break-words leading-snug mt-0.5">
          {erroBanco}
        </div>
      </div>
      <button
        type="button"
        onClick={() => setErroBanco(null)}
        className="p-1 rounded-md hover:bg-red-700 cursor-pointer shrink-0"
        aria-label="Fechar notificação de erro"
      >
        <X className="w-3.5 h-3.5" />
      </button>
    </div>
  ) : null;

  const splashOverlay = splashVisivel ? <SplashScreen fadingOut={splashSaindo} /> : null;

  if (carregandoInicial) {
    return (
      <>
        <div className="min-h-screen bg-[#09090B] text-zinc-100 flex flex-col items-center justify-center px-4">
          <BrandLogo />
          <p className="mt-4 text-xs text-zinc-400">Conectando ao Supabase...</p>
        </div>
        {splashOverlay}
      </>
    );
  }

  if (!colaboradorAtual) {
    return (
      <>
        <LoginScreen
          colaboradores={colaboradores}
          defaultUnidade="Recife"
          onLogin={handleLogin}
          onPrimeiroAcesso={handlePrimeiroAcesso}
        />
        {bannerErroSupabase}
        <OfflineIndicator />
        {splashOverlay}
      </>
    );
  }

  const isGestor = isGestorAtual;
  const atestadosPendentesCount = atestados.filter((a) => a.status === 'Pendente').length;

  const rotaSegura: MenuRoute =
    !isGestor && isRotaRestrita(activeRoute) ? 'ponto' : activeRoute;

  return (
    <div className="min-h-screen bg-[#121214] text-zinc-100 flex flex-col lg:flex-row">
      {/* Menu Lateral Fixo no Computador (lg+) */}
      <DesktopSidebar
        activeRoute={rotaSegura}
        onNavigate={navegarParaRota}
        colaborador={colaboradorAtual}
        darkMode={darkMode}
        onToggleDarkMode={() => setDarkMode((v) => !v)}
        onLogout={handleLogout}
        atestadosPendentesCount={atestadosPendentesCount}
        avisosNaoLidosCount={avisosNaoLidos.length}
      />

      <div className="flex-1 min-w-0 flex flex-col">
        {/* Cabeçalho Superior (#09090B) */}
        <header className="sticky top-0 z-30 bg-[#09090B] border-b border-zinc-800/80 no-print">
          <div className="w-full max-w-[430px] md:max-w-3xl lg:max-w-5xl mx-auto px-3 md:px-6 lg:px-8 py-2.5 grid grid-cols-[40px_1fr_40px] lg:flex lg:items-center lg:justify-between items-center">
            <button
              type="button"
              onClick={() => setMenuOpen(true)}
              className="relative lg:hidden p-2 -ml-1.5 rounded-lg text-zinc-200 hover:bg-zinc-800 cursor-pointer min-h-[40px] min-w-[40px] flex items-center justify-center"
              aria-label="Abrir menu"
            >
              <Menu className="w-5 h-5" />
              {avisosNaoLidos.length > 0 && (
                <span className="absolute top-1.5 right-1.5 flex h-2 w-2">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-80" />
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-[#DC2626]" />
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => navegarParaRota('ponto')}
              className="cursor-pointer flex items-center justify-center lg:hidden"
            >
              <BrandLogo />
            </button>

            <button
              type="button"
              onClick={() => navegarParaRota('informacoes')}
              className="hidden lg:flex items-center gap-2.5 text-xs text-zinc-300 hover:text-white transition-colors cursor-pointer"
              title="Ver ou alterar meus dados e foto de perfil"
            >
              <ColaboradorAvatar
                nome={colaboradorAtual.nome}
                fotoUrl={colaboradorAtual.fotoUrl}
                size="xs"
              />
              <span className="font-semibold text-white">{colaboradorAtual.nome}</span>
              <span className="text-zinc-600">·</span>
              <span className="text-zinc-400">{colaboradorAtual.funcao}</span>
            </button>

            <div className="hidden lg:flex items-center gap-2 text-xs">
              <span className="px-2.5 py-1 rounded-md bg-zinc-900 border border-zinc-800 text-zinc-300 font-medium">
                Lotação: <strong className="text-white">{colaboradorAtual.lotacao}</strong>
              </span>
            </div>

            <button
              type="button"
              onClick={() => navegarParaRota('informacoes')}
              className="lg:hidden justify-self-end cursor-pointer rounded-full focus:outline-none focus:ring-2 focus:ring-[#DC2626]"
              title="Meu perfil e foto"
              aria-label="Abrir perfil e foto do colaborador"
            >
              <ColaboradorAvatar
                nome={colaboradorAtual.nome}
                fotoUrl={colaboradorAtual.fotoUrl}
                size="xs"
              />
            </button>
          </div>
        </header>

        {/* Nível 2 — Faixa de Aviso Clicável no Topo */}
        {avisosNaoLidos.length > 0 && (
          <button
            type="button"
            onClick={() => setAvisoModalId(avisosNaoLidos[0].id)}
            className="w-full bg-[#DC2626] hover:bg-red-700 text-white border-b border-red-400/40 px-3 py-2 text-center text-xs font-bold flex items-center justify-center gap-2 cursor-pointer transition-colors shadow-sm no-print"
          >
            <Bell className="w-3.5 h-3.5 shrink-0 animate-bounce" />
            <span>
              🔔 Você possui {avisosNaoLidos.length}{' '}
              {avisosNaoLidos.length === 1 ? 'novo comunicado' : 'novos comunicados'} da empresa — Clique para ler
            </span>
          </button>
        )}

        {/* Conteúdo Principal Responsivo (Telemóvel, Tablet e Computador) */}
        <main className="flex-1 w-full max-w-[430px] md:max-w-3xl lg:max-w-5xl mx-auto px-3 md:px-6 lg:px-8 py-3 md:py-5 overflow-x-hidden print-only-full">
        {rotaSegura === 'ponto' && (
          <PontoView
            colaborador={colaboradorAtual}
            unidadeAtiva={unidadeAtiva}
            pontos={pontos.filter((p) => p.colaboradorId === colaboradorAtual.id)}
            jornada={jornadaAtual}
            ajustes={ajustes.filter((a) => a.colaboradorId === colaboradorAtual.id)}
            feriados={feriados}
            atestados={atestados.filter((a) => a.colaboradorId === colaboradorAtual.id)}
            config={config}
            ferias={feriasList.filter((f) => f.colaboradorId === colaboradorAtual.id)}
            onRegistrarPonto={handleRegistrarPonto}
            onAtualizarBiometria={handleAtualizarBiometriaColaborador}
          />
        )}

        {rotaSegura === 'espelho' && (
          <EspelhoView
            colaborador={colaboradorAtual}
            unidadeAtiva={unidadeAtiva}
            pontos={pontos}
            jornada={jornadaAtual}
            ajustes={ajustes}
            feriados={feriados}
            atestados={atestados}
            config={config}
            ferias={feriasList}
          />
        )}

        {rotaSegura === 'jornadas' && (
          <JornadasView colaborador={colaboradorAtual} jornada={jornadaAtual} />
        )}

        {rotaSegura === 'escalas' && (
          <EscalasView
            colaborador={colaboradorAtual}
            unidadeAtiva={unidadeAtiva}
            pontos={pontos}
            jornada={jornadaAtual}
            ajustes={ajustes}
            feriados={feriados}
            atestados={atestados}
            config={config}
            ferias={feriasList}
          />
        )}

        {rotaSegura === 'horas-extras' && (
          <HorasExtrasView
            colaborador={colaboradorAtual}
            unidadeAtiva={unidadeAtiva}
            pontos={pontos}
            jornada={jornadaAtual}
            ajustes={ajustes}
            feriados={feriados}
            atestados={atestados}
            fechamentos={fechamentos}
            config={config}
            ferias={feriasList}
          />
        )}

        {rotaSegura === 'banco-horas' && (
          <BancoHorasView
            colaborador={colaboradorAtual}
            unidadeAtiva={unidadeAtiva}
            pontos={pontos}
            jornada={jornadaAtual}
            ajustes={ajustes}
            feriados={feriados}
            atestados={atestados}
            fechamentos={fechamentos}
            config={config}
            ferias={feriasList}
          />
        )}

        {rotaSegura === 'holerite' && (
          <HoleriteView
            colaborador={colaboradorAtual}
            unidadeAtiva={unidadeAtiva}
            pontos={pontos}
            jornada={jornadaAtual}
            ajustes={ajustes}
            feriados={feriados}
            atestados={atestados}
            config={config}
            holeritesConfigurados={holeritesConfigurados}
            ferias={feriasList}
          />
        )}

        {rotaSegura === 'atestados' && (
          <AtestadosView
            colaborador={colaboradorAtual}
            atestados={atestados}
            onAdicionarAtestado={handleAdicionarAtestado}
          />
        )}

        {rotaSegura === 'minhas-ferias' && (
          <MinhasFeriasView
            colaborador={colaboradorAtual}
            ferias={feriasList.filter((f) => f.colaboradorId === colaboradorAtual.id)}
            config={config}
            unidadeAtiva={unidadeAtiva}
          />
        )}

        {rotaSegura === 'informacoes' && (
          <InformacoesView
            colaborador={colaboradorAtual}
            unidadeAtiva={unidadeAtiva}
            avisos={avisos}
            colaboradores={colaboradores}
            onAdicionarAviso={handleAdicionarAviso}
            onConfirmarLeituraAviso={handleConfirmarLeituraAviso}
            onRemoverAviso={isGestor ? handleRemoverAviso : undefined}
            onAtualizarFoto={(fotoUrl) =>
              handleAtualizarFotoColaborador(colaboradorAtual.id, fotoUrl)
            }
          />
        )}

        {rotaSegura === 'rh-ao-vivo' && isGestor && (
          <MarcacoesAoVivoPanel
            colaboradorAtual={colaboradorAtual}
            colaboradores={colaboradores}
            unidadeAtiva={unidadeAtiva}
            pontos={pontos}
            jornadas={jornadas}
            ajustes={ajustes}
            feriados={feriados}
            atestados={atestados}
            config={config}
            ferias={feriasList}
            onRegistrarPonto={handleRegistrarPonto}
            onAtualizarPonto={handleAtualizarPonto}
            onRemoverPonto={handleRemoverPonto}
            onAdicionarAtestado={handleAdicionarAtestado}
          />
        )}

        {rotaSegura === 'rh-atestados' && isGestor && (
          <RHAtestadosView
            colaboradorAtual={colaboradorAtual}
            colaboradores={colaboradores}
            atestados={atestados}
            onAtualizarAtestado={handleAtualizarAtestado}
          />
        )}

        {rotaSegura === 'rh-fechamento' && isGestor && (
          <FechamentoView
            colaboradorAtual={colaboradorAtual}
            colaboradores={colaboradores}
            unidadeAtiva={unidadeAtiva}
            pontos={pontos}
            jornadas={jornadas}
            ajustes={ajustes}
            feriados={feriados}
            atestados={atestados}
            fechamentos={fechamentos}
            config={config}
            onAtualizarAtestado={handleAtualizarAtestado}
            onSalvarAjuste={handleSalvarAjuste}
            onRemoverAjuste={handleRemoverAjuste}
            onAlternarFechamento={handleAlternarFechamento}
            onRegistrarPonto={handleRegistrarPonto}
          />
        )}

        {rotaSegura === 'rh-relatorio' && isGestor && (
          <RelatorioView
            colaboradorAtual={colaboradorAtual}
            colaboradores={colaboradores}
            unidadeAtiva={unidadeAtiva}
            pontos={pontos}
            jornadas={jornadas}
            ajustes={ajustes}
            feriados={feriados}
            atestados={atestados}
            fechamentos={fechamentos}
            config={config}
            ferias={feriasList}
          />
        )}

        {rotaSegura === 'rh-retribuicao' && isGestor && (
          <RetribuicaoView
            colaboradorAtual={colaboradorAtual}
            colaboradores={colaboradores}
            unidadeAtiva={unidadeAtiva}
            pontos={pontos}
            jornadas={jornadas}
            ajustes={ajustes}
            feriados={feriados}
            atestados={atestados}
            fechamentos={fechamentos}
            config={config}
            holeritesConfigurados={holeritesConfigurados}
            ferias={feriasList}
          />
        )}

        {rotaSegura === 'rh-holerite-config' && isGestor && (
          <ConfiguracaoHoleriteView
            colaboradorAtual={colaboradorAtual}
            colaboradores={colaboradores}
            unidadeAtiva={unidadeAtiva}
            pontos={pontos}
            jornadas={jornadas}
            ajustes={ajustes}
            feriados={feriados}
            atestados={atestados}
            config={config}
            holeritesConfigurados={holeritesConfigurados}
            ferias={feriasList}
            onSalvarHoleriteConfigurado={handleSalvarHoleriteConfigurado}
          />
        )}

        {rotaSegura === 'rh-ferias' && isGestor && (
          <ProgramacaoFeriasView
            colaboradorAtual={colaboradorAtual}
            colaboradores={colaboradores}
            feriados={feriados}
            ferias={feriasList}
            config={config}
            unidadeAtiva={unidadeAtiva}
            onSalvarFerias={handleSalvarFerias}
            onRemoverFerias={handleRemoverFerias}
          />
        )}

        {rotaSegura === 'sys-colaboradores' && isGestor && (
          <ColaboradoresCrudView
            colaboradorAtual={colaboradorAtual}
            colaboradores={colaboradores}
            jornadas={jornadas}
            onSalvarColaborador={handleSalvarColaborador}
            onAlternarAtivo={handleAlternarAtivoColaborador}
            onRedefinirBiometria={(id) => handleAtualizarBiometriaColaborador(id, null)}
          />
        )}

        {rotaSegura === 'sys-empresa' && isGestor && (
          <CadastroEmpresaView config={config} onSalvarConfig={handleSalvarConfig} />
        )}

        {rotaSegura === 'sys-configuracoes' && isGestor && (
          <ConfiguracoesView
            config={config}
            feriados={feriados}
            onSalvarConfig={handleSalvarConfig}
            onSalvarFeriados={handleSalvarFeriados}
          />
        )}

        {rotaSegura === 'sys-localizacao' && isGestor && (
          <LocalizacaoView config={config} onSalvarConfig={handleSalvarConfig} />
        )}

        {rotaSegura === 'sys-importar' && isGestor && (
          <ImportarNotificacoesView
            colaboradores={colaboradores}
            config={config}
            onImportarColaboradores={handleImportarColaboradores}
            onSalvarConfig={handleSalvarConfig}
          />
        )}
      </main>

      <SidebarMenu
        isOpen={menuOpen}
        onClose={() => setMenuOpen(false)}
        activeRoute={rotaSegura}
        onNavigate={navegarParaRota}
        colaborador={colaboradorAtual}
        darkMode={darkMode}
        onToggleDarkMode={() => setDarkMode((v) => !v)}
        onLogout={handleLogout}
        atestadosPendentesCount={atestadosPendentesCount}
        avisosNaoLidosCount={avisosNaoLidos.length}
      />

      <AvisoAlertaModal
        aviso={avisoModalAtivo}
        totalNaoLidos={avisosNaoLidos.length}
        onConfirmarCiencia={handleConfirmarLeituraAviso}
        onFecharTemporariamente={() => setAvisoModalId(null)}
      />

      {bannerErroSupabase}
      <OfflineIndicator />
      {splashOverlay}
      </div>
    </div>
  );
}
