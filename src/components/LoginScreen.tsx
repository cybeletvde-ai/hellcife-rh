import React, { useEffect, useRef, useState } from 'react';
import { Eye, EyeOff, Lock, Mail, MapPin, UserPlus, LogIn, Briefcase, User } from 'lucide-react';
import { Colaborador, DEFAULT_GRADE_SEMANAL, Lotacao, Unidade, cloneGradeSemanal } from '../types/rh';
import { getTodayStr } from '../utils/cltCalculations';
import { PWAInstallBannerCard } from './PWAInstallBannerCard';
import { LOGO_EMPRESA_SRC } from './BrandLogo';

interface LoginScreenProps {
  colaboradores: Colaborador[];
  defaultUnidade: Unidade;
  onLogin: (colab: Colaborador, unidadeAtiva: Unidade) => void;
  onPrimeiroAcesso: (novoColab: Colaborador, unidadeAtiva: Unidade) => Promise<boolean>;
}

export const LoginScreen: React.FC<LoginScreenProps> = ({
  colaboradores,
  defaultUnidade,
  onLogin,
  onPrimeiroAcesso,
}) => {
  const [modo, setModo] = useState<'login' | 'primeiro_acesso'>(
    colaboradores.length === 0 ? 'primeiro_acesso' : 'login'
  );
  const [unidadeLogin, setUnidadeLogin] = useState<Lotacao>(defaultUnidade);

  // Login state
  const [emailLogin, setEmailLogin] = useState('');
  const [senhaLogin, setSenhaLogin] = useState('');
  const [showPassLogin, setShowPassLogin] = useState(false);

  // Primeiro Acesso state
  const [nome, setNome] = useState('');
  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const [showPassCadastro, setShowPassCadastro] = useState(false);
  const [funcao, setFuncao] = useState('');
  const [lotacao, setLotacao] = useState<Lotacao>('Recife');

  const [erro, setErro] = useState('');
  const [salvandoCadastro, setSalvandoCadastro] = useState(false);
  const prevColabCountRef = useRef(colaboradores.length);

  useEffect(() => {
    if (
      prevColabCountRef.current === 0 &&
      colaboradores.length > 0 &&
      !nome &&
      !email &&
      !senha &&
      !funcao
    ) {
      setModo('login');
    }
    prevColabCountRef.current = colaboradores.length;
  }, [colaboradores.length, nome, email, senha, funcao]);

  const handleSubmitLogin = (e: React.FormEvent) => {
    e.preventDefault();
    setErro('');
    const emailNorm = emailLogin.trim().toLowerCase();
    const colab = colaboradores.find((c) => c.email.trim().toLowerCase() === emailNorm);

    if (!colab) {
      setErro('Colaborador não encontrado. Verifique o e-mail ou utilize o Primeiro Acesso.');
      return;
    }
    if (!colab.ativo) {
      setErro('Cadastro inativo. Procure o RH da sua unidade.');
      return;
    }
    if (colab.senha !== senhaLogin) {
      setErro('Senha incorreta.');
      return;
    }

    if (colab.lotacao !== 'Ambas' && colab.lotacao !== unidadeLogin) {
      setErro(`Sua lotação cadastrada é ${colab.lotacao}. Selecione a unidade correta.`);
      return;
    }

    const unidadeEfetiva: Unidade =
      colab.lotacao === 'Ambas'
        ? unidadeLogin === 'Ambas'
          ? defaultUnidade
          : unidadeLogin
        : colab.lotacao;
    onLogin(colab, unidadeEfetiva);
  };

  const handleSubmitCadastro = async (e: React.FormEvent) => {
    e.preventDefault();
    if (salvandoCadastro) return;
    setErro('');

    if (!nome.trim() || !email.trim() || !senha.trim() || !funcao.trim()) {
      setErro('Preencha todos os campos obrigatórios.');
      return;
    }

    const emailNorm = email.trim().toLowerCase();
    if (colaboradores.some((c) => c.email.trim().toLowerCase() === emailNorm)) {
      setErro('Já existe um colaborador cadastrado com este e-mail.');
      return;
    }

    const unidadeInicial: Unidade =
      lotacao === 'Ambas'
        ? unidadeLogin === 'Ambas'
          ? defaultUnidade
          : unidadeLogin
        : lotacao;

    const novo: Colaborador = {
      id: `col-${Date.now()}`,
      nome: nome.trim(),
      cpf: '',
      email: emailNorm,
      senha,
      telefone: '',
      endereco: '',
      funcao: funcao.trim(),
      lotacao,
      dataAdmissao: getTodayStr(),
      salarioBase: 1621.0,
      vaDiario: 0,
      vtDiario: 0,
      jornadaId: 'jornada-44h',
      gradeSemanal: cloneGradeSemanal(DEFAULT_GRADE_SEMANAL),
      ativo: true,
      criadoEm: new Date().toISOString(),
    };

    setSalvandoCadastro(true);
    try {
      await onPrimeiroAcesso(novo, unidadeInicial);
    } finally {
      setSalvandoCadastro(false);
    }
  };

  return (
    <div className="min-h-screen w-full bg-[#09090B] text-white flex flex-col items-center justify-center sm:p-4 md:p-6">
      {/* Contêiner Vertical 9:16 (Preenche todo o ecrã no telemóvel; frame 9:16 elegante no computador/tablet) */}
      <div className="w-full min-h-screen sm:min-h-[700px] sm:max-w-[390px] sm:mx-auto sm:rounded-[32px] sm:border sm:border-[#474A51]/50 sm:shadow-2xl overflow-hidden flex flex-col justify-between bg-gradient-to-b from-[#27292E] via-[#1B1D22] to-[#09090B]">
        {/* Topo com Fundo Grafite Escuro e Onda Orgânica Suave */}
        <header className="relative bg-[#131418] pt-8 pb-12 px-6 flex flex-col items-center justify-center text-center shrink-0 overflow-hidden">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_35%,rgba(220,38,38,0.14)_0%,transparent_65%)]"
          />

          <img
            src={LOGO_EMPRESA_SRC}
            alt="Emblema Hellcife Tattoo Supply"
            referrerPolicy="no-referrer"
            className="relative z-10 h-16 w-auto object-contain mix-blend-lighten select-none mb-2.5 drop-shadow-[0_6px_16px_rgba(220,38,38,0.28)]"
          />
          <div className="relative z-10 text-xl font-extrabold tracking-tight leading-none">
            <span className="text-[#DC2626]">HELLCIFE</span>{' '}
            <span className="text-white">RH+</span>
          </div>
          <h1 className="relative z-10 mt-1.5 text-xs font-medium text-zinc-400 tracking-wide">
            Hellcife - Sistema de Ponto e RH
          </h1>

          {/* Onda orgânica SVG suave conectando o topo ao corpo contínuo em degradê */}
          <svg
            aria-hidden="true"
            viewBox="0 0 390 48"
            preserveAspectRatio="none"
            className="pointer-events-none absolute bottom-0 left-0 w-full h-11"
          >
            <path
              d="M0,18 C95,46 215,0 390,24 L390,48 L0,48 Z"
              fill="#474A51"
              fillOpacity="0.22"
            />
            <path
              d="M0,26 C115,50 250,6 390,30 L390,48 L0,48 Z"
              fill="#27292E"
            />
          </svg>
        </header>

        {/* Corpo Contínuo em Degradê Grafite -> Preto (#27292E -> #09090B) */}
        <main className="flex-1 flex flex-col justify-between px-6 pt-2 pb-7 space-y-5 bg-gradient-to-b from-[#27292E] via-[#181A1F] to-[#09090B]">
          <div className="space-y-4">
            <PWAInstallBannerCard />

            {/* Abas Entrar / Primeiro Acesso em Pílula Escura */}
            <div className="grid grid-cols-2 gap-1 p-1 bg-[#09090B]/60 border border-[#474A51]/40 rounded-full">
              <button
                type="button"
                onClick={() => {
                  setModo('login');
                  setErro('');
                }}
                className={`min-h-[44px] py-2 px-3 text-xs font-bold rounded-full flex items-center justify-center gap-1.5 transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                  modo === 'login'
                    ? 'bg-[#DC2626] text-white shadow-md shadow-red-600/30'
                    : 'text-zinc-400 hover:text-white'
                }`}
              >
                <LogIn className="w-3.5 h-3.5 shrink-0" />
                <span>Entrar</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setModo('primeiro_acesso');
                  setErro('');
                }}
                className={`min-h-[44px] py-2 px-3 text-xs font-bold rounded-full flex items-center justify-center gap-1.5 transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                  modo === 'primeiro_acesso'
                    ? 'bg-[#DC2626] text-white shadow-md shadow-red-600/30'
                    : 'text-zinc-400 hover:text-white'
                }`}
              >
                <UserPlus className="w-3.5 h-3.5 shrink-0" />
                <span>Primeiro Acesso</span>
              </button>
            </div>

            {erro && (
              <div
                role="alert"
                className="rounded-xl bg-red-950/60 border border-[#DC2626]/50 px-3.5 py-2.5 text-xs text-red-200 font-medium"
              >
                {erro}
              </div>
            )}
          </div>

          {modo === 'login' ? (
            <form
              onSubmit={handleSubmitLogin}
              className="flex-1 flex flex-col justify-between space-y-5 pt-1"
            >
              <div className="space-y-4">
                <div>
                  <h2 className="text-base font-bold text-white">
                    Acesso do Colaborador
                  </h2>
                  <p className="text-xs text-zinc-400 mt-0.5">
                    Informe seu e-mail e senha para registrar o ponto.
                  </p>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-zinc-300 mb-2">
                    Unidade selecionada
                  </label>
                  <div className="grid grid-cols-3 gap-2">
                    {([
                      { value: 'Recife', label: 'Recife' },
                      { value: 'Jaboatão', label: 'Jaboatão' },
                      { value: 'Ambas', label: 'Ambas' },
                    ] as { value: Lotacao; label: string }[]).map((opt) => (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => setUnidadeLogin(opt.value)}
                        className={`min-h-[44px] py-2 px-2.5 rounded-full text-xs border transition-all cursor-pointer flex items-center justify-center gap-1 whitespace-nowrap shrink-0 ${
                          unidadeLogin === opt.value
                            ? 'bg-[#DC2626] border-[#DC2626] text-white font-bold shadow-md shadow-red-600/25'
                            : 'bg-[#09090B]/50 border-[#474A51]/50 text-zinc-300 font-medium hover:border-zinc-400/60 hover:text-white'
                        }`}
                      >
                        <MapPin className="w-3.5 h-3.5 shrink-0" />
                        <span>{opt.label}</span>
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-zinc-300 mb-1.5">
                    E-mail
                  </label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="email"
                      required
                      value={emailLogin}
                      onChange={(e) => setEmailLogin(e.target.value)}
                      placeholder="colaborador@hellcife.com.br"
                      className="w-full min-h-[46px] pl-10 pr-3.5 py-3 text-xs rounded-xl bg-[#09090B]/65 border border-[#474A51]/60 text-white placeholder-zinc-400 focus:outline-none focus:border-[#DC2626] focus:ring-1 focus:ring-[#DC2626]/50 transition-colors"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-zinc-300 mb-1.5">
                    Senha
                  </label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type={showPassLogin ? 'text' : 'password'}
                      required
                      value={senhaLogin}
                      onChange={(e) => setSenhaLogin(e.target.value)}
                      placeholder="Sua senha"
                      className="w-full min-h-[46px] pl-10 pr-11 py-3 text-xs rounded-xl bg-[#09090B]/65 border border-[#474A51]/60 text-white placeholder-zinc-400 focus:outline-none focus:border-[#DC2626] focus:ring-1 focus:ring-[#DC2626]/50 transition-colors"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassLogin((v) => !v)}
                      className="absolute right-1 top-1/2 -translate-y-1/2 min-w-[44px] min-h-[44px] flex items-center justify-center text-zinc-400 hover:text-white cursor-pointer"
                      aria-label="Mostrar senha"
                    >
                      {showPassLogin ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>
              </div>

              <div className="pt-2 space-y-2.5">
                <button
                  type="submit"
                  className="w-full py-3.5 px-4 rounded-xl bg-[#DC2626] hover:bg-[#B91C1C] active:scale-[0.99] text-white text-xs font-bold tracking-wider transition-all cursor-pointer min-h-[48px] shadow-lg shadow-red-600/30"
                >
                  ENTRAR NO SISTEMA
                </button>

                {colaboradores.length === 0 && (
                  <p className="text-xs text-center text-zinc-400">
                    Nenhum colaborador cadastrado ainda. Toque em{' '}
                    <button
                      type="button"
                      onClick={() => setModo('primeiro_acesso')}
                      className="font-semibold text-[#DC2626] underline cursor-pointer"
                    >
                      Primeiro Acesso
                    </button>
                    .
                  </p>
                )}
              </div>
            </form>
          ) : (
            <form
              onSubmit={handleSubmitCadastro}
              className="flex-1 flex flex-col justify-between space-y-4 pt-1"
            >
              <div className="space-y-3">
                <div>
                  <h2 className="text-base font-bold text-white">
                    Primeiro Acesso · Cadastro Inicial
                  </h2>
                  <p className="text-xs text-zinc-400 mt-0.5">
                    Preencha seus dados para criar seu acesso de Colaborador.
                  </p>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-zinc-300 mb-1">
                    Nome Completo
                  </label>
                  <div className="relative">
                    <User className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="text"
                      required
                      value={nome}
                      onChange={(e) => setNome(e.target.value)}
                      placeholder="Nome completo"
                      className="w-full min-h-[44px] pl-10 pr-3.5 py-2.5 text-xs rounded-xl bg-[#09090B]/65 border border-[#474A51]/60 text-white placeholder-zinc-400 focus:outline-none focus:border-[#DC2626] focus:ring-1 focus:ring-[#DC2626]/50 transition-colors"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-zinc-300 mb-1">
                    E-mail
                  </label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="email@empresa.com.br"
                      className="w-full min-h-[44px] pl-10 pr-3.5 py-2.5 text-xs rounded-xl bg-[#09090B]/65 border border-[#474A51]/60 text-white placeholder-zinc-400 focus:outline-none focus:border-[#DC2626] focus:ring-1 focus:ring-[#DC2626]/50 transition-colors"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-zinc-300 mb-1">
                    Senha
                  </label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type={showPassCadastro ? 'text' : 'password'}
                      required
                      value={senha}
                      onChange={(e) => setSenha(e.target.value)}
                      placeholder="Crie uma senha"
                      className="w-full min-h-[44px] pl-10 pr-11 py-2.5 text-xs rounded-xl bg-[#09090B]/65 border border-[#474A51]/60 text-white placeholder-zinc-400 focus:outline-none focus:border-[#DC2626] focus:ring-1 focus:ring-[#DC2626]/50 transition-colors"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassCadastro((v) => !v)}
                      className="absolute right-1 top-1/2 -translate-y-1/2 min-w-[44px] min-h-[44px] flex items-center justify-center text-zinc-400 hover:text-white cursor-pointer"
                      aria-label="Mostrar senha"
                    >
                      {showPassCadastro ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-zinc-300 mb-1">
                    Função / Cargo
                  </label>
                  <div className="relative">
                    <Briefcase className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="text"
                      required
                      value={funcao}
                      onChange={(e) => setFuncao(e.target.value)}
                      placeholder="Ex.: Vendedor, Estoque, Gerência"
                      className="w-full min-h-[44px] pl-10 pr-3.5 py-2.5 text-xs rounded-xl bg-[#09090B]/65 border border-[#474A51]/60 text-white placeholder-zinc-400 focus:outline-none focus:border-[#DC2626] focus:ring-1 focus:ring-[#DC2626]/50 transition-colors"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-zinc-300 mb-1.5">
                    Lotação
                  </label>
                  <div className="grid grid-cols-3 gap-2">
                    {([
                      { value: 'Recife', label: 'Recife' },
                      { value: 'Jaboatão', label: 'Jaboatão' },
                      { value: 'Ambas', label: 'Ambas' },
                    ] as { value: Lotacao; label: string }[]).map((opt) => (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => setLotacao(opt.value)}
                        className={`min-h-[44px] py-2 px-2.5 rounded-full text-xs border transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                          lotacao === opt.value
                            ? 'bg-[#DC2626] border-[#DC2626] text-white font-bold shadow-md shadow-red-600/25'
                            : 'bg-[#09090B]/50 border-[#474A51]/50 text-zinc-300 font-medium hover:border-zinc-400/60 hover:text-white'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                  <p className="mt-1.5 text-[11px] text-zinc-400">
                    {lotacao === 'Ambas'
                      ? 'Ambas: o colaborador atua nas duas unidades (Recife e Jaboatão).'
                      : `Unidade fixa: ${lotacao}.`}
                  </p>
                </div>
              </div>

              <div className="pt-2">
                <button
                  type="submit"
                  disabled={salvandoCadastro}
                  className="w-full py-3.5 px-4 rounded-xl bg-[#DC2626] hover:bg-[#B91C1C] active:scale-[0.99] text-white text-xs font-bold tracking-wider transition-all cursor-pointer min-h-[48px] shadow-lg shadow-red-600/30 disabled:opacity-60"
                >
                  {salvandoCadastro ? 'SALVANDO NO SUPABASE...' : 'CONCLUIR CADASTRO E ENTRAR'}
                </button>
              </div>
            </form>
          )}
        </main>
      </div>
    </div>
  );
};
