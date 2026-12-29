import * as React from 'react';
import { useAppStore } from '../../stores/useAppStore';
import { useThemeStore } from '../../stores/useThemeStore';
import { useAuthStore } from '../../stores/useAuthStore';
import {
  Command,
  Eye,
  EyeOff,
  Moon,
  Sun,
  Sparkles,
  PlusCircle,
} from 'lucide-react';
import { Button } from '../ui/Button';
import { UserAvatar } from '../common/UserAvatar';
import { UserSettingsModal } from '../../features/auth/UserSettingsModal';
import { GlobalDateFilter } from './GlobalDateFilter';

export function Header() {
  const {
    setCommandMenuOpen,
    setAiDrawerOpen,
    isPrivacyMode,
    togglePrivacyMode,
    openNewExpense,
  } = useAppStore();

  const { theme, toggleTheme } = useThemeStore();
  const { user } = useAuthStore();
  const [isAccountModalOpen, setIsAccountModalOpen] = React.useState(false);

  return (
    <>
      <header className="sticky top-0 z-20 flex h-16 w-full items-center justify-between border-b border-zinc-800 bg-zinc-950/80 px-4 md:px-6 max-md:gap-1.5 max-md:px-2.5 backdrop-blur-xl">
        {/* Left: Global Period / Date Filter */}
        <div className="flex items-center gap-3 max-md:min-w-0 max-md:flex-1">
          <GlobalDateFilter />
        </div>

        {/* Center: Command Palette Trigger */}
        <button
          onClick={() => setCommandMenuOpen(true)}
          className="hidden md:flex items-center gap-2 rounded-xl border border-zinc-800 bg-zinc-900/50 px-3.5 py-1.5 text-xs text-zinc-400 hover:border-zinc-700 hover:text-zinc-200 transition-colors"
        >
          <Command className="h-3.5 w-3.5 text-emerald-400" />
          <span>Buscar ou executar comando...</span>
          <kbd className="rounded border border-zinc-700 bg-zinc-800 px-1.5 py-0.5 text-[10px] font-mono text-zinc-400">
            ⌘K
          </kbd>
        </button>

        {/* Right: Actions (Privacy, Theme, AI Copilot, New Expense, Mobile Account) */}
        <div className="flex items-center gap-2 max-md:shrink-0 max-md:gap-1.5">
          <button
            onClick={togglePrivacyMode}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-zinc-800 bg-zinc-900 text-zinc-400 hover:text-zinc-100 transition-colors"
            title={isPrivacyMode ? 'Revelar Valores' : 'Ocultar Valores (Modo Privacidade)'}
          >
            {isPrivacyMode ? <EyeOff className="h-4 w-4 text-amber-400" /> : <Eye className="h-4 w-4" />}
          </button>

          <button
            onClick={toggleTheme}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-zinc-800 bg-zinc-900 text-zinc-400 hover:text-zinc-100 transition-colors"
            title="Alternar Tema"
          >
            {theme === 'dark' ? <Sun className="h-4 w-4 text-amber-400" /> : <Moon className="h-4 w-4 text-indigo-400" />}
          </button>

          <Button
            variant="ai"
            size="sm"
            onClick={() => setAiDrawerOpen(true)}
            className="hidden sm:inline-flex text-xs font-semibold shadow-glow-sm"
          >
            <Sparkles className="h-3.5 w-3.5 mr-1" />
            <span>Copilot IA</span>
          </Button>

          <Button
            variant="primary"
            size="sm"
            onClick={() => openNewExpense()}
            aria-label="Novo Lançamento"
            title="Novo Lançamento"
            className="text-xs font-bold shadow-glow-emerald max-md:shrink-0 max-sm:h-9 max-sm:w-9 max-sm:p-0"
          >
            <PlusCircle className="h-3.5 w-3.5 mr-1 max-sm:mr-0" />
            <span className="hidden sm:inline">Novo Lançamento</span>
          </Button>

          <button
            type="button"
            onClick={() => setIsAccountModalOpen(true)}
            aria-label="Abrir Minha Conta"
            title="Minha Conta"
            className="relative flex md:hidden shrink-0 h-9 w-9 items-center justify-center rounded-xl border border-zinc-800 bg-zinc-900 p-0.5 hover:border-emerald-500/50 transition-colors"
          >
            <UserAvatar
              userId={user?.id}
              nome={user?.nome}
              hasPhoto={user?.possuiFotoPerfil}
              photoVersion={user?.fotoPerfilAtualizadaEm}
              isCurrentUser
              className="h-8 w-8 rounded-lg object-cover"
            />
          </button>
        </div>
      </header>

      <UserSettingsModal
        isOpen={isAccountModalOpen}
        onClose={() => setIsAccountModalOpen(false)}
        defaultTab="account"
      />
    </>
  );
}
