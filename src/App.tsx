import React, { useState, useEffect, useRef, useMemo } from 'react';
import { ProjectItem } from './types/portfolio';
import { filterProjects } from './utils/lightingLogic';
import {
  getBalancedContainerClass,
  getBalancedItemSpanClass,
} from './utils/layoutHelpers';
import { Header } from './components/navigation/Header';
import { LightingStudio } from './components/studio/LightingStudio';
import { ProjectCard } from './components/portfolio/ProjectCard';
import { ProjectDetailModal } from './components/portfolio/ProjectDetailModal';
import { CinematicVideoPlayer } from './components/portfolio/CinematicVideoPlayer';
import { LightingComparisonSlider } from './components/portfolio/LightingComparisonSlider';
import { AboutSection } from './components/about/AboutSection';
import { ContactSection } from './components/contact/ContactSection';
import { SocialShowcase } from './components/contact/SocialShowcase';
import { ResumeSection } from './components/resume/ResumeSection';
import { ContactModal } from './components/contact/ContactModal';
import { OwnerBar } from './components/owner/OwnerBar';
import { OwnerLoginModal } from './components/owner/OwnerLoginModal';
import { ProjectEditorModal } from './components/owner/ProjectEditorModal';
import { ProfileEditorModal } from './components/owner/ProfileEditorModal';
import { ResumeUploaderModal } from './components/resume/ResumeUploaderModal';
import { SiteContentEditorModal } from './components/owner/SiteContentEditorModal';
import { SectionManagerModal } from './components/owner/SectionManagerModal';
import { UnsavedChangesModal } from './components/owner/UnsavedChangesModal';
import { OwnerSecurityModal } from './components/owner/OwnerSecurityModal';
import { GitHubSyncModal, GitHubSyncState } from './components/owner/GitHubSyncModal';
import {
  GitHubSyncStatus,
  PortfolioDataDocument,
  commitPortfolioDataToGitHub,
  fetchGitHubContentStatus,
  fetchPortfolioDataFromGitHub,
  snapshotFromPortfolioDocument,
} from './utils/githubSync';
import { CustomSectionCard, CustomSectionAddPrompt } from './components/portfolio/CustomSectionRenderer';
import { EditableText } from './components/common/EditableText';
import { CustomCursor } from './components/common/CustomCursor';
import { ParallaxBackground } from './components/common/ParallaxBackground';
import { ParallaxEditorModal } from './components/owner/ParallaxEditorModal';
import { SectionReorderWrapper, useTabSectionDrag } from './components/owner/SectionReorderWrapper';
import {
  reconcileTabSectionOrder,
  moveSectionInOrder,
  moveSectionToPosition,
  nudgeSectionInOrder,
  groupTabSectionsForAutoAlign,
  getSectionLabel,
  parseCustomSectionBlockId,
} from './utils/sectionLayout';
import { downloadResumeFile } from './utils/pdfPrint';
import {
  getStoredProjects,
  saveStoredProjects,
  getStoredProfile,
  saveStoredProfile,
  getStoredSiteContent,
  saveStoredSiteContent,
  updateSiteContentKey,
  propagateSiteContentChange,
  propagateProfileChange,
  syncSharedSiteAndProfileFields,
  getStoredResumePdf,
  saveStoredResumePdf,
  generateDefaultResumePdfDataUrl,
  getStoredCustomSections,
  saveStoredCustomSections,
  updateCustomSection,
  deleteCustomSection,
  createCustomSection,
  getStoredResumeMilestones,
  saveStoredResumeMilestones,
  createResumeMilestone,
  updateResumeMilestone,
  deleteResumeMilestone,
  isOwnerSessionActive,
  setOwnerSession,
  isRecognizedOwnerDevice,
  setRecognizedOwnerDevice,
  getTrustedDeviceInfo,
  formatTrustedRemaining,
  TrustedDeviceInfo,
  createProject,
  updateProject,
  deleteProject,
  resetPortfolioToDefaults,
  exportPortfolioBackup,
  importPortfolioBackup,
  OwnerProfile,
  SiteContent,
  StoredResumePdf,
  CustomSection,
  ResumeMilestone,
  OwnerSessionSnapshot,
  createOwnerSessionSnapshot,
  getChangedOwnerSections,
  saveOwnerSessionSnapshot,
  getStoredOwnerSessionBaseline,
  saveStoredOwnerSessionBaseline,
  clearStoredOwnerSessionBaseline,
  getPortfolioDataTimestamp,
  hydratePortfolioStoreFromDocument,
  DEFAULT_AVATAR_URL,
} from './utils/portfolioStorage';
import {
  ArrowRight,
  ArrowLeftRight,
  Search,
  Box,
  Lock,
  CheckCircle2,
  Download,
  FileText,
  Upload,
  Image as ImageIcon,
  Film,
  Plus,
  Trash2,
} from 'lucide-react';

export default function App() {
  const [activeTab, setActiveTab] = useState<'home' | 'work' | 'about' | 'resume' | 'contact'>('home');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [activeProject, setActiveProject] = useState<ProjectItem | null>(null);
  const [isContactOpen, setIsContactOpen] = useState(false);
  const [siteContentEditorTab, setSiteContentEditorTab] = useState<'hero' | 'studio' | 'works' | 'reels' | 'level' | 'about' | 'contact' | 'footer'>('hero');

  // In-memory state seeded synchronously from root /data.json (zero localStorage for portfolio content)
  const [projects, setProjects] = useState<ProjectItem[]>(() => getStoredProjects());
  const [profile, setProfile] = useState<OwnerProfile>(() => getStoredProfile());
  const [siteContent, setSiteContent] = useState<SiteContent>(() => getStoredSiteContent());
  const profileRef = useRef<OwnerProfile>(profile);
  const siteContentRef = useRef<SiteContent>(siteContent);
  profileRef.current = profile;
  siteContentRef.current = siteContent;
  const [resumePdf, setResumePdf] = useState<StoredResumePdf | null>(() => getStoredResumePdf());
  const [customSections, setCustomSections] = useState<CustomSection[]>(() => getStoredCustomSections());
  const [resumeMilestones, setResumeMilestones] = useState<ResumeMilestone[]>(() => getStoredResumeMilestones());

  // Owner Mode State (Private: Only visible to Owner Avinash)
  const [isOwner, setIsOwner] = useState<boolean>(() => isOwnerSessionActive());
  const [trustedDeviceInfo, setTrustedDeviceInfo] = useState<TrustedDeviceInfo>(() =>
    getTrustedDeviceInfo()
  );
  const [isOwnerDevice, setIsOwnerDevice] = useState<boolean>(() => isRecognizedOwnerDevice());
  const [showSecretOwnerTrigger, setShowSecretOwnerTrigger] = useState<boolean>(false);
  const [isPreviewMode, setIsPreviewMode] = useState<boolean>(false);
  const [isOwnerLoginOpen, setIsOwnerLoginOpen] = useState(false);
  const [isProjectEditorOpen, setIsProjectEditorOpen] = useState(false);
  const [isProfileEditorOpen, setIsProfileEditorOpen] = useState(false);
  const [isResumeUploaderOpen, setIsResumeUploaderOpen] = useState(false);
  const [isSiteContentEditorOpen, setIsSiteContentEditorOpen] = useState(false);
  const [isParallaxEditorOpen, setIsParallaxEditorOpen] = useState(false);
  const [isSectionManagerOpen, setIsSectionManagerOpen] = useState(false);
  const [sectionManagerTargetTab, setSectionManagerTargetTab] = useState<'home' | 'work' | 'about' | 'resume' | 'contact'>('work');
  const [editingCustomSection, setEditingCustomSection] = useState<CustomSection | null>(null);
  const [editingProject, setEditingProject] = useState<ProjectItem | null>(null);
  const [statusBanner, setStatusBanner] = useState<string | null>(null);
  const [ownerSessionBaseline, setOwnerSessionBaseline] = useState<OwnerSessionSnapshot | null>(() => {
    if (!isOwnerSessionActive()) return null;
    const savedBaseline = getStoredOwnerSessionBaseline();
    if (savedBaseline) return savedBaseline;
    const initial = createOwnerSessionSnapshot({
      projects: getStoredProjects(),
      profile: getStoredProfile(),
      siteContent: getStoredSiteContent(),
      customSections: getStoredCustomSections(),
      resumeMilestones: getStoredResumeMilestones(),
      resumePdf: getStoredResumePdf(),
    });
    saveStoredOwnerSessionBaseline(initial);
    return initial;
  });
  const [pendingOwnerCloseAction, setPendingOwnerCloseAction] = useState<'logout' | 'forgetDevice' | null>(null);
  const [pendingCloseModalMode, setPendingCloseModalMode] = useState<'unsaved' | 'confirmForget'>('unsaved');
  const [isSecurityModalOpen, setIsSecurityModalOpen] = useState(false);
  const [isGitHubSyncOpen, setIsGitHubSyncOpen] = useState(false);
  const [githubSyncState, setGithubSyncState] = useState<GitHubSyncState>('checking');
  const [githubStatus, setGithubStatus] = useState<GitHubSyncStatus>({
    configured: false,
    hasToken: false,
    hasRepo: false,
    owner: null,
    repo: null,
    branch: 'main',
    path: 'data.json',
    canWriteLocal: false,
  });
  const [lastCommitSha, setLastCommitSha] = useState<string | null>(null);
  const [lastCommitUrl, setLastCommitUrl] = useState<string | null>(null);
  const [lastGitHubSyncedAt, setLastGitHubSyncedAt] = useState<number>(() =>
    getPortfolioDataTimestamp()
  );
  const [lastGitHubError, setLastGitHubError] = useState<string | null>(null);
  const lastGitHubPullAtRef = useRef<number>(0);
  const lastCommittedHashRef = useRef<string | null>(null);
  const hasUnsavedOwnerEditsRef = useRef<boolean>(false);

  const fileInputRef = useRef<HTMLInputElement>(null);

  // Private owner trigger flag: ONLY true if already logged in as owner, recognized owner device, or explicitly invoked via ?owner/shortcut
  const showOwnerTrigger = isOwner || isOwnerDevice || showSecretOwnerTrigger;

  // Check URL query on mount (?owner, ?admin, or ?edit)
  useEffect(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      if (params.has('owner') || params.has('admin') || params.has('edit')) {
        setShowSecretOwnerTrigger(true);
        setIsOwnerLoginOpen(true);
      }
    }
  }, []);

  // Shortcut Ctrl+Shift+E (or Cmd+Shift+E)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 'e') {
        e.preventDefault();
        setShowSecretOwnerTrigger(true);
        if (isOwner) {
          setIsPreviewMode((prev) => !prev);
        } else {
          setIsOwnerLoginOpen(true);
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOwner]);

  // Enforce strict 10-minute maximum lifetime for trusted device recognition
  useEffect(() => {
    const syncTrustedDevice = () => {
      const info = getTrustedDeviceInfo();
      setTrustedDeviceInfo(info);
      setIsOwnerDevice(info.isTrusted);
    };

    syncTrustedDevice();
    window.addEventListener('focus', syncTrustedDevice);
    window.addEventListener('storage', syncTrustedDevice);

    if (!trustedDeviceInfo.isTrusted) {
      return () => {
        window.removeEventListener('focus', syncTrustedDevice);
        window.removeEventListener('storage', syncTrustedDevice);
      };
    }

    const expiryMs = trustedDeviceInfo.expiresAt
      ? Math.max(0, trustedDeviceInfo.expiresAt - Date.now()) + 200
      : null;

    const expiryTimer =
      expiryMs !== null
        ? window.setTimeout(() => {
            const latest = getTrustedDeviceInfo();
            setTrustedDeviceInfo(latest);
            if (!latest.isTrusted) {
              setIsOwnerDevice(false);
              setShowSecretOwnerTrigger(false);
            }
          }, expiryMs)
        : null;

    return () => {
      if (expiryTimer !== null) window.clearTimeout(expiryTimer);
      window.removeEventListener('focus', syncTrustedDevice);
      window.removeEventListener('storage', syncTrustedDevice);
    };
  }, [trustedDeviceInfo.isTrusted, trustedDeviceInfo.expiresAt]);

  const showBanner = (msg: string) => {
    setStatusBanner(msg);
    setTimeout(() => {
      setStatusBanner(null);
    }, 4000);
  };

  const currentOwnerSnapshot = useMemo<OwnerSessionSnapshot>(
    () => ({
      projects,
      profile,
      siteContent,
      customSections,
      resumeMilestones,
      resumePdf,
    }),
    [projects, profile, siteContent, customSections, resumeMilestones, resumePdf]
  );

  const currentOwnerSnapshotRef = useRef<OwnerSessionSnapshot>(currentOwnerSnapshot);
  currentOwnerSnapshotRef.current = currentOwnerSnapshot;

  const applyPortfolioDocument = (doc: PortfolioDataDocument, bannerText?: string) => {
    hydratePortfolioStoreFromDocument(doc);
    const hydratedSnapshot = createOwnerSessionSnapshot({
      projects: getStoredProjects(),
      profile: getStoredProfile(),
      siteContent: getStoredSiteContent(),
      customSections: getStoredCustomSections(),
      resumeMilestones: getStoredResumeMilestones(),
      resumePdf: getStoredResumePdf(),
    });

    lastCommittedHashRef.current = JSON.stringify(hydratedSnapshot);
    setProjects(hydratedSnapshot.projects);
    setProfile(hydratedSnapshot.profile);
    setSiteContent(hydratedSnapshot.siteContent);
    setCustomSections(hydratedSnapshot.customSections);
    setResumeMilestones(hydratedSnapshot.resumeMilestones);
    setResumePdf(hydratedSnapshot.resumePdf);
    setLastGitHubSyncedAt(Number(doc.updatedAt) || Date.now());

    if (isOwnerSessionActive()) {
      setOwnerSessionBaseline(hydratedSnapshot);
      saveStoredOwnerSessionBaseline(hydratedSnapshot);
    }

    if (bannerText) {
      showBanner(bannerText);
    }
  };

  const pullLatestDataJson = async (options?: {
    force?: boolean;
    showNoChangesBanner?: boolean;
  }): Promise<{ ok: boolean; message?: string }> => {
    const now = Date.now();
    if (!options?.force && now - lastGitHubPullAtRef.current < 4000) {
      return { ok: true };
    }
    lastGitHubPullAtRef.current = now;

    // Never overwrite uncommitted Owner Mode edits in flight unless explicitly forced
    if (!options?.force && hasUnsavedOwnerEditsRef.current) {
      return { ok: true };
    }

    const res = await fetchPortfolioDataFromGitHub();
    if (!res.ok || !res.data) {
      if (res.notConfigured) {
        setGithubSyncState(githubStatus.canWriteLocal ? 'local-saved' : 'needs-config');
      } else {
        setLastGitHubError(res.error || 'Could not load data.json');
        setGithubSyncState('error');
      }
      return { ok: false, message: res.error || 'Could not load data.json.' };
    }

    setLastGitHubError(null);
    const remoteTs = Number(res.updatedAt) || Number(res.data.updatedAt) || 0;
    const knownTs = getPortfolioDataTimestamp();

    if (options?.force || remoteTs > knownTs) {
      applyPortfolioDocument(
        res.data,
        options?.force ? 'Loaded latest data.json from repository.' : undefined
      );
      if (res.source === 'github') {
        setGithubSyncState('committed');
      } else if (githubStatus.configured) {
        setGithubSyncState('committed');
      } else if (githubStatus.canWriteLocal) {
        setGithubSyncState('local-saved');
      }
      return { ok: true, message: 'Loaded latest data.json and updated portfolio.' };
    }

    if (res.source === 'github' || githubStatus.configured) {
      setGithubSyncState('committed');
    } else if (githubStatus.canWriteLocal) {
      setGithubSyncState('local-saved');
    } else {
      setGithubSyncState('needs-config');
    }

    if (options?.showNoChangesBanner) {
      showBanner('Portfolio already matches the latest data.json.');
    }
    return { ok: true, message: 'Portfolio already matches the latest data.json.' };
  };

  const commitSnapshotToGitHub = async (
    snapshot: OwnerSessionSnapshot,
    options?: {
      commitMessage?: string;
      keepalive?: boolean;
      updateBaseline?: boolean;
    }
  ): Promise<{ ok: boolean; committedToGitHub?: boolean; savedToLocalFile?: boolean; message?: string }> => {
    const ts = Date.now();
    saveOwnerSessionSnapshot(snapshot, ts);
    setGithubSyncState('committing');
    setLastGitHubError(null);

    const res = await commitPortfolioDataToGitHub(snapshot, {
      updatedAt: ts,
      commitMessage: options?.commitMessage,
      keepalive: options?.keepalive,
    });

    if (res.ok) {
      const committedHash = JSON.stringify(createOwnerSessionSnapshot(snapshot));
      lastCommittedHashRef.current = committedHash;
      setLastGitHubSyncedAt(res.updatedAt || ts);

      if (res.commitSha) setLastCommitSha(res.commitSha);
      if (res.commitUrl) setLastCommitUrl(res.commitUrl);

      if (options?.updateBaseline !== false && isOwnerSessionActive()) {
        const freshBaseline = createOwnerSessionSnapshot(snapshot);
        setOwnerSessionBaseline(freshBaseline);
        saveStoredOwnerSessionBaseline(freshBaseline);
      }

      if (res.committedToGitHub) {
        setGithubSyncState('committed');
        return {
          ok: true,
          committedToGitHub: true,
          savedToLocalFile: res.savedToLocalFile,
          message: res.commitSha
            ? `Committed data.json to GitHub (${res.commitSha.slice(0, 7)})!`
            : 'Committed data.json to GitHub repository!',
        };
      }

      if (res.savedToLocalFile) {
        setGithubSyncState('local-saved');
        return {
          ok: true,
          committedToGitHub: false,
          savedToLocalFile: true,
          message:
            'Saved to local data.json (set GITHUB_TOKEN in Vercel to commit remotely).',
        };
      }

      setGithubSyncState('needs-config');
      return {
        ok: true,
        committedToGitHub: false,
        message: 'Changes applied in session — configure GITHUB_TOKEN in Vercel to commit data.json.',
      };
    }

    if (res.notConfigured) {
      setGithubSyncState('needs-config');
      setLastGitHubError(res.error || 'GITHUB_TOKEN is not configured in server environment.');
      return {
        ok: false,
        message: res.error || 'GITHUB_TOKEN is not configured in Vercel environment variables.',
      };
    }

    setGithubSyncState('error');
    setLastGitHubError(res.error || 'GitHub Contents API commit failed.');
    return {
      ok: false,
      message: res.error || 'Failed to commit data.json to GitHub.',
    };
  };

  // Probe server GitHub configuration & pull live data.json on mount, focus & interval
  useEffect(() => {
    let cancelled = false;

    const initGitHubSync = async () => {
      const status = await fetchGitHubContentStatus();
      if (cancelled) return;
      setGithubStatus(status);
      lastCommittedHashRef.current = JSON.stringify(currentOwnerSnapshotRef.current);

      const res = await fetchPortfolioDataFromGitHub();
      if (cancelled) return;

      if (res.ok && res.data) {
        const remoteTs = Number(res.updatedAt) || Number(res.data.updatedAt) || 0;
        const bundledTs = getPortfolioDataTimestamp();
        if (remoteTs > bundledTs && !hasUnsavedOwnerEditsRef.current) {
          applyPortfolioDocument(res.data);
        }
        setGithubSyncState(
          status.configured
            ? 'committed'
            : status.canWriteLocal
            ? 'local-saved'
            : 'needs-config'
        );
      } else {
        setGithubSyncState(
          status.configured
            ? 'committed'
            : status.canWriteLocal
            ? 'local-saved'
            : 'needs-config'
        );
      }
    };

    void initGitHubSync();

    const handleFocus = () => {
      void pullLatestDataJson({ force: false });
    };
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        void pullLatestDataJson({ force: false });
      }
    };

    const interval = setInterval(() => {
      void pullLatestDataJson({ force: false });
    }, 30_000);

    window.addEventListener('focus', handleFocus);
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      cancelled = true;
      clearInterval(interval);
      window.removeEventListener('focus', handleFocus);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, []);

  const changedOwnerSections = useMemo(
    () => (isOwner ? getChangedOwnerSections(ownerSessionBaseline, currentOwnerSnapshot) : []),
    [isOwner, ownerSessionBaseline, currentOwnerSnapshot]
  );

  const hasUnsavedOwnerEdits = changedOwnerSections.length > 0;
  hasUnsavedOwnerEditsRef.current = hasUnsavedOwnerEdits;

  // Auto-commit data.json shortly after Owner Mode edits when GITHUB_TOKEN (or local preview file write) is ready
  useEffect(() => {
    if (!isOwner || (!githubStatus.configured && !githubStatus.canWriteLocal)) return;
    const nextHash = JSON.stringify(currentOwnerSnapshot);
    if (lastCommittedHashRef.current === null) {
      lastCommittedHashRef.current = nextHash;
      return;
    }
    if (nextHash === lastCommittedHashRef.current) {
      return;
    }

    const timer = setTimeout(() => {
      void commitSnapshotToGitHub(currentOwnerSnapshot, { updateBaseline: true });
    }, 1800);

    return () => clearTimeout(timer);
  }, [currentOwnerSnapshot, isOwner, githubStatus.configured, githubStatus.canWriteLocal]);

  // Warn before browser tab reload/close when Owner Mode has unsaved edits
  useEffect(() => {
    if (!isOwner || !hasUnsavedOwnerEdits) return;
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [isOwner, hasUnsavedOwnerEdits]);

  // Filter projects using pure tested logic
  const effectiveCategory = selectedCategory === 'unity' ? 'all' : selectedCategory;
  const filteredProjects = filterProjects(projects, effectiveCategory, searchQuery);

  const handleOpenInStudio = () => {
    setActiveTab('work');
    setTimeout(() => {
      const studioEl = document.getElementById('studio');
      if (studioEl) {
        studioEl.scrollIntoView({ behavior: 'smooth' });
      }
    }, 150);
  };

  // Direct Resume PDF Download Trigger
  const handleDownloadResume = () => {
    if (resumePdf && resumePdf.dataUrl) {
      void downloadResumeFile(
        resumePdf.dataUrl,
        resumePdf.filename || 'Avinash_Game_Designer_Lighting_Artist_Resume.pdf'
      ).catch(() => {
        showBanner('Could not download uploaded resume PDF. Try re-uploading it.');
      });
      showBanner(`Downloading Resume: ${resumePdf.filename}`);
    } else {
      if (isOwner && !isPreviewMode) {
        setIsResumeUploaderOpen(true);
        showBanner('Upload your custom Resume PDF here.');
      } else {
        const fallbackUrl = generateDefaultResumePdfDataUrl(profile);
        void downloadResumeFile(
          fallbackUrl,
          `${profile.name}_Game_Designer_Lighting_Artist_Resume.pdf`
        );
        showBanner('Downloading official portfolio resume summary PDF.');
      }
    }
  };

  // Single-line text update handler with automatic cross-site synchronization
  const handleUpdateSiteLine = <K extends keyof SiteContent>(key: K, val: any) => {
    const synced = propagateSiteContentChange(
      key,
      val,
      siteContentRef.current,
      profileRef.current
    );
    siteContentRef.current = synced.siteContent;
    profileRef.current = synced.profile;
    setSiteContent(synced.siteContent);
    setProfile(synced.profile);
    showBanner(val === '' ? `Removed: ${String(key)}` : `Updated: ${String(key)}`);
  };

  // Owner Handlers
  const handleAddNewProject = () => {
    setEditingProject(null);
    setIsProjectEditorOpen(true);
  };

  const handleEditProject = (proj: ProjectItem) => {
    setEditingProject(proj);
    setIsProjectEditorOpen(true);
  };

  const handleDeleteProject = (id: string) => {
    const updated = deleteProject(id, projects);
    setProjects(updated);
    showBanner('Project deleted successfully.');
  };

  const handleSaveProject = (savedProj: ProjectItem) => {
    if (editingProject) {
      const updated = updateProject(savedProj.id, savedProj, projects);
      setProjects(updated);
      showBanner(`Project "${savedProj.title}" updated.`);
    } else {
      const updated = createProject(savedProj, projects);
      setProjects(updated);
      showBanner(`New project "${savedProj.title}" published!`);
    }
  };

  const handleSaveProfile = (newProfile: OwnerProfile) => {
    const synced = propagateProfileChange(
      newProfile,
      profileRef.current,
      siteContentRef.current
    );
    profileRef.current = synced.profile;
    siteContentRef.current = synced.siteContent;
    setProfile(synced.profile);
    setSiteContent(synced.siteContent);
    showBanner('Site profile and shared details synced across the website.');
  };

  // Custom Sections Handlers (Add or manage sections in tabs)
  const handleUpdateCustomSection = (id: string, updated: Partial<CustomSection>) => {
    const res = updateCustomSection(id, updated, customSections);
    setCustomSections(res);
    showBanner('Custom section updated.');
  };

  const handleDeleteCustomSection = (id: string) => {
    const res = deleteCustomSection(id, customSections);
    setCustomSections(res);
    showBanner('Custom section deleted.');
  };

  const handleSaveCustomSections = (newSections: CustomSection[]) => {
    saveStoredCustomSections(newSections);
    setCustomSections(newSections);
    showBanner('Tab sections saved successfully!');
  };

  const handleOpenAddSection = (tab: 'home' | 'work' | 'about' | 'resume' | 'contact' = 'work') => {
    setEditingCustomSection(null);
    setSectionManagerTargetTab(tab);
    setIsSectionManagerOpen(true);
  };

  const handleOpenEditSection = (section: CustomSection) => {
    setEditingCustomSection(section);
    setSectionManagerTargetTab(section.tab);
    setIsSectionManagerOpen(true);
  };

  // Resume Milestones Handlers (Interactive timeline & photo upload)
  const handleUpdateResumeMilestone = (id: string, updated: Partial<ResumeMilestone>) => {
    const res = updateResumeMilestone(id, updated, resumeMilestones);
    setResumeMilestones(res);
    showBanner('Career milestone updated.');
  };

  const handleCreateResumeMilestone = (milestone: ResumeMilestone) => {
    const res = createResumeMilestone(milestone, resumeMilestones);
    setResumeMilestones(res);
    showBanner('New career milestone published!');
  };

  const handleDeleteResumeMilestone = (id: string) => {
    const res = deleteResumeMilestone(id, resumeMilestones);
    setResumeMilestones(res);
    showBanner('Milestone deleted.');
  };

  const handleReorderResumeMilestones = (nextMilestones: ResumeMilestone[]) => {
    saveStoredResumeMilestones(nextMilestones);
    setResumeMilestones(nextMilestones);
    showBanner('Timeline chapters reordered.');
  };

  const handleExportBackup = () => {
    const jsonStr = exportPortfolioBackup(projects, profile, siteContent, customSections, resumeMilestones);
    const blob = new Blob([jsonStr], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `avinash_portfolio_full_backup_${new Date().toISOString().split('T')[0]}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showBanner('Portfolio backup exported to JSON.');
  };

  const handleImportBackup = () => {
    fileInputRef.current?.click();
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const content = event.target?.result as string;
      if (content) {
        const result = importPortfolioBackup(content);
        if (result.success && result.projects && result.profile) {
          setProjects(result.projects);
          setProfile(result.profile);
          if (result.siteContent) {
            setSiteContent(result.siteContent);
          }
          if (result.customSections) {
            setCustomSections(result.customSections);
          }
          if (result.resumeMilestones) {
            setResumeMilestones(result.resumeMilestones);
          }
          if (result.resumePdf) {
            setResumePdf(result.resumePdf);
          }
          showBanner('Portfolio and site copy restored successfully from backup.');
        } else {
          showBanner(`Import failed: ${result.error || 'Invalid backup file'}`);
        }
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleResetDefaults = () => {
    if (confirm('Reset your portfolio, site copy, and profile to the original factory default showcase?')) {
      const res = resetPortfolioToDefaults();
      setProjects(res.projects);
      setProfile(res.profile);
      setSiteContent(res.siteContent);
      setCustomSections(res.customSections);
      setResumeMilestones(res.resumeMilestones);
      setResumePdf(null);
      const resetSnapshot: OwnerSessionSnapshot = {
        projects: res.projects,
        profile: res.profile,
        siteContent: res.siteContent,
        customSections: res.customSections,
        resumeMilestones: res.resumeMilestones,
        resumePdf: null,
      };
      void commitSnapshotToGitHub(resetSnapshot, {
        commitMessage: 'chore(portfolio): reset data.json to factory defaults',
        updateBaseline: true,
      });
      showBanner('Portfolio reset to default showcase data.');
    }
  };

  const executeCloseOwnerMode = (action: 'logout' | 'forgetDevice', bannerMsg?: string) => {
    setOwnerSession(false);
    setIsOwner(false);
    setIsPreviewMode(false);
    setIsSecurityModalOpen(false);
    clearStoredOwnerSessionBaseline();
    setOwnerSessionBaseline(null);
    setPendingOwnerCloseAction(null);

    if (action === 'forgetDevice') {
      setRecognizedOwnerDevice(false);
      setTrustedDeviceInfo({ isTrusted: false, trustedAt: null, expiresAt: null, remainingMs: 0 });
      setIsOwnerDevice(false);
      setShowSecretOwnerTrigger(false);
      showBanner(bannerMsg || 'Owner button is now 100% hidden on this device.');
    } else {
      showBanner(bannerMsg || 'Signed out of owner mode.');
    }
  };

  const handleSaveAllOwnerChanges = async () => {
    const res = await commitSnapshotToGitHub(currentOwnerSnapshotRef.current, {
      updateBaseline: true,
    });
    if (res.ok) {
      showBanner(res.message || 'Committed data.json to GitHub!');
    } else {
      showBanner(res.message || 'Commit failed — open GitHub Sync to check GITHUB_TOKEN.');
      setIsGitHubSyncOpen(true);
    }
  };

  const handleLogout = () => {
    if (hasUnsavedOwnerEdits) {
      setPendingCloseModalMode('unsaved');
      setPendingOwnerCloseAction('logout');
      return;
    }
    executeCloseOwnerMode('logout');
  };

  const handleForgetDevice = () => {
    if (hasUnsavedOwnerEdits) {
      setPendingCloseModalMode('unsaved');
      setPendingOwnerCloseAction('forgetDevice');
      return;
    }
    setPendingCloseModalMode('confirmForget');
    setPendingOwnerCloseAction('forgetDevice');
  };

  const handleSaveAndCloseOwnerMode = async () => {
    const action = pendingOwnerCloseAction || 'logout';
    const res = await commitSnapshotToGitHub(currentOwnerSnapshotRef.current, {
      updateBaseline: true,
      keepalive: true,
    });
    executeCloseOwnerMode(
      action,
      action === 'forgetDevice'
        ? res.committedToGitHub
          ? 'Committed data.json to GitHub and hid Owner button on this device.'
          : 'Saved changes and hid Owner button on this device.'
        : res.committedToGitHub
        ? 'Committed data.json to GitHub and closed Owner Mode.'
        : res.message || 'Changes saved and Owner Mode closed.'
    );
  };

  const handleDiscardAndCloseOwnerMode = () => {
    const action = pendingOwnerCloseAction || 'logout';
    if (ownerSessionBaseline) {
      const restored = createOwnerSessionSnapshot(ownerSessionBaseline);
      setProjects(restored.projects);
      setProfile(restored.profile);
      setSiteContent(restored.siteContent);
      setCustomSections(restored.customSections);
      setResumeMilestones(restored.resumeMilestones);
      setResumePdf(restored.resumePdf);
      saveOwnerSessionSnapshot(restored);
      lastCommittedHashRef.current = JSON.stringify(restored);
    }
    executeCloseOwnerMode(
      action,
      action === 'forgetDevice'
        ? 'Changes discarded and Owner button hidden on this device.'
        : 'Changes discarded and Owner Mode closed.'
    );
  };

  const handleLoginSuccess = (trustDevice: boolean = true) => {
    const snapshot = createOwnerSessionSnapshot(currentOwnerSnapshot);
    setOwnerSessionBaseline(snapshot);
    saveStoredOwnerSessionBaseline(snapshot);
    setOwnerSession(true);
    setRecognizedOwnerDevice(trustDevice);
    const info = getTrustedDeviceInfo();
    setTrustedDeviceInfo(info);
    setIsOwnerDevice(info.isTrusted);
    setShowSecretOwnerTrigger(true);
    setIsOwner(true);
    setIsPreviewMode(false);
    showBanner(
      trustDevice
        ? 'Welcome back, Avinash! Device trusted for Quick Unlock (10 min max).'
        : 'Welcome back, Avinash! Owner Mode is unlocked.'
    );
  };

  const handleQuickUnlock = () => {
    const liveTrust = getTrustedDeviceInfo();
    setTrustedDeviceInfo(liveTrust);
    if (!liveTrust.isTrusted) {
      setIsOwnerDevice(false);
      setShowSecretOwnerTrigger(false);
      setIsOwnerLoginOpen(true);
      showBanner('Trusted device window expired after 10 mins. Please verify 2FA.');
      return;
    }

    const snapshot = createOwnerSessionSnapshot(currentOwnerSnapshot);
    setOwnerSessionBaseline(snapshot);
    saveStoredOwnerSessionBaseline(snapshot);
    setOwnerSession(true);
    setIsOwnerDevice(true);
    setShowSecretOwnerTrigger(true);
    setIsOwner(true);
    setIsPreviewMode(false);
    setIsOwnerLoginOpen(false);
    showBanner(
      `Quick Unlock active — trusted device window ends in ${formatTrustedRemaining(
        liveTrust.remainingMs
      )}.`
    );
  };

  const ownerCanEdit = isOwner && !isPreviewMode;
  const showHomeHeroText = siteContent.homeShowHeroText !== false;
  const showHomePortrait = siteContent.homeShowPortrait !== false;
  const showStudioSection = siteContent.workShowStudio !== false;
  const showWorksSection = siteContent.workShowWorksGrid !== false;
  const showReelsSection = siteContent.workShowReels !== false;
  const showReelPlayer = siteContent.workShowReelPlayer !== false;
  const showAbSlider = siteContent.workShowAbSlider !== false;
  const visibleReelsCount = (showReelPlayer ? 1 : 0) + (showAbSlider ? 1 : 0);
  const reelsOrder: ('player' | 'slider')[] = siteContent.workReelsOrder || ['player', 'slider'];

  // Unified ordered sections & auto-alignment for HOME tab
  const homeFullOrder = useMemo(
    () => reconcileTabSectionOrder('home', siteContent.tabSectionOrders?.home, customSections),
    [siteContent.tabSectionOrders?.home, customSections]
  );

  const homeCustomMap = useMemo(
    () => new Map(customSections.filter((s) => s.tab === 'home').map((s) => [s.id, s])),
    [customSections]
  );

  const homeVisibleOrder = useMemo(
    () =>
      homeFullOrder.filter((blockId) => {
        if (blockId === 'home:hero-text') return showHomeHeroText;
        if (blockId === 'home:hero-portrait') return showHomePortrait;
        const cid = parseCustomSectionBlockId(blockId);
        if (cid) {
          const sec = homeCustomMap.get(cid);
          return Boolean(sec && sec.visible !== false);
        }
        return false;
      }),
    [homeFullOrder, showHomeHeroText, showHomePortrait, homeCustomMap]
  );

  const homeLayoutGroups = useMemo(
    () => groupTabSectionsForAutoAlign('home', homeVisibleOrder),
    [homeVisibleOrder]
  );

  const commitTabOrder = (tab: 'home' | 'work', nextOrder: string[]) => {
    handleUpdateSiteLine('tabSectionOrders', {
      ...(siteContent.tabSectionOrders || {}),
      [tab]: nextOrder,
    });
  };

  const homeDrag = useTabSectionDrag((sourceId, targetId, placement) => {
    commitTabOrder('home', moveSectionInOrder(homeFullOrder, sourceId, targetId, placement));
  });

  // Unified ordered sections for WORK tab
  const workFullOrder = useMemo(
    () => reconcileTabSectionOrder('work', siteContent.tabSectionOrders?.work, customSections),
    [siteContent.tabSectionOrders?.work, customSections]
  );

  const workCustomMap = useMemo(
    () => new Map(customSections.filter((s) => s.tab === 'work').map((s) => [s.id, s])),
    [customSections]
  );

  const workVisibleOrder = useMemo(
    () =>
      workFullOrder.filter((blockId) => {
        if (blockId === 'work:studio') return showStudioSection;
        if (blockId === 'work:works') return showWorksSection;
        if (blockId === 'work:reels') return showReelsSection;
        const cid = parseCustomSectionBlockId(blockId);
        if (cid) {
          const sec = workCustomMap.get(cid);
          return Boolean(sec && sec.visible !== false);
        }
        return false;
      }),
    [workFullOrder, showStudioSection, showWorksSection, showReelsSection, workCustomMap]
  );

  const workDrag = useTabSectionDrag((sourceId, targetId, placement) => {
    commitTabOrder('work', moveSectionInOrder(workFullOrder, sourceId, targetId, placement));
  });

  return (
    <div className="min-h-screen bg-[#050505] text-zinc-100 flex flex-col selection:bg-red-500/30 selection:text-white print:bg-white print:text-zinc-950">
      {/* Interactive Multi-Layer Parallax Background */}
      <ParallaxBackground settings={siteContent.parallaxSettings} />

      {/* Unique Smooth Interactive Cursor */}
      <div className="print:hidden">
        <CustomCursor />
      </div>

      {/* Hidden file input for backup imports */}
      <input
        type="file"
        ref={fileInputRef}
        onChange={handleFileChange}
        accept=".json"
        className="hidden"
      />

      {/* Owner Control Bar (Visible when owner is logged in) */}
      {isOwner && (
        <OwnerBar
          onAddNewProject={handleAddNewProject}
          onAddNewSection={() => handleOpenAddSection(activeTab)}
          onAddNewMilestone={() => {
            setActiveTab('about');
            const newId = `milestone-${Date.now()}`;
            handleCreateResumeMilestone({
              id: newId,
              year: `${new Date().getFullYear()} — Present`,
              role: 'Senior Game Designer & Technical Lighting Lead',
              studio: 'Studio Name · Project Title',
              location: 'Remote',
              description: 'Describe core gameplay loops, mechanics architecture, and level pacing systems.',
              achievements: [
                'Engineered responsive combat traversal mechanics and encounter pacing.',
                'Applied diegetic lighting to reinforce subconscious player wayfinding at 60 FPS.',
              ],
              techStack: ['Unreal Engine 5.4', 'Game Design', 'Blueprints', 'Lumen GI'],
              photoUrl: 'https://images.unsplash.com/photo-1542751371-adc38448a05e?auto=format&fit=crop&w=1200&q=80',
              photoCaption: 'Mechanics blockout & sightline analysis pass',
            });
            setTimeout(() => {
              const el = document.getElementById('career-timeline');
              if (el) {
                el.scrollIntoView({ behavior: 'smooth' });
              } else {
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }
            }, 150);
          }}
          onOpenSectionManager={() => {
            setEditingCustomSection(null);
            setSectionManagerTargetTab(activeTab);
            setIsSectionManagerOpen(true);
          }}
          onEditProfile={() => setIsProfileEditorOpen(true)}
          onOpenResumeUploader={() => setIsResumeUploaderOpen(true)}
          onOpenAllLinesEditor={() => setIsSiteContentEditorOpen(true)}
          onExportBackup={handleExportBackup}
          onImportBackup={handleImportBackup}
          onResetDefaults={handleResetDefaults}
          isPreviewMode={isPreviewMode}
          onTogglePreview={() => setIsPreviewMode(!isPreviewMode)}
          onLogout={handleLogout}
          onForgetDevice={handleForgetDevice}
          hasCustomResumePdf={Boolean(resumePdf)}
          hasUnsavedChanges={hasUnsavedOwnerEdits}
          onSaveChanges={handleSaveAllOwnerChanges}
          onOpenSecurity={() => setIsSecurityModalOpen(true)}
          githubSyncState={githubSyncState}
          githubRepoLabel={
            githubStatus.owner && githubStatus.repo
              ? `${githubStatus.owner}/${githubStatus.repo}`
              : null
          }
          lastCommitSha={lastCommitSha}
          onOpenGitHubSync={() => setIsGitHubSyncOpen(true)}
          isTrustedDevice={trustedDeviceInfo.isTrusted}
          trustedExpiresAt={trustedDeviceInfo.expiresAt}
          ownerEmail={siteContent.contactEmail || profile.email || undefined}
          onOpenParallaxEditor={() => setIsParallaxEditorOpen(true)}
        />
      )}

      {/* Floating status banner */}
      {statusBanner && (
        <div className="print:hidden fixed bottom-6 right-6 z-50 bg-red-600 text-white font-mono text-xs px-4 py-2.5 rounded-xl shadow-2xl flex items-center gap-2 animate-in slide-in-from-bottom-2 duration-300">
          <CheckCircle2 className="w-4 h-4 text-white" />
          <span>{statusBanner}</span>
        </div>
      )}

      {/* 1. Header (Home, Work, About, Resume, Contact) */}
      <Header
        activeTab={activeTab}
        onSelectTab={(tab) => {
          setActiveTab(tab);
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        onOpenContact={() => {
          setActiveTab('contact');
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        onOpenResume={() => {
          setActiveTab('resume');
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        avatarUrl={siteContent.avatarUrl || DEFAULT_AVATAR_URL}
        brandName={profile.name || siteContent.heroKickerName}
        brandSubtitle={profile.title ?? siteContent.heroKickerSubtitle}
        onOpenOwnerLogin={() => setIsOwnerLoginOpen(true)}
        isOwner={isOwner}
        showOwnerTrigger={showOwnerTrigger}
      />

      <main className="flex-1 relative z-10">
        {activeTab === 'home' && (() => {
          const renderHomeWrapper = (blockId: string, children: React.ReactNode, className = '') => {
            const posIdx = homeVisibleOrder.indexOf(blockId);
            return (
              <SectionReorderWrapper
                key={blockId}
                sectionId={blockId}
                label={getSectionLabel('home', blockId, customSections)}
                isOwner={ownerCanEdit}
                positionIndex={posIdx >= 0 ? posIdx : 0}
                totalCount={homeVisibleOrder.length}
                draggingId={homeDrag.draggingId}
                dropTarget={homeDrag.dropTarget}
                onMoveUp={() =>
                  commitTabOrder('home', nudgeSectionInOrder(homeFullOrder, blockId, 'up', homeVisibleOrder))
                }
                onMoveDown={() =>
                  commitTabOrder('home', nudgeSectionInOrder(homeFullOrder, blockId, 'down', homeVisibleOrder))
                }
                onMoveToPosition={(targetIdx) =>
                  commitTabOrder('home', moveSectionToPosition(homeFullOrder, blockId, targetIdx, homeVisibleOrder))
                }
                onDragStart={homeDrag.handleDragStart}
                onDragOver={homeDrag.handleDragOver}
                onDrop={homeDrag.handleDrop}
                onDragEnd={homeDrag.handleDragEnd}
                className={className}
              >
                {children}
              </SectionReorderWrapper>
            );
          };

          const renderHomeHeroText = (isSplit: boolean) => (
            <div>
              {/* Owner Background Video & Section Controls */}
              {ownerCanEdit && (
                <div className="mb-3 flex flex-wrap items-center gap-2">
                  <button
                    onClick={() => {
                      setSiteContentEditorTab('hero');
                      setIsSiteContentEditorOpen(true);
                    }}
                    className="px-2.5 py-1 text-[11px] font-mono text-zinc-300 bg-zinc-900/90 border border-zinc-800 rounded-lg hover:border-red-500/60 transition-colors flex items-center gap-1.5 shadow-sm cursor-pointer"
                    title="Upload or change hero background video"
                  >
                    <Film className="w-3.5 h-3.5 text-red-500" />
                    <span>{siteContent.heroBackgroundVideoUrl ? '✓ Custom BG Video Active' : 'Upload Hero Background Video'}</span>
                  </button>
                  {siteContent.heroBackgroundVideoUrl && (
                    <button
                      onClick={() => handleUpdateSiteLine('heroBackgroundVideoUrl', '')}
                      className="text-[10px] font-mono text-zinc-500 hover:text-red-400 cursor-pointer"
                      title="Reset to default ambient background"
                    >
                      Reset
                    </button>
                  )}
                  <button
                    onClick={() => handleUpdateSiteLine('homeShowHeroText', false)}
                    className="px-2.5 py-1 text-[11px] font-mono text-red-300 bg-red-950/30 border border-red-900/50 rounded-lg hover:bg-red-900/50 transition-colors flex items-center gap-1 cursor-pointer"
                    title="Remove hero intro block (re-enable via Manage Sections)"
                  >
                    <Trash2 className="w-3 h-3" />
                    <span>Remove Hero Text</span>
                  </button>
                </div>
              )}

              {/* Unboxed Kicker (§1.A Zero-Pill Rule) */}
              {(ownerCanEdit || siteContent.heroKickerName || siteContent.heroKickerSubtitle) && (
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-mono text-zinc-400 mb-4 tracking-wide uppercase">
                  {(ownerCanEdit || siteContent.heroKickerName) && (
                    <span className="text-red-500 font-bold whitespace-nowrap">
                      <EditableText
                        value={siteContent.heroKickerName}
                        onChange={(v) => handleUpdateSiteLine('heroKickerName', v)}
                        isOwner={ownerCanEdit}
                        label="Artist Name"
                      />
                    </span>
                  )}
                  {(ownerCanEdit || (siteContent.heroKickerName && siteContent.heroKickerSubtitle)) && (
                    <span aria-hidden="true" className="text-zinc-600 shrink-0">·</span>
                  )}
                  {(ownerCanEdit || siteContent.heroKickerSubtitle) && (
                    <span className="min-w-0">
                      <EditableText
                        value={siteContent.heroKickerSubtitle}
                        onChange={(v) => handleUpdateSiteLine('heroKickerSubtitle', v)}
                        isOwner={ownerCanEdit}
                        label="Engine & Focus"
                      />
                    </span>
                  )}
                </div>
              )}

              {/* Refined Display Headline */}
              <h1 className="text-4xl sm:text-5xl lg:text-6xl xl:text-7xl font-display font-extrabold tracking-tight text-white leading-[1.08] text-balance">
                <EditableText
                  value={siteContent.heroHeadline}
                  onChange={(v) => handleUpdateSiteLine('heroHeadline', v)}
                  isOwner={ownerCanEdit}
                  label="Display Headline"
                  as="span"
                />
              </h1>

              {/* Lead copy */}
              <p
                className={`text-base sm:text-lg text-zinc-300 leading-relaxed mt-6 font-light text-justify ${
                  isSplit ? 'max-w-3xl' : 'w-full'
                }`}
              >
                <EditableText
                  value={siteContent.heroLeadCopy}
                  onChange={(v) => handleUpdateSiteLine('heroLeadCopy', v)}
                  isOwner={ownerCanEdit}
                  label="Hero Lead Narrative"
                  multiline={true}
                  as="span"
                />
              </p>

              {/* Primary Call to Actions */}
              <div className="flex flex-wrap items-center gap-3.5 mt-8">
                {ownerCanEdit ? (
                  <div
                    role="button"
                    tabIndex={0}
                    onClick={() => {
                      setActiveTab('work');
                      setTimeout(() => {
                        const studioEl = document.getElementById('studio');
                        if (studioEl) {
                          studioEl.scrollIntoView({ behavior: 'smooth' });
                        }
                      }, 120);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        setActiveTab('work');
                        setTimeout(() => {
                          const studioEl = document.getElementById('studio');
                          if (studioEl) {
                            studioEl.scrollIntoView({ behavior: 'smooth' });
                          }
                        }, 120);
                      }
                    }}
                    className="px-5 py-3 bg-red-600 hover:bg-red-500 text-white font-medium rounded-xl text-sm transition-all flex items-center gap-2 shadow-lg shadow-red-600/30 font-sans cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <Box className="w-4 h-4 text-white shrink-0" />
                    <EditableText
                      value={siteContent.heroLabCtaText}
                      onChange={(v) => handleUpdateSiteLine('heroLabCtaText', v)}
                      isOwner={ownerCanEdit}
                      label="Studio CTA Label"
                      as="span"
                    />
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setActiveTab('work');
                      setTimeout(() => {
                        const studioEl = document.getElementById('studio');
                        if (studioEl) {
                          studioEl.scrollIntoView({ behavior: 'smooth' });
                        }
                      }, 120);
                    }}
                    className="px-5 py-3 bg-red-600 hover:bg-red-500 text-white font-medium rounded-xl text-sm transition-all flex items-center gap-2 shadow-lg shadow-red-600/30 font-sans cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <Box className="w-4 h-4 text-white shrink-0" />
                    <span>{siteContent.heroLabCtaText}</span>
                  </button>
                )}

                {ownerCanEdit ? (
                  <div
                    role="button"
                    tabIndex={0}
                    onClick={() => {
                      setActiveTab('work');
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        setActiveTab('work');
                        window.scrollTo({ top: 0, behavior: 'smooth' });
                      }
                    }}
                    className="px-5 py-3 bg-zinc-900/90 hover:bg-zinc-800 text-white border border-zinc-700/80 rounded-xl text-sm transition-all flex items-center gap-2 font-sans cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <EditableText
                      value={siteContent.heroCaseStudiesCtaText}
                      onChange={(v) => handleUpdateSiteLine('heroCaseStudiesCtaText', v)}
                      isOwner={ownerCanEdit}
                      label="Case Studies CTA Label"
                      as="span"
                    />
                    <ArrowRight className="w-4 h-4 text-red-400 shrink-0" />
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setActiveTab('work');
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }}
                    className="px-5 py-3 bg-zinc-900/90 hover:bg-zinc-800 text-white border border-zinc-700/80 rounded-xl text-sm transition-all flex items-center gap-2 font-sans cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <span>{siteContent.heroCaseStudiesCtaText}</span>
                    <ArrowRight className="w-4 h-4 text-red-400 shrink-0" />
                  </button>
                )}

                {ownerCanEdit ? (
                  <div
                    role="button"
                    tabIndex={0}
                    onClick={() => {
                      setActiveTab('resume');
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        setActiveTab('resume');
                        window.scrollTo({ top: 0, behavior: 'smooth' });
                      }
                    }}
                    className="px-4 py-3 bg-zinc-900 hover:bg-zinc-800 text-zinc-200 hover:text-white border border-zinc-700/80 rounded-xl text-sm transition-all flex items-center gap-2 font-mono cursor-pointer whitespace-nowrap shrink-0"
                    title="Open Resume Tab"
                  >
                    <Download className="w-4 h-4 text-red-500 shrink-0" />
                    <EditableText
                      value={siteContent.homeDownloadResumeCtaText || 'Download Resume'}
                      onChange={(v) => handleUpdateSiteLine('homeDownloadResumeCtaText', v)}
                      isOwner={ownerCanEdit}
                      label="Download Resume CTA"
                      as="span"
                    />
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setActiveTab('resume');
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }}
                    className="px-4 py-3 bg-zinc-900 hover:bg-zinc-800 text-zinc-200 hover:text-white border border-zinc-700/80 rounded-xl text-sm transition-all flex items-center gap-2 font-mono cursor-pointer whitespace-nowrap shrink-0"
                    title="Open Resume Tab"
                  >
                    <Download className="w-4 h-4 text-red-500 shrink-0" />
                    <span>{siteContent.homeDownloadResumeCtaText || 'Download Resume'}</span>
                  </button>
                )}

                {ownerCanEdit && (
                  <button
                    type="button"
                    onClick={handleAddNewProject}
                    className="px-3.5 py-3 bg-red-950/40 hover:bg-red-900/60 text-red-300 border border-red-800/60 rounded-xl text-sm transition-all flex items-center gap-1.5 font-sans cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <span>+ Add Project</span>
                  </button>
                )}
              </div>
            </div>
          );

          const renderHomePortrait = () => (
            <div className="relative group max-w-sm mx-auto lg:max-w-none">
              {/* Subtle rim-lighting glow */}
              <div className="absolute -inset-3 bg-[radial-gradient(closest-side,rgba(220,38,38,0.2),transparent)] rounded-3xl opacity-75 group-hover:opacity-100 transition duration-500 pointer-events-none" />

              <div className="relative bg-zinc-900/95 border border-zinc-800 rounded-3xl overflow-hidden shadow-2xl">
                {/* Portrait Image */}
                <div className="relative aspect-[4/5] sm:aspect-square lg:aspect-[4/5] w-full overflow-hidden bg-zinc-950">
                  <img
                    src={siteContent.avatarUrl || DEFAULT_AVATAR_URL}
                    alt="Avinash - Game Designer & Lighting Artist"
                    decoding="async"
                    className="w-full h-full object-cover object-top filter contrast-105 group-hover:scale-102 transition-transform duration-700"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-zinc-950/70 via-transparent to-transparent" />

                  {ownerCanEdit && (
                    <div className="absolute top-3.5 right-3.5 flex items-center gap-1.5">
                      <button
                        onClick={() => setIsProfileEditorOpen(true)}
                        className="text-red-300 hover:text-white text-[11px] font-mono font-semibold flex items-center gap-1 bg-zinc-950/92 px-2.5 py-1 rounded-lg border border-red-800/60 transition-colors cursor-pointer"
                        title="Upload or update artist portrait"
                      >
                        <Upload className="w-3 h-3" />
                        <span>Edit Photo</span>
                      </button>
                      <button
                        onClick={() => handleUpdateSiteLine('homeShowPortrait', false)}
                        className="p-1.5 bg-zinc-950/92 hover:bg-red-900/80 text-red-400 border border-red-900/60 rounded-lg transition-colors cursor-pointer"
                        title="Remove Portrait Card"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}
                </div>

                {/* Card Footer: Direct Inquiry Only */}
                <div className="p-4 bg-zinc-950/90 border-t border-zinc-800/80 flex items-center justify-end text-xs font-mono">
                  {ownerCanEdit ? (
                    <div
                      role="button"
                      tabIndex={0}
                      onClick={() => {
                        setActiveTab('contact');
                        window.scrollTo({ top: 0, behavior: 'smooth' });
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          setActiveTab('contact');
                          window.scrollTo({ top: 0, behavior: 'smooth' });
                        }
                      }}
                      className="text-red-400 hover:text-red-300 transition-colors flex items-center gap-1.5 font-medium cursor-pointer whitespace-nowrap"
                    >
                      <EditableText
                        value={siteContent.homeDirectInquiryCtaText || 'Direct Inquiry'}
                        onChange={(v) => handleUpdateSiteLine('homeDirectInquiryCtaText', v)}
                        isOwner={ownerCanEdit}
                        label="Direct Inquiry CTA"
                        as="span"
                      />
                      <ArrowRight className="w-3.5 h-3.5 shrink-0" />
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        setActiveTab('contact');
                        window.scrollTo({ top: 0, behavior: 'smooth' });
                      }}
                      className="text-red-400 hover:text-red-300 transition-colors flex items-center gap-1.5 font-medium cursor-pointer whitespace-nowrap"
                    >
                      <span>{siteContent.homeDirectInquiryCtaText || 'Direct Inquiry'}</span>
                      <ArrowRight className="w-3.5 h-3.5 shrink-0" />
                    </button>
                  )}
                </div>
              </div>
            </div>
          );

          return (
            <div key="tab-home" className="page-transition-enter">
              {/* 2. Hero Section (Home) */}
              <section id="home" className="relative pt-20 pb-16 md:pt-28 md:pb-24 border-b border-zinc-800/80 overflow-hidden bg-transparent">
                {/* Atmospheric Background Video (Desktop only for 60fps mobile/tablet battery & scroll) */}
                <div className="absolute inset-0 overflow-hidden pointer-events-none z-0">
                  {siteContent.heroBackgroundVideoUrl ? (
                    <video
                      autoPlay
                      loop
                      muted
                      playsInline
                      preload="metadata"
                      src={siteContent.heroBackgroundVideoUrl}
                      className="hidden lg:block w-full h-full object-cover opacity-15 filter contrast-125 saturate-50"
                    />
                  ) : (
                    <video
                      autoPlay
                      loop
                      muted
                      playsInline
                      preload="metadata"
                      src="https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4"
                      className="hidden lg:block w-full h-full object-cover opacity-12 filter contrast-125 grayscale"
                      onError={(e) => {
                        (e.target as HTMLElement).style.display = 'none';
                      }}
                    />
                  )}
                  {/* Very light translucent scrims so the parallax / gyro background shines strongly */}
                  <div className="absolute inset-0 bg-gradient-to-b from-[#050505]/18 via-transparent to-[#050505]/30" />
                  <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-zinc-800/10 via-transparent to-black/22" />
                </div>

                {/* Subtle atmospheric ambient glow (pure radial gradient for 0 blur overdraw) */}
                <div className="absolute top-1/4 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[640px] h-[340px] bg-[radial-gradient(closest-side,rgba(220,38,38,0.12),transparent)] rounded-full pointer-events-none z-0" />
                <div className="absolute top-1/3 left-1/4 w-[440px] h-[280px] bg-[radial-gradient(closest-side,rgba(63,63,70,0.12),transparent)] rounded-full pointer-events-none z-0" />

                <div className="w-full max-w-[1680px] mx-auto px-4 sm:px-6 lg:px-10 xl:px-14 relative z-10 space-y-10">
                  {homeLayoutGroups.map((group) => {
                    if (group.kind === 'home-split') {
                      return (
                        <div
                          key={`home-split-${group.ids.join('-')}`}
                          className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center"
                        >
                          {group.ids.map((id) =>
                            renderHomeWrapper(
                              id,
                              id === 'home:hero-text' ? renderHomeHeroText(true) : renderHomePortrait(),
                              id === 'home:hero-text' ? 'lg:col-span-7' : 'lg:col-span-5'
                            )
                          )}
                        </div>
                      );
                    }

                    if (group.kind !== 'single') return null;

                    if (group.id === 'home:hero-text') {
                      return renderHomeWrapper('home:hero-text', renderHomeHeroText(false), 'w-full');
                    }

                    if (group.id === 'home:hero-portrait') {
                      return renderHomeWrapper(
                        'home:hero-portrait',
                        renderHomePortrait(),
                        'max-w-md mx-auto w-full'
                      );
                    }

                    const cid = parseCustomSectionBlockId(group.id);
                    const customSec = cid ? homeCustomMap.get(cid) : undefined;
                    if (customSec) {
                      return renderHomeWrapper(
                        group.id,
                        <CustomSectionCard
                          section={customSec}
                          isOwner={ownerCanEdit}
                          onUpdateSection={handleUpdateCustomSection}
                          onDeleteSection={handleDeleteCustomSection}
                          onEditSectionClick={handleOpenEditSection}
                        />
                      );
                    }

                    return null;
                  })}

                  {ownerCanEdit && (
                    <CustomSectionAddPrompt tab="home" onAddSectionClick={handleOpenAddSection} />
                  )}
                </div>
              </section>
            </div>
          );
        })()}

        {activeTab === 'work' && (() => {
          const renderReelPlayerCol = () => (
            <div key="reel-player-col" className="space-y-3 h-full flex flex-col justify-between">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono text-zinc-400">
                <span className="font-semibold text-zinc-200 min-w-0">
                  <EditableText
                    value={siteContent.reelPlayerTitle}
                    onChange={(v) => handleUpdateSiteLine('reelPlayerTitle', v)}
                    isOwner={ownerCanEdit}
                    label="Reel Title"
                  />
                </span>
                <span className="whitespace-nowrap shrink-0">
                  <EditableText
                    value={siteContent.reelPlayerEngine}
                    onChange={(v) => handleUpdateSiteLine('reelPlayerEngine', v)}
                    isOwner={ownerCanEdit}
                    label="Reel Engine Tag"
                  />
                </span>
              </div>

              {/* Owner Reel Controls (Only visible when logged in) */}
              {ownerCanEdit && (
                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono px-3 py-1.5 bg-zinc-900/90 border border-zinc-800 rounded-xl">
                  <span className="text-zinc-400 flex items-center gap-1.5">
                    <Film className="w-3.5 h-3.5 text-red-400" />
                    <span>{siteContent.customReelVideoUrl ? 'Custom Video Loaded' : 'Procedural Canvas Loop'}</span>
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => {
                        setSiteContentEditorTab('reels');
                        setIsSiteContentEditorOpen(true);
                      }}
                      className="px-2 py-0.5 bg-red-950/60 hover:bg-red-900/60 text-red-300 border border-red-800/60 rounded text-[10px] flex items-center gap-1 cursor-pointer"
                    >
                      <Upload className="w-3 h-3" />
                      <span>{siteContent.customReelVideoUrl ? 'Change Video' : 'Upload Video'}</span>
                    </button>
                    {siteContent.customReelVideoUrl && (
                      <button
                        onClick={() => handleUpdateSiteLine('customReelVideoUrl', '')}
                        className="text-zinc-500 hover:text-red-400 text-[10px] cursor-pointer"
                        title="Reset to procedural"
                      >
                        Reset
                      </button>
                    )}
                    <button
                      onClick={() => handleUpdateSiteLine('workShowReelPlayer', false)}
                      className="px-2 py-0.5 bg-red-950/40 hover:bg-red-900/60 text-red-400 border border-red-900/50 rounded text-[10px] flex items-center gap-1 cursor-pointer"
                      title="Remove Video Reel Player"
                    >
                      <Trash2 className="w-3 h-3" />
                      <span>Remove</span>
                    </button>
                  </div>
                </div>
              )}

              <CinematicVideoPlayer
                style="cyberpunk"
                title={siteContent.reelPlayerTitle}
                duration="0:42"
                autoPlay={false}
                videoUrl={siteContent.customReelVideoUrl}
              />
              <p className="text-xs text-zinc-500 leading-relaxed">
                <EditableText
                  value={siteContent.reelPlayerCaption}
                  onChange={(v) => handleUpdateSiteLine('reelPlayerCaption', v)}
                  isOwner={ownerCanEdit}
                  label="Reel Caption"
                  multiline={true}
                />
              </p>
            </div>
          );

          const renderAbSliderCol = () => (
            <div key="ab-slider-col" className="space-y-3 h-full flex flex-col justify-between">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono text-zinc-400">
                <span className="font-semibold text-zinc-200 min-w-0">
                  <EditableText
                    value={siteContent.abSliderTitle}
                    onChange={(v) => handleUpdateSiteLine('abSliderTitle', v)}
                    isOwner={ownerCanEdit}
                    label="Slider Title"
                  />
                </span>
                <span className="whitespace-nowrap shrink-0">
                  <EditableText
                    value={siteContent.abSliderHint}
                    onChange={(v) => handleUpdateSiteLine('abSliderHint', v)}
                    isOwner={ownerCanEdit}
                    label="Slider Hint"
                  />
                </span>
              </div>

              {/* Owner Slider Controls (Only visible when logged in) */}
              {ownerCanEdit && (
                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono px-3 py-1.5 bg-zinc-900/90 border border-zinc-800 rounded-xl">
                  <span className="text-zinc-400 flex items-center gap-1.5">
                    <ImageIcon className="w-3.5 h-3.5 text-red-400" />
                    <span>{siteContent.customAbSliderLeftUrl || siteContent.customAbSliderRightUrl ? 'Custom Passes Loaded' : 'Procedural Canvas Passes'}</span>
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => {
                        setSiteContentEditorTab('reels');
                        setIsSiteContentEditorOpen(true);
                      }}
                      className="px-2 py-0.5 bg-red-950/60 hover:bg-red-900/60 text-red-300 border border-red-800/60 rounded text-[10px] flex items-center gap-1 cursor-pointer"
                    >
                      <Upload className="w-3 h-3" />
                      <span>Upload Passes</span>
                    </button>
                    {(siteContent.customAbSliderLeftUrl || siteContent.customAbSliderRightUrl) && (
                      <button
                        onClick={() => {
                          handleUpdateSiteLine('customAbSliderLeftUrl', '');
                          handleUpdateSiteLine('customAbSliderRightUrl', '');
                        }}
                        className="text-zinc-500 hover:text-red-400 text-[10px] cursor-pointer"
                        title="Reset to procedural passes"
                      >
                        Reset
                      </button>
                    )}
                    <button
                      onClick={() => handleUpdateSiteLine('workShowAbSlider', false)}
                      className="px-2 py-0.5 bg-red-950/40 hover:bg-red-900/60 text-red-400 border border-red-900/50 rounded text-[10px] flex items-center gap-1 cursor-pointer"
                      title="Remove A/B Inspection Slider"
                    >
                      <Trash2 className="w-3 h-3" />
                      <span>Remove</span>
                    </button>
                  </div>
                </div>
              )}

              <LightingComparisonSlider
                style="crypt"
                leftPass="clay"
                rightPass="final"
                leftLabel="Lighting Only (Clay)"
                rightLabel="Final Composition"
                leftImageUrl={siteContent.customAbSliderLeftUrl}
                rightImageUrl={siteContent.customAbSliderRightUrl}
              />
              <p className="text-xs text-zinc-500 leading-relaxed">
                <EditableText
                  value={siteContent.abSliderCaption}
                  onChange={(v) => handleUpdateSiteLine('abSliderCaption', v)}
                  isOwner={ownerCanEdit}
                  label="Slider Caption"
                  multiline={true}
                />
              </p>
            </div>
          );

          const renderWorkBlock = (blockId: string): React.ReactNode => {
            if (blockId === 'work:studio') {
              return (
                <section id="studio" className="py-12 sm:py-16 lg:py-20 bg-zinc-950/25 border-b border-zinc-800/80">
                  <div className="w-full max-w-[1680px] mx-auto px-4 sm:px-6 lg:px-10 xl:px-14">
                    <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8">
                      <div>
                        <div className="text-xs font-mono text-red-500 uppercase tracking-wider mb-2">
                          <EditableText
                            value={siteContent.studioKicker}
                            onChange={(v) => handleUpdateSiteLine('studioKicker', v)}
                            isOwner={ownerCanEdit}
                            label="Studio Kicker"
                          />
                        </div>
                        <h2 className="text-3xl sm:text-4xl font-display font-bold text-zinc-100">
                          <EditableText
                            value={siteContent.studioHeadline}
                            onChange={(v) => handleUpdateSiteLine('studioHeadline', v)}
                            isOwner={ownerCanEdit}
                            label="Studio Heading"
                            as="span"
                          />
                        </h2>
                        <p className="text-sm text-zinc-400 max-w-xl mt-2 leading-relaxed text-justify">
                          <EditableText
                            value={siteContent.studioDescription}
                            onChange={(v) => handleUpdateSiteLine('studioDescription', v)}
                            isOwner={ownerCanEdit}
                            label="Studio Description"
                            multiline={true}
                            as="span"
                          />
                        </p>
                      </div>

                      <div className="flex items-center gap-2.5 flex-wrap">
                        <div className="text-xs font-mono text-zinc-400 flex items-center gap-3 bg-zinc-900/60 border border-zinc-800 px-4 py-2 rounded-xl shrink-0">
                          <EditableText
                            value={siteContent.studioModesBadge}
                            onChange={(v) => handleUpdateSiteLine('studioModesBadge', v)}
                            isOwner={ownerCanEdit}
                            label="Studio Modes Badge"
                          />
                        </div>
                        {ownerCanEdit && (
                          <button
                            onClick={() => handleUpdateSiteLine('workShowStudio', false)}
                            className="px-2.5 py-2 bg-red-950/30 hover:bg-red-900/50 text-red-400 border border-red-900/50 rounded-xl text-xs font-mono flex items-center gap-1 cursor-pointer"
                            title="Remove 3D Studio section (restore in Manage Sections)"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>Remove Section</span>
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Three.js Studio Component */}
                    <LightingStudio />
                  </div>
                </section>
              );
            }

            if (blockId === 'work:works') {
              return (
                <section id="work" className="py-14 sm:py-20 border-b border-zinc-800/80 scroll-mt-6">
                  <div id="featured" className="scroll-mt-16" />
                  <div className="w-full max-w-[1680px] mx-auto px-4 sm:px-6 lg:px-10 xl:px-14">
                    {/* Section Header & Filter Controls */}
                    <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-10">
                      <div>
                        <div className="text-xs font-mono text-red-500 uppercase tracking-wider mb-2">
                          <EditableText
                            value={siteContent.worksKicker}
                            onChange={(v) => handleUpdateSiteLine('worksKicker', v)}
                            isOwner={ownerCanEdit}
                            label="Works Kicker"
                          />
                        </div>
                        <h2 className="text-3xl sm:text-4xl font-display font-bold text-zinc-100">
                          <EditableText
                            value={siteContent.worksHeadline}
                            onChange={(v) => handleUpdateSiteLine('worksHeadline', v)}
                            isOwner={ownerCanEdit}
                            label="Works Heading"
                            as="span"
                          />
                        </h2>
                      </div>

                      {/* Search input and Add Project button */}
                      <div className="flex flex-wrap items-center gap-3">
                        <div className="relative w-full md:w-64">
                          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-500" />
                          <input
                            type="text"
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            placeholder="Filter by tag, engine..."
                            className="w-full pl-9 pr-3 py-2 bg-zinc-900/80 border border-zinc-800 rounded-xl text-xs text-zinc-200 placeholder-zinc-500 focus:outline-none focus:border-red-500 transition-colors font-mono"
                          />
                        </div>

                        {ownerCanEdit && (
                          <>
                            <button
                              onClick={handleAddNewProject}
                              className="px-3 py-2 bg-red-600 hover:bg-red-500 text-white font-medium rounded-xl text-xs transition-colors flex items-center gap-1.5 whitespace-nowrap shadow-sm shadow-red-600/30 cursor-pointer"
                            >
                              <span>+ New Project</span>
                            </button>
                            <button
                              onClick={() => handleUpdateSiteLine('workShowWorksGrid', false)}
                              className="px-2.5 py-2 bg-red-950/30 hover:bg-red-900/50 text-red-400 border border-red-900/50 rounded-xl text-xs font-mono flex items-center gap-1 cursor-pointer"
                              title="Remove Featured Works section (restore in Manage Sections)"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              <span>Remove Section</span>
                            </button>
                          </>
                        )}
                      </div>
                    </div>

                    {/* Interactive Filter Tabs (§1.A Interactive Controls) */}
                    <div className="flex flex-wrap items-center gap-2 mb-10 p-1.5 bg-zinc-900/60 border border-zinc-800 rounded-2xl w-fit">
                      {[
                        { id: 'all', label: 'All Works' },
                        { id: 'game-design', label: 'Game Designs' },
                        { id: 'lighting', label: 'Lighting' },
                        { id: 'unreal', label: 'Unreal Engine 5' },
                      ].map((tab) => (
                        <button
                          key={tab.id}
                          onClick={() => setSelectedCategory(tab.id)}
                          className={`px-4 py-2 text-xs font-medium rounded-xl transition-all whitespace-nowrap cursor-pointer ${
                            effectiveCategory === tab.id
                              ? 'bg-zinc-800 text-white shadow-sm border border-red-500/50 font-semibold'
                              : 'text-zinc-400 hover:text-zinc-200'
                          }`}
                        >
                          {tab.label}
                        </button>
                      ))}
                    </div>

                    {/* Projects Grid */}
                    {filteredProjects.length === 0 ? (
                      <div className="py-20 text-center text-zinc-500 font-mono text-sm border border-dashed border-zinc-800 rounded-2xl">
                        No matching projects found for "{searchQuery}".
                      </div>
                    ) : (
                      <div
                        className={
                          filteredProjects.length === 1
                            ? 'grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 auto-rows-fr'
                            : getBalancedContainerClass(filteredProjects.length, 'cards')
                        }
                      >
                        {filteredProjects.map((project, idx) => (
                          <div
                            key={project.id}
                            className={`${getBalancedItemSpanClass(idx, filteredProjects.length, 'cards')} h-full`}
                          >
                            <ProjectCard
                              project={project}
                              onSelect={(p) => setActiveProject(p)}
                              onOpenInStudio={handleOpenInStudio}
                              isOwner={ownerCanEdit}
                              onEdit={handleEditProject}
                              onDelete={handleDeleteProject}
                            />
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </section>
              );
            }

            if (blockId === 'work:reels') {
              return (
                <section id="reels" className="py-14 sm:py-20 bg-zinc-950/25 border-b border-zinc-800/80">
                  <div className="w-full max-w-[1680px] mx-auto px-4 sm:px-6 lg:px-10 xl:px-14">
                    <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-12">
                      <div className="flex-1">
                        <div className="text-xs font-mono text-red-500 uppercase tracking-wider mb-2">
                          <EditableText
                            value={siteContent.reelsKicker}
                            onChange={(v) => handleUpdateSiteLine('reelsKicker', v)}
                            isOwner={ownerCanEdit}
                            label="Reels Kicker"
                          />
                        </div>
                        <h2 className="text-3xl sm:text-4xl font-display font-bold text-zinc-100">
                          <EditableText
                            value={siteContent.reelsHeadline}
                            onChange={(v) => handleUpdateSiteLine('reelsHeadline', v)}
                            isOwner={ownerCanEdit}
                            label="Reels Heading"
                            as="span"
                          />
                        </h2>
                        <p className="text-sm text-zinc-400 mt-2 leading-relaxed text-justify">
                          <EditableText
                            value={siteContent.reelsDescription}
                            onChange={(v) => handleUpdateSiteLine('reelsDescription', v)}
                            isOwner={ownerCanEdit}
                            label="Reels Description"
                            multiline={true}
                            as="span"
                          />
                        </p>
                      </div>

                      {ownerCanEdit && (
                        <div className="flex flex-wrap items-center gap-2 self-start md:self-auto">
                          {showReelPlayer && showAbSlider && (
                            <button
                              type="button"
                              onClick={() =>
                                handleUpdateSiteLine(
                                  'workReelsOrder',
                                  reelsOrder[0] === 'player' ? ['slider', 'player'] : ['player', 'slider']
                                )
                              }
                              className="px-2.5 py-1.5 bg-zinc-900 hover:bg-zinc-800 text-zinc-200 border border-zinc-700 rounded-xl text-xs font-mono flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                              title="Swap Video Player and A/B Slider columns"
                            >
                              <ArrowLeftRight className="w-3.5 h-3.5 text-red-400" />
                              <span>Swap Player ⇄ A/B</span>
                            </button>
                          )}
                          <button
                            onClick={() => handleUpdateSiteLine('workShowReels', false)}
                            className="px-2.5 py-1.5 bg-red-950/30 hover:bg-red-900/50 text-red-400 border border-red-900/50 rounded-xl text-xs font-mono flex items-center gap-1 cursor-pointer whitespace-nowrap"
                            title="Remove Reels & A/B section (restore in Manage Sections)"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>Remove Section</span>
                          </button>
                        </div>
                      )}
                    </div>

                    {/* Adaptive Showcase Grid: 2 Columns or Full Width when 1 remains */}
                    {visibleReelsCount > 0 && (
                      <div className={`${getBalancedContainerClass(visibleReelsCount, 'split')} gap-8 items-stretch`}>
                        {reelsOrder.map((slot) => {
                          if (slot === 'player' && showReelPlayer) {
                            return renderReelPlayerCol();
                          }
                          if (slot === 'slider' && showAbSlider) {
                            return renderAbSliderCol();
                          }
                          return null;
                        })}
                      </div>
                    )}
                  </div>
                </section>
              );
            }

            const cid = parseCustomSectionBlockId(blockId);
            const customSec = cid ? workCustomMap.get(cid) : undefined;
            if (customSec) {
              return (
                <div className="w-full max-w-[1680px] mx-auto px-4 sm:px-6 lg:px-10 xl:px-14 py-10">
                  <CustomSectionCard
                    section={customSec}
                    isOwner={ownerCanEdit}
                    onUpdateSection={handleUpdateCustomSection}
                    onDeleteSection={handleDeleteCustomSection}
                    onEditSectionClick={handleOpenEditSection}
                  />
                </div>
              );
            }

            return null;
          };

          return (
            <div key="tab-work" className="page-transition-enter">
              {workVisibleOrder.map((blockId, idx) => {
                const content = renderWorkBlock(blockId);
                if (!content) return null;
                const isCustom = Boolean(parseCustomSectionBlockId(blockId));
                return (
                  <SectionReorderWrapper
                    key={blockId}
                    sectionId={blockId}
                    label={getSectionLabel('work', blockId, customSections)}
                    isOwner={ownerCanEdit}
                    positionIndex={idx}
                    totalCount={workVisibleOrder.length}
                    draggingId={workDrag.draggingId}
                    dropTarget={workDrag.dropTarget}
                    onMoveUp={() =>
                      commitTabOrder('work', nudgeSectionInOrder(workFullOrder, blockId, 'up', workVisibleOrder))
                    }
                    onMoveDown={() =>
                      commitTabOrder('work', nudgeSectionInOrder(workFullOrder, blockId, 'down', workVisibleOrder))
                    }
                    onMoveToPosition={(targetIdx) =>
                      commitTabOrder('work', moveSectionToPosition(workFullOrder, blockId, targetIdx, workVisibleOrder))
                    }
                    onDragStart={workDrag.handleDragStart}
                    onDragOver={workDrag.handleDragOver}
                    onDrop={workDrag.handleDrop}
                    onDragEnd={workDrag.handleDragEnd}
                    barAlignment="container"
                    className={isCustom ? 'border-b border-zinc-800/80' : ''}
                  >
                    {content}
                  </SectionReorderWrapper>
                );
              })}

              {ownerCanEdit && (
                <div className="w-full max-w-[1680px] mx-auto px-4 sm:px-6 lg:px-10 xl:px-14 py-10">
                  <CustomSectionAddPrompt tab="work" onAddSectionClick={handleOpenAddSection} />
                </div>
              )}
            </div>
          );
        })()}

        {activeTab === 'about' && (
          <div key="tab-about" className="page-transition-enter">
            {/* 7. About, Toolset & Interactive Career Timeline (unified ordered + custom sections) */}
            <AboutSection
              onOpenContact={() => {
                setActiveTab('contact');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              profile={profile}
              onUpdateProfile={handleSaveProfile}
              siteContent={siteContent}
              isOwner={ownerCanEdit}
              onUpdateSiteContent={handleUpdateSiteLine}
              milestones={resumeMilestones}
              onUpdateMilestone={handleUpdateResumeMilestone}
              onCreateMilestone={handleCreateResumeMilestone}
              onDeleteMilestone={handleDeleteResumeMilestone}
              onReorderMilestones={handleReorderResumeMilestones}
              customSections={customSections}
              onUpdateCustomSection={handleUpdateCustomSection}
              onDeleteCustomSection={handleDeleteCustomSection}
              onAddSectionClick={handleOpenAddSection}
              onEditSectionClick={handleOpenEditSection}
            />
          </div>
        )}

    {activeTab === 'resume' && (
      <div key="tab-resume" className="page-transition-enter">
        {/* Dedicated Resume Page (CV, PDF Download & Proficiencies) */}
        <ResumeSection
          profile={profile}
          resumePdf={resumePdf}
          onDownloadResume={handleDownloadResume}
          onOpenResumeUploader={() => setIsResumeUploaderOpen(true)}
          isOwner={ownerCanEdit}
          siteContent={siteContent}
          onUpdateSiteContent={handleUpdateSiteLine}
          customSections={customSections}
          onUpdateCustomSection={handleUpdateCustomSection}
          onDeleteCustomSection={handleDeleteCustomSection}
          onAddSectionClick={handleOpenAddSection}
          onEditSectionClick={handleOpenEditSection}
        />
      </div>
    )}

    {activeTab === 'contact' && (
      <div key="tab-contact" className="page-transition-enter">
        {/* Dedicated Contact Page based on Reference Image */}
        <ContactSection
          siteContent={siteContent}
          isOwner={ownerCanEdit}
          onUpdateSiteContent={handleUpdateSiteLine}
          customSections={customSections}
          onUpdateCustomSection={handleUpdateCustomSection}
          onDeleteCustomSection={handleDeleteCustomSection}
          onAddSectionClick={handleOpenAddSection}
          onEditSectionClick={handleOpenEditSection}
        />
      </div>
    )}
</main>

      {/* 8. Quiet Footer */}
      <footer className="relative z-10 print:hidden py-10 border-t border-zinc-800/80 bg-[#000000]/95 text-zinc-500 text-xs font-mono">
        <div className="w-full max-w-[1680px] mx-auto px-4 sm:px-6 lg:px-10 xl:px-14 grid grid-cols-1 md:grid-cols-3 items-center gap-6">
          <div className="flex flex-wrap items-center justify-center md:justify-start gap-x-3 gap-y-1">
            {(ownerCanEdit || siteContent.footerName) && (
              <span className="text-zinc-300 font-semibold font-display whitespace-nowrap">
                <EditableText
                  value={siteContent.footerName}
                  onChange={(v) => handleUpdateSiteLine('footerName', v)}
                  isOwner={ownerCanEdit}
                  label="Footer Name"
                />
              </span>
            )}
            {(ownerCanEdit || (siteContent.footerName && siteContent.footerRole)) && (
              <span aria-hidden="true" className="shrink-0">—</span>
            )}
            {(ownerCanEdit || siteContent.footerRole) && (
              <span className="min-w-0 text-center md:text-left">
                <EditableText
                  value={siteContent.footerRole}
                  onChange={(v) => handleUpdateSiteLine('footerRole', v)}
                  isOwner={ownerCanEdit}
                  label="Footer Role"
                />
              </span>
            )}
          </div>

          {/* Center Social Links visible across all tabs */}
          <div className="flex items-center justify-center">
            <SocialShowcase
              siteContent={siteContent}
              isOwner={ownerCanEdit}
              onUpdateSiteContent={handleUpdateSiteLine}
              compact
            />
          </div>

          <div className="flex flex-wrap items-center justify-center md:justify-end gap-3">
            {/* Owner badge (Only visible when logged in) */}
            {isOwner && (
              <button
                onClick={() => setIsSiteContentEditorOpen(true)}
                className="hover:text-red-400 transition-colors flex items-center gap-1.5 text-red-400 font-mono text-[11px] px-2 py-0.5 rounded bg-red-950/40 border border-red-900/60 cursor-pointer whitespace-nowrap"
                title="Owner Mode Active: Click to edit all text lines"
              >
                <Lock className="w-3 h-3 text-red-500" />
                <span>Owner Mode Active</span>
              </button>
            )}

            {/* Copyright with discrete double-click / triple-tap owner portal trigger (completely hidden from visitors) */}
            <div
              onDoubleClick={() => {
                if (!isOwner) setIsOwnerLoginOpen(true);
              }}
              onClick={(e) => {
                if (e.detail === 3 && !isOwner) {
                  setIsOwnerLoginOpen(true);
                }
              }}
              title={
                isOwner
                  ? undefined
                  : [profile.name || siteContent.footerName, profile.title || siteContent.footerRole]
                      .filter(Boolean)
                      .join(' · ') || undefined
              }
              className="cursor-default select-none text-center md:text-right"
            >
              © {new Date().getFullYear()} <EditableText
                value={siteContent.footerCopyright}
                onChange={(v) => handleUpdateSiteLine('footerCopyright', v)}
                isOwner={ownerCanEdit}
                label="Footer Copyright"
                as="span"
              />
            </div>
          </div>
        </div>
      </footer>

      {/* Case Study Detail Modal */}
      <ProjectDetailModal
        project={activeProject}
        onClose={() => setActiveProject(null)}
        onOpenInStudio={handleOpenInStudio}
        isOwner={ownerCanEdit}
        onEdit={handleEditProject}
      />

      {/* Contact Inquiry Modal */}
      <ContactModal
        isOpen={isContactOpen}
        onClose={() => setIsContactOpen(false)}
        options={siteContent.contactProjectOptions}
        recipientEmail={siteContent.contactEmail}
      />

      {/* Resume PDF Uploader Modal */}
      <ResumeUploaderModal
        isOpen={isResumeUploaderOpen}
        onClose={() => setIsResumeUploaderOpen(false)}
        onUploadSuccess={(pdf) => {
          setResumePdf(pdf);
          showBanner(pdf ? `Resume PDF "${pdf.filename}" saved!` : 'Custom resume removed.');
        }}
        currentPdf={resumePdf}
      />

      {/* Site Content Master Editor Modal */}
      <SiteContentEditorModal
        isOpen={isSiteContentEditorOpen}
        content={siteContent}
        initialTab={siteContentEditorTab}
        onClose={() => setIsSiteContentEditorOpen(false)}
        onSave={(updated) => {
          const synced = syncSharedSiteAndProfileFields(
            updated,
            siteContentRef.current,
            profileRef.current
          );
          siteContentRef.current = synced.siteContent;
          profileRef.current = synced.profile;
          setSiteContent(synced.siteContent);
          setProfile(synced.profile);
          showBanner('All website text lines updated & synced across the site!');
        }}
      />

      {/* Owner Login Modal */}
      <OwnerLoginModal
        isOpen={isOwnerLoginOpen}
        onClose={() => setIsOwnerLoginOpen(false)}
        onSuccess={handleLoginSuccess}
        onQuickUnlock={handleQuickUnlock}
        onTrustedExpired={() => {
          setTrustedDeviceInfo({ isTrusted: false, trustedAt: null, expiresAt: null, remainingMs: 0 });
          setIsOwnerDevice(false);
        }}
      />

      {/* Project Creator/Editor Modal */}
      <ProjectEditorModal
        isOpen={isProjectEditorOpen}
        projectToEdit={editingProject}
        onClose={() => {
          setIsProjectEditorOpen(false);
          setEditingProject(null);
        }}
        onSave={handleSaveProject}
      />

      {/* Profile & Experience Editor Modal */}
      <ProfileEditorModal
        isOpen={isProfileEditorOpen}
        profile={profile}
        onClose={() => setIsProfileEditorOpen(false)}
        onSave={handleSaveProfile}
      />

      {/* Tab Section Manager Modal */}
      <SectionManagerModal
        isOpen={isSectionManagerOpen}
        onClose={() => {
          setIsSectionManagerOpen(false);
          setEditingCustomSection(null);
        }}
        sections={customSections}
        onSaveSections={handleSaveCustomSections}
        siteContent={siteContent}
        onUpdateSiteContent={handleUpdateSiteLine}
        initialTab={sectionManagerTargetTab}
        initialSectionToEdit={editingCustomSection}
      />

      {/* Save Changes Before Closing Owner Mode Modal */}
      <UnsavedChangesModal
        isOpen={pendingOwnerCloseAction !== null}
        mode={pendingCloseModalMode}
        closeAction={pendingOwnerCloseAction}
        changedSections={changedOwnerSections}
        onSaveAndClose={handleSaveAndCloseOwnerMode}
        onDiscardAndClose={handleDiscardAndCloseOwnerMode}
        onConfirmForgetOnly={() => executeCloseOwnerMode('forgetDevice')}
        onCancel={() => setPendingOwnerCloseAction(null)}
      />

      {/* Owner-Only 2FA QR & Passcode Security Vault */}
      {isOwner && (
        <OwnerSecurityModal
          isOpen={isSecurityModalOpen}
          onClose={() => setIsSecurityModalOpen(false)}
          onStatusMessage={showBanner}
        />
      )}

      {/* Owner-Only GitHub Contents API Sync & Vercel GITHUB_TOKEN Setup */}
      {isOwner && (
        <GitHubSyncModal
          isOpen={isGitHubSyncOpen}
          onClose={() => setIsGitHubSyncOpen(false)}
          syncStatus={githubSyncState}
          repoInfo={githubStatus}
          lastCommitSha={lastCommitSha}
          lastCommitUrl={lastCommitUrl}
          lastSyncedAt={lastGitHubSyncedAt}
          lastError={lastGitHubError}
          hasUnsavedChanges={hasUnsavedOwnerEdits}
          currentSnapshot={currentOwnerSnapshot}
          onCommitNow={async (commitMessage) => {
            const res = await commitSnapshotToGitHub(currentOwnerSnapshotRef.current, {
              commitMessage,
              updateBaseline: true,
            });
            if (res.ok) {
              showBanner(res.message || 'Committed data.json to GitHub!');
            }
            return res;
          }}
          onPullLatest={() =>
            pullLatestDataJson({ force: true, showNoChangesBanner: true })
          }
          onApplyImportedDocument={async (doc) => {
            applyPortfolioDocument(doc, 'Loaded data.json — committing to repository...');
            const importedSnapshot = snapshotFromPortfolioDocument(doc);
            await commitSnapshotToGitHub(importedSnapshot, {
              commitMessage: 'chore(portfolio): import data.json via Owner Mode',
              updateBaseline: true,
            });
          }}
        />
      )}

      {/* Owner-Only Parallax Background Settings Modal */}
      {isOwner && (
        <ParallaxEditorModal
          isOpen={isParallaxEditorOpen}
          onClose={() => setIsParallaxEditorOpen(false)}
          settings={siteContent.parallaxSettings}
          onChange={(nextSettings) => handleUpdateSiteLine('parallaxSettings', nextSettings)}
        />
      )}
    </div>
  );
}
