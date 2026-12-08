import { Github, History, Settings, Sparkles } from 'lucide-react'
import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import { LanguageSwitcher } from '@/components/ui/LanguageSwitcher'

interface HeaderProps {
  children?: ReactNode
  onSettingsClick?: () => void
  onHistoryClick?: () => void
  hasToken?: boolean
}

export function Header({ children, onSettingsClick, onHistoryClick, hasToken }: HeaderProps) {
  const { t } = useTranslation()

  return (
    <div className="mb-8 flex flex-col md:flex-row items-center justify-between gap-4 border-b border-zinc-800/60 pb-6">
      {/* Brand & Identity */}
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-orange-600 via-amber-500 to-yellow-400 p-[1px] shadow-lg shadow-orange-500/20">
          <div className="w-full h-full bg-zinc-950 rounded-[11px] flex items-center justify-center">
            <Sparkles className="w-5 h-5 text-orange-400" />
          </div>
        </div>
        <div>
          <div className="flex items-center gap-2">
            <span className="text-xl font-bold tracking-tight bg-gradient-to-r from-zinc-100 via-orange-100 to-orange-400 bg-clip-text text-transparent">
              Pixza Studio
            </span>
            <span className="text-[10px] font-semibold uppercase px-2 py-0.5 rounded-full bg-orange-500/10 text-orange-400 border border-orange-500/20">
              v2.0
            </span>
          </div>
          <p className="text-xs text-zinc-400">Next-Gen Multi-Provider Neural Synthesis</p>
        </div>
      </div>

      {/* Center Navigation & Status Engine */}
      <div className="hidden lg:flex items-center gap-3">
        <Link
          to="/flow"
          className="px-3 py-1.5 rounded-full bg-zinc-900/80 border border-zinc-800 text-xs text-zinc-300 hover:text-white hover:border-zinc-700 transition-all shadow-inner"
        >
          Flow Canvas
        </Link>
        <div className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-zinc-900/80 border border-zinc-800 text-xs text-zinc-300 shadow-inner">
          <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
          <span>Hugging Face Turbo:</span>
          <span className="text-emerald-400 font-medium">Ready</span>
        </div>
      </div>

      {/* Right Controls */}
      <div className="flex items-center flex-wrap gap-2">
        {children}
        <LanguageSwitcher />

        {onHistoryClick && (
          <button
            type="button"
            onClick={onHistoryClick}
            className="flex items-center gap-1.5 px-3 py-1.5 border border-zinc-800 rounded-xl bg-zinc-900/60 hover:bg-zinc-800/80 text-zinc-300 hover:text-white transition-all text-xs font-medium"
          >
            <History className="w-3.5 h-3.5 text-zinc-400" />
            <span>{t('history.title')}</span>
          </button>
        )}

        {onSettingsClick && (
          <button
            type="button"
            onClick={onSettingsClick}
            className="flex items-center gap-1.5 px-3 py-1.5 border border-zinc-800 rounded-xl bg-zinc-900/60 hover:bg-zinc-800/80 text-zinc-300 hover:text-white transition-all text-xs font-medium"
          >
            <Settings className="w-3.5 h-3.5 text-zinc-400" />
            <span>{t('common.api')}</span>
            {hasToken ? (
              <span className="w-2 h-2 bg-emerald-500 rounded-full" />
            ) : (
              <span className="text-[10px] text-zinc-500 font-mono">(Free)</span>
            )}
          </button>
        )}

        <Link
          to="/flow"
          className="flex items-center gap-1.5 px-3 py-1.5 border border-orange-500/30 rounded-xl bg-gradient-to-r from-orange-500/10 to-amber-500/10 hover:from-orange-500/20 hover:to-amber-500/20 text-orange-300 hover:text-orange-200 transition-all text-xs font-medium shadow-sm shadow-orange-500/10"
        >
          <Sparkles className="w-3.5 h-3.5 text-orange-400" />
          <span>{t('header.flowMode')}</span>
        </Link>

        <a
          href="https://github.com/WuMingDao/zenith-image-generator"
          target="_blank"
          rel="noopener noreferrer"
          className="p-2 border border-zinc-800 rounded-xl bg-zinc-900/60 text-zinc-400 hover:text-zinc-200 hover:border-zinc-700 transition-colors"
          title="GitHub Repository"
        >
          <Github className="w-4 h-4" />
        </a>
      </div>
    </div>
  )
}
