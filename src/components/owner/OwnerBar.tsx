import React, { useEffect, useState } from 'react';
import {
  ShieldCheck,
  Plus,
  Edit3,
  Download,
  Upload,
  Eye,
  EyeOff,
  LogOut,
  RotateCcw,
  FileText,
  Type,
  Layers,
  Save,
  QrCode,
  Check,
  Loader2,
  GitBranch,
  AlertTriangle,
  Clock,
  SlidersHorizontal,
} from 'lucide-react';
import type { GitHubSyncState } from './GitHubSyncModal';
import { formatTrustedRemaining } from '../../utils/portfolioStorage';

const TrustedCountdownBadge: React.FC<{ expiresAt: number }> = ({ expiresAt }) => {
  const [remainingMs, setRemainingMs] = useState(() => Math.max(0, expiresAt - Date.now()));

  useEffect(() => {
    const update = () => setRemainingMs(Math.max(0, expiresAt - Date.now()));
    update();
    const timer = window.setInterval(update, 1000);
    return () => window.clearInterval(timer);
  }, [expiresAt]);

  if (remainingMs <= 0) return null;

  return (
    <span
      className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-red-950/55 border border-red-800/60 text-red-300 text-[10px] font-mono tabular-nums"
      title="Trusted device Quick Unlock window (strictly capped at 10 minutes max)"
    >
      <Clock className="w-3 h-3 text-red-400 shrink-0" />
      <span>Trusted: {formatTrustedRemaining(remainingMs)}</span>
    </span>
  );
};

interface OwnerBarProps {
  onAddNewProject: () => void;
  onEditProfile: () => void;
  onOpenResumeUploader: () => void;
  onOpenAllLinesEditor: () => void;
  onOpenSectionManager: () => void;
  onAddNewSection: () => void;
  onAddNewMilestone?: () => void;
  onExportBackup: () => void;
  onImportBackup: () => void;
  onResetDefaults: () => void;
  isPreviewMode: boolean;
  onTogglePreview: () => void;
  onLogout: () => void;
  onForgetDevice?: () => void;
  hasCustomResumePdf?: boolean;
  hasUnsavedChanges?: boolean;
  onSaveChanges?: () => void;
  onOpenSecurity?: () => void;
  githubSyncState?: GitHubSyncState;
  githubRepoLabel?: string | null;
  lastCommitSha?: string | null;
  onOpenGitHubSync?: () => void;
  isTrustedDevice?: boolean;
  trustedRemainingMs?: number;
  trustedExpiresAt?: number | null;
  ownerEmail?: string;
  onOpenParallaxEditor?: () => void;
}

export const OwnerBar: React.FC<OwnerBarProps> = ({
  onAddNewProject,
  onEditProfile,
  onOpenResumeUploader,
  onOpenAllLinesEditor,
  onOpenSectionManager,
  onAddNewSection,
  onAddNewMilestone,
  onExportBackup,
  onImportBackup,
  onResetDefaults,
  isPreviewMode,
  onTogglePreview,
  onLogout,
  onForgetDevice,
  hasCustomResumePdf = false,
  hasUnsavedChanges = false,
  onSaveChanges,
  onOpenSecurity,
  githubSyncState = 'checking',
  githubRepoLabel,
  lastCommitSha,
  onOpenGitHubSync,
  isTrustedDevice = false,
  trustedRemainingMs = 0,
  trustedExpiresAt = null,
  ownerEmail = 'aviz.arts@gmail.com',
  onOpenParallaxEditor,
}) => {
  return (
    <div className="print:hidden bg-zinc-950/98 border-b border-zinc-800/90 text-zinc-200 py-2 text-xs font-mono sticky top-0 z-50">
      <div className="w-full max-w-[1680px] mx-auto px-4 sm:px-6 lg:px-10 xl:px-14 flex flex-wrap items-center justify-between gap-3">
        {/* Left: Owner identity & GitHub Contents API status */}
        <div className="flex flex-wrap items-center gap-2.5">
          <ShieldCheck className="w-4 h-4 text-red-500" />
          <span className="font-semibold text-white">Owner Mode Active:</span>
          <span className="text-zinc-400">{ownerEmail}</span>

          {hasUnsavedChanges && (
            <span className="inline-flex items-center gap-1.5 text-red-300 border-l border-zinc-800 pl-2.5 text-[11px]">
              <span className="w-1.5 h-1.5 rounded-full bg-red-500 animate-pulse shadow-[0_0_8px_rgba(239,68,68,0.9)]" />
              <span>Uncommitted edits</span>
            </span>
          )}

          {onOpenGitHubSync && (
            <button
              type="button"
              onClick={onOpenGitHubSync}
              className={`inline-flex items-center gap-1.5 border-l border-zinc-800 pl-2.5 text-[11px] cursor-pointer transition-colors ${
                githubSyncState === 'committed'
                  ? 'text-red-300 hover:text-white'
                  : githubSyncState === 'committing' || githubSyncState === 'checking'
                  ? 'text-red-400'
                  : githubSyncState === 'local-saved'
                  ? 'text-zinc-300 hover:text-white'
                  : githubSyncState === 'error'
                  ? 'text-red-400 hover:text-red-200'
                  : 'text-red-300 hover:text-white'
              }`}
              title={
                githubRepoLabel
                  ? `Target repo: ${githubRepoLabel} (/data.json)${
                      lastCommitSha ? ` · Last commit ${lastCommitSha.slice(0, 7)}` : ''
                    }`
                  : 'Click to open GitHub data.json sync & Vercel GITHUB_TOKEN setup guide'
              }
            >
              {githubSyncState === 'committing' || githubSyncState === 'checking' ? (
                <Loader2 className="w-3 h-3 animate-spin" />
              ) : githubSyncState === 'committed' ? (
                <Check className="w-3 h-3" />
              ) : githubSyncState === 'error' || githubSyncState === 'needs-config' ? (
                <AlertTriangle className="w-3 h-3" />
              ) : (
                <GitBranch className="w-3 h-3" />
              )}
              <span>
                {githubSyncState === 'committed'
                  ? lastCommitSha
                    ? `GitHub Committed (${lastCommitSha.slice(0, 7)})`
                    : 'GitHub Synced (data.json)'
                  : githubSyncState === 'committing'
                  ? 'Committing data.json...'
                  : githubSyncState === 'checking'
                  ? 'Checking GitHub...'
                  : githubSyncState === 'local-saved'
                  ? 'Local data.json Saved · Setup GITHUB_TOKEN'
                  : githubSyncState === 'error'
                  ? 'GitHub Commit Failed — Inspect'
                  : 'Setup GITHUB_TOKEN for GitHub Commits'}
              </span>
            </button>
          )}

          {isTrustedDevice && trustedExpiresAt ? (
            <TrustedCountdownBadge expiresAt={trustedExpiresAt} />
          ) : (
            isTrustedDevice &&
            trustedRemainingMs > 0 && (
              <span
                className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-red-950/55 border border-red-800/60 text-red-300 text-[10px] font-mono tabular-nums"
                title="Trusted device Quick Unlock window (strictly capped at 10 minutes max)"
              >
                <Clock className="w-3 h-3 text-red-400 shrink-0" />
                <span>Trusted: {formatTrustedRemaining(trustedRemainingMs)}</span>
              </span>
            )
          )}

          {isPreviewMode && (
            <span className="px-2 py-0.5 rounded bg-zinc-800 text-white border border-zinc-700 text-[10px]">
              Visitor Preview Active
            </span>
          )}
        </div>

        {/* Right: Quick actions */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={onAddNewProject}
            className="flex items-center gap-1.5 px-3 py-1 bg-red-600 hover:bg-red-500 text-white font-sans font-medium rounded-lg transition-colors text-xs shadow-sm shadow-red-600/30 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5 shrink-0" />
            <span>Add Project</span>
          </button>

          {onAddNewMilestone && (
            <button
              onClick={onAddNewMilestone}
              className="flex items-center gap-1.5 px-2.5 py-1 bg-zinc-900/90 hover:bg-zinc-800 text-zinc-200 border border-zinc-800 rounded-lg transition-colors text-xs whitespace-nowrap shrink-0 cursor-pointer"
              title="Add a new career milestone with photo to Resume timeline"
            >
              <Plus className="w-3.5 h-3.5 text-red-400 shrink-0" />
              <span>+ Milestone</span>
            </button>
          )}

          <button
            onClick={onAddNewSection}
            className="flex items-center gap-1.5 px-2.5 py-1 bg-zinc-900/90 hover:bg-zinc-800 text-red-400 border border-red-900/50 rounded-lg transition-colors text-xs whitespace-nowrap shrink-0 cursor-pointer"
            title="Create a new custom showcase section in any tab"
          >
            <Plus className="w-3.5 h-3.5 shrink-0" />
            <span>+ Add Section</span>
          </button>

          <button
            onClick={onOpenSectionManager}
            className="flex items-center gap-1.5 px-2.5 py-1 bg-zinc-900/90 hover:bg-zinc-800 text-zinc-200 border border-zinc-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            title="Manage and reorder custom sections across all tabs"
          >
            <Layers className="w-3.5 h-3.5 text-red-400 shrink-0" />
            <span>Manage Sections</span>
          </button>

          <button
            onClick={onOpenResumeUploader}
            className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              hasCustomResumePdf
                ? 'bg-zinc-900 border-zinc-700 text-zinc-200 hover:bg-zinc-800'
                : 'bg-zinc-900/90 hover:bg-zinc-800 text-zinc-300 border-zinc-800'
            }`}
            title="Upload or replace your Resume PDF file"
          >
            <FileText className="w-3.5 h-3.5 text-red-400 shrink-0" />
            <span>{hasCustomResumePdf ? 'Resume PDF (Uploaded)' : 'Upload Resume PDF'}</span>
          </button>

          <button
            onClick={onOpenAllLinesEditor}
            className="flex items-center gap-1.5 px-2.5 py-1 bg-zinc-900/90 hover:bg-zinc-800 text-zinc-200 border border-zinc-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            title="Open master control to edit every line of text across all sections"
          >
            <Type className="w-3.5 h-3.5 text-red-400 shrink-0" />
            <span>Edit All Lines</span>
          </button>

          <button
            onClick={onEditProfile}
            className="flex items-center gap-1.5 px-2.5 py-1 bg-zinc-900/90 hover:bg-zinc-800 text-zinc-200 border border-zinc-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Edit3 className="w-3.5 h-3.5 text-red-400 shrink-0" />
            <span>Profile &amp; Bio</span>
          </button>

          {onOpenParallaxEditor && (
            <button
              type="button"
              onClick={onOpenParallaxEditor}
              className="flex items-center gap-1.5 px-2.5 py-1 bg-zinc-900/90 hover:bg-zinc-800 text-zinc-200 border border-zinc-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              title="Customize interactive parallax background strength, grid, glow, and dust motes"
            >
              <SlidersHorizontal className="w-3.5 h-3.5 text-red-400 shrink-0" />
              <span>Parallax</span>
            </button>
          )}

          {onOpenSecurity && (
            <button
              onClick={onOpenSecurity}
              className="flex items-center gap-1.5 px-2.5 py-1 bg-zinc-900/90 hover:bg-zinc-800 text-zinc-200 border border-zinc-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              title="Manage private 2FA QR pairing and owner passcode"
            >
              <QrCode className="w-3.5 h-3.5 text-red-400 shrink-0" />
              <span>2FA &amp; Security</span>
            </button>
          )}

          {onOpenGitHubSync && (
            <button
              type="button"
              onClick={onOpenGitHubSync}
              className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                githubSyncState === 'committed'
                  ? 'bg-red-950/55 hover:bg-red-900/55 text-red-200 border-red-700/65'
                  : 'bg-zinc-900/90 hover:bg-zinc-800 text-zinc-200 border-red-900/50'
              }`}
              title="Manage direct GitHub data.json commits & Vercel GITHUB_TOKEN setup"
            >
              <GitBranch className="w-3.5 h-3.5 text-red-400 shrink-0" />
              <span>GitHub Sync</span>
            </button>
          )}

          <button
            onClick={onTogglePreview}
            className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              isPreviewMode
                ? 'bg-white text-zinc-950 border-white font-medium'
                : 'bg-zinc-900/90 hover:bg-zinc-800 text-zinc-200 border-zinc-800'
            }`}
            title="Toggle between owner edit mode and visitor preview"
          >
            <Eye className="w-3.5 h-3.5 shrink-0" />
            <span>{isPreviewMode ? 'Exit Preview' : 'Visitor View'}</span>
          </button>

          <button
            onClick={onExportBackup}
            className="flex items-center gap-1 px-2 py-1 bg-zinc-900/80 hover:bg-zinc-800 text-zinc-300 border border-zinc-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            title="Export complete portfolio as JSON"
          >
            <Download className="w-3.5 h-3.5 shrink-0" />
            <span className="hidden sm:inline">Export</span>
          </button>

          <button
            onClick={onImportBackup}
            className="flex items-center gap-1 px-2 py-1 bg-zinc-900/80 hover:bg-zinc-800 text-zinc-300 border border-zinc-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            title="Import portfolio JSON backup"
          >
            <Upload className="w-3.5 h-3.5 shrink-0" />
            <span className="hidden sm:inline">Import</span>
          </button>

          <button
            onClick={onResetDefaults}
            className="flex items-center gap-1 px-2 py-1 bg-zinc-900/80 hover:bg-zinc-800 text-zinc-400 hover:text-zinc-200 border border-zinc-800 rounded-lg transition-colors shrink-0 cursor-pointer"
            title="Reset to factory defaults"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>

          {onSaveChanges && (
            <button
              onClick={onSaveChanges}
              className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                hasUnsavedChanges
                  ? 'bg-gradient-to-r from-[#1a0507] via-red-900/80 to-red-600/85 hover:from-[#26070a] hover:to-red-500 text-white border-red-500/70 shadow-sm shadow-red-600/30'
                  : 'bg-zinc-900/90 hover:bg-zinc-800 text-zinc-200 border-zinc-800'
              }`}
              title="Commit current data.json changes directly to GitHub via /api/github-content"
            >
              {githubSyncState === 'committing' ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin text-red-400 shrink-0" />
              ) : (
                <Save className="w-3.5 h-3.5 text-red-400 shrink-0" />
              )}
              <span>Save &amp; Commit</span>
            </button>
          )}

          <button
            onClick={onLogout}
            className="flex items-center gap-1.5 px-3 py-1 bg-red-600 bg-none hover:bg-red-500 active:bg-red-700 text-white border border-red-400/90 font-semibold rounded-lg transition-colors shadow-md shadow-red-600/40 whitespace-nowrap shrink-0 cursor-pointer"
            title="Close Owner Mode (prompts to save & commit if edits were made)"
          >
            <LogOut className="w-3.5 h-3.5 shrink-0" />
            <span>Close Owner Mode</span>
          </button>

          {onForgetDevice && (
            <button
              onClick={onForgetDevice}
              className="flex items-center gap-1 px-2.5 py-1 bg-red-950/40 hover:bg-red-900/60 text-red-300 border border-red-800/60 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              title="Completely hide the owner button on this device"
            >
              <EyeOff className="w-3.5 h-3.5 shrink-0" />
              <span className="hidden lg:inline">Hide Button on Device</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
