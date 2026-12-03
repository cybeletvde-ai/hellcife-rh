import React from 'react';
import {
  Bell,
  Building2,
  CalendarDays,
  CheckSquare,
  Clock,
  FileSpreadsheet,
  FileText,
  Fingerprint,
  Info,
  Landmark,
  LogOut,
  MapPin,
  Moon,
  Paperclip,
  PieChart,
  Plane,
  Radio,
  Receipt,
  SlidersHorizontal,
  Sun,
  Timer,
  Umbrella,
  UserCog,
  Wallet,
  X,
} from 'lucide-react';
import { Colaborador, MenuRoute, temPermissaoGestao } from '../types/rh';
import { PWAInstallButton } from './PWAInstallButton';
import { BrandLogo } from './BrandLogo';
import { ColaboradorAvatar } from './ColaboradorAvatar';

interface SidebarMenuProps {
  isOpen: boolean;
  onClose: () => void;
  activeRoute: MenuRoute;
  onNavigate: (route: MenuRoute) => void;
  colaborador: Colaborador;
  darkMode: boolean;
  onToggleDarkMode: () => void;
  onLogout: () => void;
  atestadosPendentesCount?: number;
  avisosNaoLidosCount?: number;
}

interface MenuItem {
  id: MenuRoute;
  label: string;
  icon: React.FC<{ className?: string }>;
}

const SEC_COLABORADOR: MenuItem[] = [
  { id: 'ponto', label: 'Ponto', icon: Fingerprint },
  { id: 'espelho', label: 'Espelho de Ponto', icon: Clock },
  { id: 'jornadas', label: 'Jornadas', icon: Timer },
  { id: 'escalas', label: 'Escalas', icon: CalendarDays },
  { id: 'horas-extras', label: 'Horas Extras', icon: FileSpreadsheet },
  { id: 'banco-horas', label: 'Banco de Horas', icon: Wallet },
  { id: 'holerite', label: 'Holerite', icon: Receipt },
  { id: 'atestados', label: 'Atestados', icon: Paperclip },
  { id: 'minhas-ferias', label: 'Minhas Férias', icon: Plane },
  { id: 'informacoes', label: 'Informações / Avisos', icon: Info },
];

const SEC_RH: MenuItem[] = [
  { id: 'rh-ao-vivo', label: 'Marcações do dia (Ao vivo)', icon: Radio },
  { id: 'rh-atestados', label: 'Atestados & Justificativas', icon: Paperclip },
  { id: 'rh-fechamento', label: 'Fechamento', icon: CheckSquare },
  { id: 'rh-relatorio', label: 'Relatório', icon: FileText },
  { id: 'rh-retribuicao', label: 'Retribuição', icon: PieChart },
  { id: 'rh-holerite-config', label: 'Configuração do Holerite', icon: SlidersHorizontal },
  { id: 'rh-ferias', label: 'Programação de Férias', icon: Umbrella },
];

const SEC_SISTEMA: MenuItem[] = [
  { id: 'sys-colaboradores', label: 'Cadastro do Colaborador', icon: UserCog },
  { id: 'sys-empresa', label: 'Cadastro Empresa', icon: Landmark },
  { id: 'sys-configuracoes', label: 'Configurações', icon: Building2 },
  { id: 'sys-localizacao', label: 'Localização', icon: MapPin },
  { id: 'sys-importar', label: 'Importar dados & Notificações', icon: Bell },
];

interface SidebarNavContentProps {
  activeRoute: MenuRoute;
  onNavigate: (route: MenuRoute) => void;
  onAfterSelect?: () => void;
  onClose?: () => void;
  colaborador: Colaborador;
  darkMode: boolean;
  onToggleDarkMode: () => void;
  onLogout: () => void;
  showCloseButton: boolean;
  atestadosPendentesCount?: number;
  avisosNaoLidosCount?: number;
}

const SidebarNavContent: React.FC<SidebarNavContentProps> = ({
  activeRoute,
  onNavigate,
  onAfterSelect,
  onClose,
  colaborador,
  darkMode,
  onToggleDarkMode,
  onLogout,
  showCloseButton,
  atestadosPendentesCount = 0,
  avisosNaoLidosCount = 0,
}) => {
  const isGestor = temPermissaoGestao(colaborador.funcao);

  const renderSection = (titulo: string, items: MenuItem[]) => (
    <div className="mb-4">
      <div className="px-3 mb-1.5 text-[11px] font-bold tracking-wider text-zinc-400">
        {titulo}
      </div>
      <div className="space-y-0.5">
        {items.map((item) => {
          const Icon = item.icon;
          const active = activeRoute === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                onNavigate(item.id);
                onAfterSelect?.();
              }}
              className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium transition-colors cursor-pointer text-left ${
                active
                  ? 'bg-[#DC2626] text-white'
                  : 'text-zinc-300 hover:bg-zinc-800/80 hover:text-white'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span className="truncate flex-1">{item.label}</span>
              {item.id === 'rh-ao-vivo' && (
                <span className="relative flex h-2 w-2 shrink-0" aria-hidden="true">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500" />
                </span>
              )}
              {item.id === 'informacoes' && avisosNaoLidosCount > 0 && (
                <span
                  className="relative inline-flex items-center justify-center shrink-0"
                  aria-label={`${avisosNaoLidosCount} aviso(s) não lido(s)`}
                >
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75" />
                  <span
                    className={`relative inline-flex items-center justify-center min-w-[20px] h-[20px] px-1.5 rounded-full text-[10px] font-mono tabular-nums font-bold ${
                      active ? 'bg-white text-[#DC2626]' : 'bg-[#DC2626] text-white'
                    }`}
                  >
                    {avisosNaoLidosCount}
                  </span>
                </span>
              )}
              {item.id === 'rh-atestados' && atestadosPendentesCount > 0 && (
                <span
                  className={`inline-flex items-center justify-center min-w-[20px] h-[20px] px-1.5 rounded-full text-[10px] font-mono tabular-nums font-bold shrink-0 ${
                    active
                      ? 'bg-white text-[#DC2626]'
                      : 'bg-[#DC2626] text-white'
                  }`}
                  aria-label={`${atestadosPendentesCount} pendentes`}
                >
                  {atestadosPendentesCount}
                </span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );

  return (
    <>
      {/* Header */}
      <div className="p-3 border-b border-zinc-800 bg-[#09090B]">
        <div
          className={
            showCloseButton
              ? 'grid grid-cols-[28px_1fr_28px] items-center'
              : 'flex items-center justify-center py-0.5'
          }
        >
          {showCloseButton && <div aria-hidden="true" />}
          <BrandLogo />
          {showCloseButton && onClose && (
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-zinc-800 cursor-pointer flex items-center justify-center justify-self-end"
              aria-label="Fechar menu"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
        <button
          type="button"
          onClick={() => {
            onNavigate('informacoes');
            onAfterSelect?.();
          }}
          className="mt-2.5 pt-2.5 border-t border-zinc-800/80 w-full flex items-center gap-2.5 text-left min-w-0 hover:opacity-90 transition-opacity cursor-pointer"
          title="Ver ou atualizar sua foto e dados cadastrais"
        >
          <ColaboradorAvatar
            nome={colaborador.nome}
            fotoUrl={colaborador.fotoUrl}
            size="sm"
          />
          <div className="min-w-0 flex-1">
            <div className="text-xs font-semibold text-white truncate">{colaborador.nome}</div>
            <div className="text-[11px] text-zinc-400 truncate">
              {colaborador.funcao} · {colaborador.lotacao}
            </div>
          </div>
        </button>
      </div>

      {/* Scrollable Sections */}
      <nav className="flex-1 overflow-y-auto p-2.5">
        {renderSection('COLABORADOR', SEC_COLABORADOR)}
        {isGestor && renderSection('RH', SEC_RH)}
        {isGestor && renderSection('SISTEMA', SEC_SISTEMA)}
      </nav>

      {/* Footer: PWA + Dark Mode + Logout */}
      <div className="p-3 border-t border-zinc-800 space-y-2">
        <PWAInstallButton />

        <button
          type="button"
          onClick={onToggleDarkMode}
          className="w-full flex items-center justify-between px-3 py-2 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-xs font-medium text-zinc-200 transition-colors cursor-pointer"
        >
          <span className="flex items-center gap-2">
            {darkMode ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-zinc-400" />}
            <span>Modo escuro</span>
          </span>
          <span className="text-[11px] text-zinc-400">{darkMode ? 'Ativo' : 'Padrão'}</span>
        </button>

        <button
          type="button"
          onClick={onLogout}
          className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg border border-zinc-800 bg-zinc-950 hover:bg-red-950/50 hover:border-red-900 text-xs font-semibold text-red-400 transition-colors cursor-pointer"
        >
          <LogOut className="w-4 h-4" />
          <span>Sair</span>
        </button>
      </div>
    </>
  );
};

export const DesktopSidebar: React.FC<Omit<SidebarMenuProps, 'isOpen' | 'onClose'>> = ({
  activeRoute,
  onNavigate,
  colaborador,
  darkMode,
  onToggleDarkMode,
  onLogout,
  atestadosPendentesCount = 0,
  avisosNaoLidosCount = 0,
}) => {
  return (
    <aside className="hidden lg:flex lg:flex-col lg:w-[260px] lg:shrink-0 lg:sticky lg:top-0 lg:h-screen bg-[#09090B] text-zinc-100 border-r border-zinc-800 no-print">
      <SidebarNavContent
        activeRoute={activeRoute}
        onNavigate={onNavigate}
        colaborador={colaborador}
        darkMode={darkMode}
        onToggleDarkMode={onToggleDarkMode}
        onLogout={onLogout}
        showCloseButton={false}
        atestadosPendentesCount={atestadosPendentesCount}
        avisosNaoLidosCount={avisosNaoLidosCount}
      />
    </aside>
  );
};

export const SidebarMenu: React.FC<SidebarMenuProps> = ({
  isOpen,
  onClose,
  activeRoute,
  onNavigate,
  colaborador,
  darkMode,
  onToggleDarkMode,
  onLogout,
  atestadosPendentesCount = 0,
  avisosNaoLidosCount = 0,
}) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex lg:hidden no-print">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-black/65 backdrop-blur-xs"
        onClick={onClose}
        aria-hidden="true"
      />

      {/* Drawer */}
      <aside className="relative z-10 w-[290px] max-w-[85vw] bg-[#09090B] text-zinc-100 h-full flex flex-col border-r border-zinc-800 shadow-2xl">
        <SidebarNavContent
          activeRoute={activeRoute}
          onNavigate={onNavigate}
          onAfterSelect={onClose}
          onClose={onClose}
          colaborador={colaborador}
          darkMode={darkMode}
          onToggleDarkMode={onToggleDarkMode}
          onLogout={onLogout}
          showCloseButton={true}
          atestadosPendentesCount={atestadosPendentesCount}
          avisosNaoLidosCount={avisosNaoLidosCount}
        />
      </aside>
    </div>
  );
};
