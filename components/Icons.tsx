
import type { LucideProps } from 'lucide-react';
import {
  Settings,
  RefreshCw,
  Eye,
  Download,
  Trash2,
  Share2,
  ArrowLeft,
  Wand2,
  Swords,
  BookOpen,
  Library,
  Trophy,
  HelpCircle,
  ChevronsLeft,
  Info,
  X,
  Timer,
  ListChecks,
  Play,
  Sun,
  Moon,
  Monitor,
  KeyRound,
  Server,
  Loader2,
  CheckCircle2,
  XCircle,
  ExternalLink,
  Home,
  BookmarkPlus,
} from 'lucide-react';
import React from 'react';

// #167 (a11y-f10): every icon in this app is decorative — meaning is always
// carried by adjacent text or an aria-label on the containing control — so
// wrap the lucide components to hide them from the accessibility tree by
// default. Callers can still override (e.g. pass aria-hidden={false} or a
// role) because props spread last.
const decorative = (Icon: React.ComponentType<LucideProps>, size?: number): React.FC<LucideProps> => {
  const DecorativeIcon: React.FC<LucideProps> = (props) =>
    <Icon size={size} aria-hidden="true" focusable="false" {...props} />;
  DecorativeIcon.displayName = `DecorativeIcon(${(Icon as { displayName?: string }).displayName ?? 'LucideIcon'})`;
  return DecorativeIcon;
};

// Default size (24px) icons.
export const SettingsIcon = decorative(Settings);
export const RefreshCwIcon = decorative(RefreshCw);
export const EyeIcon = decorative(Eye);
export const DownloadIcon = decorative(Download);
export const ArrowLeftIcon = decorative(ArrowLeft);
export const Wand2Icon = decorative(Wand2);
export const SwordsIcon = decorative(Swords);
export const BookOpenIcon = decorative(BookOpen);
export const LibraryIcon = decorative(Library);
export const TrophyIcon = decorative(Trophy);
export const HelpCircleIcon = decorative(HelpCircle);
export const ChevronsLeftIcon = decorative(ChevronsLeft);
export const InfoIcon = decorative(Info);
export const XIcon = decorative(X);
export const TimerIcon = decorative(Timer);
export const ListChecksIcon = decorative(ListChecks);
export const SunIcon = decorative(Sun);
export const MoonIcon = decorative(Moon);
export const MonitorIcon = decorative(Monitor);
export const KeyRoundIcon = decorative(KeyRound);
export const ServerIcon = decorative(Server);
export const Loader2Icon = decorative(Loader2);
export const CheckCircle2Icon = decorative(CheckCircle2);
export const XCircleIcon = decorative(XCircle);
export const ExternalLinkIcon = decorative(ExternalLink);
export const HomeIcon = decorative(Home);

// Icons that were originally 16px keep their smaller default size.
export const TrashIcon = decorative(Trash2, 16);
export const ShareIcon = decorative(Share2, 16);
export const PlayIcon = decorative(Play, 16);
export const BookmarkPlusIcon = decorative(BookmarkPlus);
