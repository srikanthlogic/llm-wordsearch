
import React from 'react';

import { useI18n } from '../hooks/useI18n';
import { formatTime } from '../utils/formatters';

import { TimerIcon, ListChecksIcon } from './Icons';

interface StatusBarProps {
  timeLeft: number;
  wordsFound: number;
  totalWords: number;
  onClick: () => void;
  isSidebarCollapsed: boolean;
}

const StatusBar: React.FC<StatusBarProps> = ({ timeLeft, wordsFound, totalWords, onClick, isSidebarCollapsed }) => {
  const { t } = useI18n();
  const timeColorClass = timeLeft < 60 ? 'text-error' : 'text-ink';
  const sidebarWidth = isSidebarCollapsed ? '5rem' : '16rem'; // w-20 or w-64

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      onClick();
    }
  };

  return (
    <div
      className="fixed right-0 bg-sheet/85 backdrop-blur-sm border-t border-ink/10 h-12 sm:h-16 flex items-center justify-around px-2 sm:px-4 cursor-pointer hover:bg-ink/10 transition-colors z-20 pb-safe-bottom left-0 md:left-[var(--sb-left)] bottom-[calc(6rem+env(safe-area-inset-bottom))] md:bottom-[var(--sb-bottom)]"
      onClick={onClick}
      onKeyDown={handleKeyDown}
      role="button"
      tabIndex={0}
      aria-label={t('statusbar.open')}
      style={{
        '--sb-left': isSidebarCollapsed ? '0px' : sidebarWidth,
        '--sb-bottom': isSidebarCollapsed ? 'calc(3.75rem + env(safe-area-inset-bottom))' : 'env(safe-area-inset-bottom)',
      } as React.CSSProperties}
    >
      <div className="flex items-center gap-1 sm:gap-2">
        <TimerIcon className="w-6 h-6 text-ink-soft" />
        <span className={`text-base sm:text-lg font-mono font-bold ${timeColorClass}`}>
          {formatTime(timeLeft)}
        </span>
      </div>
      <div className="flex items-center gap-1 sm:gap-2 min-w-0">
        <ListChecksIcon className="w-6 h-6 text-ink-soft shrink-0" />
        <span className="text-base sm:text-lg font-mono font-bold text-ink">
          {wordsFound} / {totalWords}
        </span>
        {/* #167 i18n-f3: some locales (ta) render this label ~2.8x wider;
            in the fixed-height bar it must truncate instead of squeezing
            out the timer/count. */}
        <span className="text-sm text-ink-soft hidden sm:block truncate">{t('statusbar.wordsFound')}</span>
      </div>
    </div>
  );
};

export default StatusBar;
