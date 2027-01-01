import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { createPortal } from 'react-dom';
import {
  MapPin,
  Building2,
  Plus,
  Trash2,
  Upload,
  Image as ImageIcon,
  ZoomIn,
  X,
  ChevronLeft,
  ChevronRight,
  ArrowUp,
  ArrowDown,
  ExternalLink,
  Link2,
  Star,
  Loader2,
  AlertCircle,
  AlignCenter,
} from 'lucide-react';
import {
  ResumeMilestone,
  MilestonePhoto,
  MilestonePhotoAlign,
  SiteContent,
  uploadMediaFileToServer,
} from '../../utils/portfolioStorage';
import { compressImageFile } from '../../utils/mediaUploader';
import { sanitizeExternalLinkUrl } from '../../utils/mediaHelpers';
import { EditableText } from '../common/EditableText';

interface CareerTimelineProps {
  milestones: ResumeMilestone[];
  isOwner?: boolean;
  siteContent?: SiteContent;
  onUpdateSiteContent?: (key: keyof SiteContent, value: any) => void;
  onUpdateMilestone: (id: string, updated: Partial<ResumeMilestone>) => void;
  onCreateMilestone: (milestone: ResumeMilestone) => void;
  onDeleteMilestone: (id: string) => void;
  onReorderMilestones?: (nextMilestones: ResumeMilestone[]) => void;
  onRemoveSection?: () => void;
}

const ALIGN_OPTIONS: Array<{ value: MilestonePhotoAlign; label: string }> = [
  { value: 'contain', label: 'Fit' },
  { value: 'top', label: 'Top' },
  { value: 'center', label: 'Center' },
  { value: 'bottom', label: 'Bottom' },
  { value: 'left', label: 'Left' },
  { value: 'right', label: 'Right' },
];

const getPhotoAlignClass = (align?: MilestonePhotoAlign): string => {
  switch (align) {
    case 'contain':
      return 'object-contain bg-black';
    case 'custom':
      return 'object-cover';
    case 'top':
      return 'object-cover object-top';
    case 'bottom':
      return 'object-cover object-bottom';
    case 'left':
      return 'object-cover object-left';
    case 'right':
      return 'object-cover object-right';
    case 'center':
    default:
      return 'object-cover object-center';
  }
};

const getPresetFocus = (align?: MilestonePhotoAlign): { x: number; y: number } => {
  switch (align) {
    case 'top':
      return { x: 50, y: 0 };
    case 'bottom':
      return { x: 50, y: 100 };
    case 'left':
      return { x: 0, y: 50 };
    case 'right':
      return { x: 100, y: 50 };
    case 'center':
    case 'contain':
    default:
      return { x: 50, y: 50 };
  }
};

const getPhotoFocus = (photo: MilestonePhoto): { x: number; y: number } => {
  if (photo.align === 'custom') {
    const x =
      typeof photo.focusX === 'number' ? Math.max(0, Math.min(100, Math.round(photo.focusX))) : 50;
    const y =
      typeof photo.focusY === 'number' ? Math.max(0, Math.min(100, Math.round(photo.focusY))) : 50;
    return { x, y };
  }
  return getPresetFocus(photo.align);
};

const getPhotoObjectPositionStyle = (
  photo: MilestonePhoto,
  override?: { x: number; y: number }
): React.CSSProperties | undefined => {
  if (override) {
    return { objectPosition: `${override.x}% ${override.y}%` };
  }
  if (photo.align === 'custom') {
    const { x, y } = getPhotoFocus(photo);
    return { objectPosition: `${x}% ${y}%` };
  }
  return undefined;
};

const getMilestonePhotos = (milestone: ResumeMilestone): MilestonePhoto[] => {
  if (Array.isArray(milestone.photos) && milestone.photos.length > 0) {
    return milestone.photos.filter((p) => Boolean(p && p.url));
  }
  if (milestone.photoUrl?.trim()) {
    return [
      {
        url: milestone.photoUrl.trim(),
        caption: milestone.photoCaption,
        align: 'contain',
      },
    ];
  }
  return [];
};

const parseCompanyAndTitle = (
  milestone: ResumeMilestone
): { company: string; title: string } => {
  if (milestone.projectTitle !== undefined) {
    return {
      company: milestone.studio || '',
      title: milestone.projectTitle,
    };
  }
  const raw = milestone.studio || '';
  const match = raw.match(/\s*·\s*/);
  if (match && match.index !== undefined) {
    return {
      company: raw.slice(0, match.index).trim(),
      title: raw.slice(match.index + match[0].length).trim(),
    };
  }
  return { company: raw, title: '' };
};

const getYearLabel = (milestone: ResumeMilestone): string =>
  milestone.year?.trim() || 'Year';

const getMilestoneYears = (milestone: ResumeMilestone): string[] => {
  const raw = milestone.year?.trim() || '';
  const years = raw.match(/\b(19|20)\d{2}\b/g);
  if (years && years.length > 0) {
    return Array.from(new Set(years));
  }
  return [raw || 'Year'];
};

const CareerTimelineInner: React.FC<CareerTimelineProps> = ({
  milestones,
  isOwner = false,
  siteContent,
  onUpdateSiteContent,
  onUpdateMilestone,
  onCreateMilestone,
  onDeleteMilestone,
  onReorderMilestones,
  onRemoveSection,
}) => {
  const [lightboxState, setLightboxState] = useState<{
    milestoneId: string;
    index: number;
  } | null>(null);
  const [editingPhotoMilestoneId, setEditingPhotoMilestoneId] = useState<string | null>(null);
  const [activePhotoIndexMap, setActivePhotoIndexMap] = useState<Record<string, number>>({});
  const [activeMilestoneId, setActiveMilestoneId] = useState<string | null>(
    milestones[milestones.length - 1]?.id ?? null
  );
  const [newTagDrafts, setNewTagDrafts] = useState<Record<string, string>>({});

  // Photo editor modal upload states
  const [photoUrlDraft, setPhotoUrlDraft] = useState('');
  const [isUploadingPhotos, setIsUploadingPhotos] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [isDraggingOver, setIsDraggingOver] = useState(false);
  const [draggingFocus, setDraggingFocus] = useState<{
    photoIdx: number;
    x: number;
    y: number;
  } | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const spineContainerRef = useRef<HTMLDivElement>(null);
  const beamFillRef = useRef<HTMLDivElement>(null);
  const beamTipRef = useRef<HTMLDivElement>(null);
  const rowRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const activeIdRef = useRef<string | null>(milestones[milestones.length - 1]?.id ?? null);
  const geometryCacheRef = useRef<{
    height: number;
    centers: Array<{ id: string; center: number }>;
  }>({ height: 1, centers: [] });
  const lastBeamProgressRef = useRef<number>(-1);

  const yearNavItems = useMemo(() => {
    const seen = new Map<
      string,
      { compactYear: string; fullYear: string; targetId: string; milestoneIds: string[] }
    >();
    for (const m of milestones) {
      const years = getMilestoneYears(m);
      for (const year of years) {
        const existing = seen.get(year);
        if (existing) {
          if (!existing.milestoneIds.includes(m.id)) {
            existing.milestoneIds.push(m.id);
          }
        } else {
          seen.set(year, {
            compactYear: year,
            fullYear: getYearLabel(m),
            targetId: m.id,
            milestoneIds: [m.id],
          });
        }
      }
    }
    return Array.from(seen.values()).sort((a, b) => {
      const numA = Number(a.compactYear);
      const numB = Number(b.compactYear);
      const aIsYear = /^\d{4}$/.test(a.compactYear);
      const bIsYear = /^\d{4}$/.test(b.compactYear);
      if (aIsYear && bIsYear) return numB - numA;
      return 0;
    });
  }, [milestones]);

  activeIdRef.current = activeMilestoneId;

  useEffect(() => {
    if (milestones.length === 0) {
      setActiveMilestoneId(null);
    } else if (!activeMilestoneId || !milestones.some((m) => m.id === activeMilestoneId)) {
      setActiveMilestoneId(milestones[milestones.length - 1].id);
    }
  }, [milestones, activeMilestoneId]);

  useEffect(() => {
    setPhotoUrlDraft('');
    setUploadError(null);
    setIsDraggingOver(false);
  }, [editingPhotoMilestoneId]);

  useEffect(() => {
    if (!editingPhotoMilestoneId && !lightboxState) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setEditingPhotoMilestoneId(null);
        setLightboxState(null);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [editingPhotoMilestoneId, lightboxState]);

  // Measure spine height & row centers on mount/resize/layout change
  const measureTimelineGeometry = useCallback(() => {
    const container = spineContainerRef.current;
    if (!container) return;
    const height = Math.max(container.offsetHeight, 1);
    const centers: Array<{ id: string; center: number }> = [];
    for (const m of milestones) {
      const el = rowRefs.current[m.id];
      if (!el) continue;
      centers.push({
        id: m.id,
        center: el.offsetTop + el.offsetHeight * 0.5,
      });
    }
    geometryCacheRef.current = { height, centers };
    lastBeamProgressRef.current = -1;
  }, [milestones]);

  // GPU-composited scroll-linked beam growing upward from bottom to top
  const updateScrollProgress = useCallback(() => {
    const container = spineContainerRef.current;
    const beam = beamFillRef.current;
    const tip = beamTipRef.current;
    if (!container || !beam || !tip) return;

    const { height, centers } = geometryCacheRef.current;
    const safeHeight = Math.max(height, 1);
    const rectTop = container.getBoundingClientRect().top;
    const vh = window.innerHeight || 800;
    const focalY = vh * 0.56;
    const localFocalY = focalY - rectTop;
    const clampedFromTop = Math.max(0, Math.min(1, localFocalY / safeHeight));
    const fillFromBottom = Math.max(0.02, 1 - clampedFromTop);

    if (Math.abs(fillFromBottom - lastBeamProgressRef.current) > 0.0008) {
      lastBeamProgressRef.current = fillFromBottom;
      beam.style.transform = `translate3d(-50%, 0, 0) scaleY(${fillFromBottom.toFixed(4)})`;
      tip.style.transform = `translate3d(-50%, ${(clampedFromTop * safeHeight).toFixed(1)}px, 0)`;
    }

    if (centers.length > 0) {
      let closestId = centers[0].id;
      let closestDist = Infinity;
      for (let i = 0; i < centers.length; i++) {
        const dist = Math.abs(centers[i].center - localFocalY);
        if (dist < closestDist) {
          closestDist = dist;
          closestId = centers[i].id;
        }
      }
      if (closestId !== activeIdRef.current) {
        activeIdRef.current = closestId;
        setActiveMilestoneId(closestId);
      }
    }
  }, []);

  useEffect(() => {
    if (milestones.length === 0) return;
    let rafId = 0;

    const scheduleUpdate = () => {
      if (rafId) return;
      rafId = requestAnimationFrame(() => {
        rafId = 0;
        updateScrollProgress();
      });
    };

    const handleResize = () => {
      measureTimelineGeometry();
      scheduleUpdate();
    };

    measureTimelineGeometry();
    updateScrollProgress();

    window.addEventListener('scroll', scheduleUpdate, { passive: true });
    window.addEventListener('resize', handleResize, { passive: true });

    const container = spineContainerRef.current;
    let resizeObserver: ResizeObserver | null = null;
    if (container && typeof ResizeObserver !== 'undefined') {
      resizeObserver = new ResizeObserver(() => {
        measureTimelineGeometry();
        scheduleUpdate();
      });
      resizeObserver.observe(container);
    }

    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      window.removeEventListener('scroll', scheduleUpdate);
      window.removeEventListener('resize', handleResize);
      resizeObserver?.disconnect();
    };
  }, [milestones.length, measureTimelineGeometry, updateScrollProgress]);

  const commitMilestonePhotos = (milestoneId: string, nextPhotos: MilestonePhoto[]) => {
    onUpdateMilestone(milestoneId, {
      photos: nextPhotos,
      photoUrl: nextPhotos[0]?.url || '',
      photoCaption: nextPhotos[0]?.caption || '',
    });
    setActivePhotoIndexMap((prev) => {
      const current = prev[milestoneId] ?? 0;
      const safe = nextPhotos.length > 0 ? Math.min(current, nextPhotos.length - 1) : 0;
      return { ...prev, [milestoneId]: safe };
    });
  };

  const handleUploadFilesToMilestone = async (
    milestone: ResumeMilestone,
    fileList: FileList | File[]
  ) => {
    const files = Array.from(fileList).filter((f) => f.type.startsWith('image/'));
    if (files.length === 0) {
      setUploadError('Please select valid image files (JPG, PNG, WebP).');
      return;
    }

    setIsUploadingPhotos(true);
    setUploadError(null);
    const added: MilestonePhoto[] = [];

    try {
      for (const file of files) {
        const compressed = await compressImageFile(file, 1920, 1080, 0.85);
        const uploaded = await uploadMediaFileToServer(compressed, file.name);
        const resolvedUrl = uploaded.ok && uploaded.url ? uploaded.url : compressed;
        added.push({ url: resolvedUrl, caption: '', align: 'contain' });
      }

      if (added.length > 0) {
        const existing = getMilestonePhotos(milestone);
        commitMilestonePhotos(milestone.id, [...existing, ...added]);
      } else {
        setUploadError('Could not upload selected images. Please try again.');
      }
    } catch {
      setUploadError('Image upload failed. Please try smaller files or paste an image URL.');
    } finally {
      setIsUploadingPhotos(false);
    }
  };

  const handleAddPhotoUrlToMilestone = (milestone: ResumeMilestone) => {
    const trimmed = photoUrlDraft.trim();
    if (!trimmed) return;
    const existing = getMilestonePhotos(milestone);
    commitMilestonePhotos(milestone.id, [
      ...existing,
      { url: trimmed, caption: '', align: 'contain' },
    ]);
    setPhotoUrlDraft('');
    setUploadError(null);
  };

  const handleAddNewMilestone = () => {
    const newId = `milestone-${Date.now()}`;
    const newMilestone: ResumeMilestone = {
      id: newId,
      year: `${new Date().getFullYear()}`,
      role: 'Senior Game Designer & Technical Lighting',
      studio: 'Studio Name',
      studioUrl: '',
      projectTitle: 'Project Title',
      location: 'Remote / Studio',
      description:
        'Describe core gameplay loops, mechanics architecture, and level pacing systems.',
      achievements: [
        'Engineered responsive combat traversal mechanics and encounter pacing.',
        'Applied diegetic lighting to reinforce subconscious player wayfinding at 60 FPS.',
      ],
      techStack: ['Unreal Engine 5.4', 'Game Design', 'Lumen GI'],
      photoUrl: '',
      photoCaption: '',
      photos: [],
    };
    onCreateMilestone(newMilestone);
    setActiveMilestoneId(newId);
  };

  const handleMoveMilestone = (index: number, direction: 'up' | 'down') => {
    if (!onReorderMilestones) return;
    const target = direction === 'up' ? index - 1 : index + 1;
    if (target < 0 || target >= milestones.length) return;
    const copy = [...milestones];
    const [moved] = copy.splice(index, 1);
    copy.splice(target, 0, moved);
    onReorderMilestones(copy);
  };

  const handleAddAchievement = (milestoneId: string, currentAchievements: string[]) => {
    const updated = [...currentAchievements, 'New production achievement or system metric...'];
    onUpdateMilestone(milestoneId, { achievements: updated });
  };

  const handleUpdateAchievement = (
    milestoneId: string,
    index: number,
    newValue: string,
    currentAchievements: string[]
  ) => {
    const updated = [...currentAchievements];
    updated[index] = newValue;
    onUpdateMilestone(milestoneId, { achievements: updated });
  };

  const handleDeleteAchievement = (
    milestoneId: string,
    index: number,
    currentAchievements: string[]
  ) => {
    const updated = currentAchievements.filter((_, i) => i !== index);
    onUpdateMilestone(milestoneId, { achievements: updated });
  };

  const handleAddTechTag = (milestoneId: string, currentStack: string[]) => {
    const draft = (newTagDrafts[milestoneId] || '').trim();
    if (!draft) return;
    onUpdateMilestone(milestoneId, { techStack: [...currentStack, draft] });
    setNewTagDrafts((prev) => ({ ...prev, [milestoneId]: '' }));
  };

  const handleDeleteTechTag = (milestoneId: string, index: number, currentStack: string[]) => {
    onUpdateMilestone(milestoneId, {
      techStack: currentStack.filter((_, i) => i !== index),
    });
  };

  const handleJumpToMilestone = (id: string) => {
    setActiveMilestoneId(id);
    const el = rowRefs.current[id] || document.getElementById(`timeline-card-${id}`);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  };

  const activeIndex = Math.max(
    0,
    milestones.findIndex((m) => m.id === activeMilestoneId)
  );
  const activeBackdropPhoto = milestones[activeIndex]
    ? getMilestonePhotos(milestones[activeIndex])[0]?.url || ''
    : '';

  const editingTarget = editingPhotoMilestoneId
    ? milestones.find((m) => m.id === editingPhotoMilestoneId) || null
    : null;

  const lightboxTarget = lightboxState
    ? milestones.find((m) => m.id === lightboxState.milestoneId) || null
    : null;
  const lightboxPhotos = lightboxTarget ? getMilestonePhotos(lightboxTarget) : [];
  const safeLightboxIndex =
    lightboxPhotos.length > 0 && lightboxState
      ? Math.min(lightboxState.index, lightboxPhotos.length - 1)
      : 0;

  if (milestones.length === 0 && !isOwner) {
    return null;
  }

  return (
    <div
      id="career-timeline"
      className="relative rounded-3xl border border-zinc-800/80 bg-[#050507]/50 px-4 sm:px-8 lg:px-10 xl:px-12 py-10 sm:py-14 space-y-10 scroll-mt-20 print:border-zinc-300 print:bg-white print:p-4"
    >
      {/* Viewport-bounded Atmospheric Backdrop */}
      {activeBackdropPhoto && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 overflow-hidden rounded-[inherit] print:hidden"
        >
          <div className="hidden lg:block sticky top-0 h-[100dvh] max-h-full overflow-hidden">
            {milestones.map((m) => {
              const firstPhoto = getMilestonePhotos(m)[0]?.url;
              return firstPhoto ? (
                <img
                  key={`bg-${m.id}`}
                  src={firstPhoto}
                  alt=""
                  loading="lazy"
                  decoding="async"
                  className={`absolute inset-0 w-full h-full object-cover scale-[1.03] blur-md will-change-[opacity] transition-opacity duration-500 ${
                    m.id === activeMilestoneId ? 'opacity-[0.14]' : 'opacity-0'
                  }`}
                />
              ) : null;
            })}
          </div>
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,rgba(153,27,27,0.20),transparent_62%)]" />
          <div className="absolute inset-0 bg-gradient-to-b from-[#050507]/84 via-[#050507]/62 to-[#050507]/92" />
        </div>
      )}

      {/* Lightbox Modal (portaled to document.body so it never clips inside ancestors) */}
      {lightboxState &&
        lightboxTarget &&
        lightboxPhotos.length > 0 &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            onClick={() => setLightboxState(null)}
            className="fixed inset-0 z-[100] bg-black/92 backdrop-blur-md flex items-center justify-center p-4 cursor-zoom-out print:hidden"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="relative max-w-5xl w-full bg-zinc-950 border border-zinc-800 rounded-2xl overflow-hidden shadow-2xl p-2 sm:p-3 cursor-default"
            >
              <button
                type="button"
                onClick={() => setLightboxState(null)}
                className="absolute top-4 right-4 z-20 p-2 rounded-full bg-black/80 text-zinc-300 hover:text-white border border-zinc-700 hover:bg-zinc-800 transition-colors cursor-pointer"
                aria-label="Close lightbox"
              >
                <X className="w-5 h-5" />
              </button>

              <div className="relative w-full rounded-xl overflow-hidden bg-black flex items-center justify-center min-h-[240px]">
                <img
                  src={lightboxPhotos[safeLightboxIndex].url}
                  alt={lightboxPhotos[safeLightboxIndex].caption || lightboxTarget.role}
                  className="w-full h-auto max-h-[75vh] object-contain mx-auto block"
                />

                {lightboxPhotos.length > 1 && (
                  <>
                    <button
                      type="button"
                      onClick={() =>
                        setLightboxState({
                          milestoneId: lightboxTarget.id,
                          index:
                            (safeLightboxIndex - 1 + lightboxPhotos.length) %
                            lightboxPhotos.length,
                        })
                      }
                      aria-label="Previous photo"
                      className="absolute left-3 top-1/2 -translate-y-1/2 p-2.5 rounded-full bg-zinc-950/80 hover:bg-red-600 border border-zinc-700 text-white transition-colors cursor-pointer"
                    >
                      <ChevronLeft className="w-5 h-5" />
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setLightboxState({
                          milestoneId: lightboxTarget.id,
                          index: (safeLightboxIndex + 1) % lightboxPhotos.length,
                        })
                      }
                      aria-label="Next photo"
                      className="absolute right-3 top-1/2 -translate-y-1/2 p-2.5 rounded-full bg-zinc-950/80 hover:bg-red-600 border border-zinc-700 text-white transition-colors cursor-pointer"
                    >
                      <ChevronRight className="w-5 h-5" />
                    </button>
                    <span className="absolute bottom-3 right-3 px-2.5 py-1 rounded-full bg-zinc-950/85 border border-zinc-800 text-xs font-mono text-zinc-200 tabular-nums">
                      {safeLightboxIndex + 1} / {lightboxPhotos.length}
                    </span>
                  </>
                )}
              </div>

              {(lightboxPhotos[safeLightboxIndex].caption || getYearLabel(lightboxTarget)) && (
                <p className="p-3 text-xs font-mono text-zinc-400 text-center border-t border-zinc-900 mt-2">
                  {lightboxPhotos[safeLightboxIndex].caption ||
                    `${getYearLabel(lightboxTarget)} · ${lightboxTarget.role}`}
                </p>
              )}
            </div>
          </div>,
          document.body
        )}

      {/* Multi-Photo Upload & Per-Photo Alignment Modal (portaled to document.body) */}
      {editingTarget &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            onClick={() => setEditingPhotoMilestoneId(null)}
            className="fixed inset-0 z-[100] bg-black/85 backdrop-blur-md flex items-center justify-center p-3 sm:p-6 print:hidden"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="relative w-full max-w-3xl max-h-[90vh] bg-zinc-950 border border-zinc-800 rounded-2xl shadow-2xl flex flex-col overflow-hidden"
            >
              {/* Modal Header */}
              <div className="px-5 sm:px-6 py-4 border-b border-zinc-800 bg-zinc-900/60 flex items-center justify-between gap-3 shrink-0">
                <div className="flex items-center gap-2.5 min-w-0">
                  <ImageIcon className="w-4 h-4 text-red-500 shrink-0" />
                  <div className="min-w-0">
                    <h3 className="text-base font-display font-bold text-white truncate">
                      Manage Photos · {getYearLabel(editingTarget)}
                    </h3>
                    <p className="text-[11px] font-mono text-zinc-400 truncate">
                      Upload multiple photos and adjust alignment for each one
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setEditingPhotoMilestoneId(null)}
                  className="p-1.5 text-zinc-400 hover:text-white rounded-lg hover:bg-zinc-800 cursor-pointer shrink-0"
                  aria-label="Close photo editor"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Scrollable Modal Body */}
              <div className="p-5 sm:p-6 overflow-y-auto space-y-5 flex-1">
                {/* Multi-file Drop Zone */}
                <div
                  onDragOver={(e) => {
                    e.preventDefault();
                    setIsDraggingOver(true);
                  }}
                  onDragLeave={() => setIsDraggingOver(false)}
                  onDrop={(e) => {
                    e.preventDefault();
                    setIsDraggingOver(false);
                    if (e.dataTransfer.files?.length) {
                      handleUploadFilesToMilestone(editingTarget, e.dataTransfer.files);
                    }
                  }}
                  onClick={() => fileInputRef.current?.click()}
                  className={`relative border-2 border-dashed rounded-xl p-5 text-center cursor-pointer transition-colors ${
                    isDraggingOver
                      ? 'border-red-500 bg-red-950/20'
                      : 'border-zinc-800 hover:border-red-500/60 bg-zinc-900/40'
                  }`}
                >
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    multiple
                    className="hidden"
                    onChange={(e) => {
                      if (e.target.files?.length) {
                        handleUploadFilesToMilestone(editingTarget, e.target.files);
                        e.target.value = '';
                      }
                    }}
                  />
                  {isUploadingPhotos ? (
                    <div className="flex flex-col items-center gap-2 text-zinc-300">
                      <Loader2 className="w-6 h-6 text-red-500 animate-spin" />
                      <span className="text-xs font-mono">Uploading &amp; optimizing photos...</span>
                    </div>
                  ) : (
                    <div className="flex flex-col items-center gap-1.5 text-zinc-400">
                      <Upload className="w-6 h-6 text-red-500" />
                      <span className="text-xs font-medium text-zinc-200">
                        Click to select multiple photos or drag &amp; drop here
                      </span>
                      <span className="text-[11px] font-mono text-zinc-500">
                        JPG, PNG, WebP · Auto-optimized
                      </span>
                    </div>
                  )}
                </div>

                {/* Add by URL */}
                <div className="flex items-center gap-2">
                  <div className="relative flex-1 min-w-0">
                    <Link2 className="w-3.5 h-3.5 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="url"
                      value={photoUrlDraft}
                      onChange={(e) => setPhotoUrlDraft(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleAddPhotoUrlToMilestone(editingTarget);
                        }
                      }}
                      placeholder="Or paste an image URL (https://...) and click Add"
                      className="w-full pl-9 pr-3 py-2 bg-zinc-900 border border-zinc-800 rounded-lg text-xs font-mono text-zinc-200 placeholder-zinc-600 focus:outline-none focus:border-red-500"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => handleAddPhotoUrlToMilestone(editingTarget)}
                    className="px-3.5 py-2 bg-zinc-800 hover:bg-red-600 text-zinc-200 hover:text-white rounded-lg text-xs font-mono font-medium transition-colors flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add</span>
                  </button>
                </div>

                {uploadError && (
                  <div className="p-3 rounded-lg bg-red-950/50 border border-red-800/60 text-xs font-mono text-red-300 flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span>{uploadError}</span>
                  </div>
                )}

                {/* Uploaded Photos List with Per-Photo Alignment */}
                {(() => {
                  const targetPhotos = getMilestonePhotos(editingTarget);
                  if (targetPhotos.length === 0) {
                    return (
                      <div className="py-8 text-center text-xs font-mono text-zinc-500 border border-dashed border-zinc-800 rounded-xl">
                        No photos added for {getYearLabel(editingTarget)} yet.
                      </div>
                    );
                  }

                  return (
                    <div className="space-y-4">
                      <div className="text-[11px] font-mono text-zinc-400 uppercase tracking-wider">
                        Uploaded Photos ({targetPhotos.length})
                      </div>

                      {targetPhotos.map((photo, pIdx) => {
                        const currentAlign: MilestonePhotoAlign = photo.align || 'contain';
                        const isDraggingThis = draggingFocus?.photoIdx === pIdx;
                        const activeFocus = isDraggingThis
                          ? { x: draggingFocus.x, y: draggingFocus.y }
                          : getPhotoFocus(photo);
                        const previewAlign: MilestonePhotoAlign = isDraggingThis
                          ? 'custom'
                          : currentAlign;
                        const showReticle = isDraggingThis || currentAlign !== 'contain';

                        const readPointerFocus = (
                          e: React.PointerEvent<HTMLDivElement>
                        ): { x: number; y: number } => {
                          const rect = e.currentTarget.getBoundingClientRect();
                          const x = Math.round(
                            Math.max(0, Math.min(100, ((e.clientX - rect.left) / rect.width) * 100))
                          );
                          const y = Math.round(
                            Math.max(0, Math.min(100, ((e.clientY - rect.top) / rect.height) * 100))
                          );
                          return { x, y };
                        };

                        return (
                          <div
                            key={`${photo.url.slice(0, 24)}-${pIdx}`}
                            className="p-3.5 rounded-xl bg-zinc-900/60 border border-zinc-800 grid grid-cols-1 sm:grid-cols-[240px_minmax(0,1fr)] gap-4"
                          >
                            {/* Interactive On-Spot Manual Align Preview */}
                            <div
                              onPointerDown={(e) => {
                                e.preventDefault();
                                e.currentTarget.setPointerCapture(e.pointerId);
                                const next = readPointerFocus(e);
                                setDraggingFocus({ photoIdx: pIdx, x: next.x, y: next.y });
                              }}
                              onPointerMove={(e) => {
                                if (!isDraggingThis || !e.currentTarget.hasPointerCapture(e.pointerId))
                                  return;
                                const next = readPointerFocus(e);
                                setDraggingFocus({ photoIdx: pIdx, x: next.x, y: next.y });
                              }}
                              onPointerUp={(e) => {
                                if (!isDraggingThis) return;
                                if (e.currentTarget.hasPointerCapture(e.pointerId)) {
                                  e.currentTarget.releasePointerCapture(e.pointerId);
                                }
                                const nextFocus = readPointerFocus(e);
                                setDraggingFocus(null);
                                const next = targetPhotos.map((item, idx) =>
                                  idx === pIdx
                                    ? {
                                        ...item,
                                        align: 'custom' as MilestonePhotoAlign,
                                        focusX: nextFocus.x,
                                        focusY: nextFocus.y,
                                      }
                                    : item
                                );
                                commitMilestonePhotos(editingTarget.id, next);
                              }}
                              onPointerCancel={() => {
                                if (isDraggingThis) setDraggingFocus(null);
                              }}
                              title="Click or drag directly on the photo to set its focal point"
                              className={`relative w-full rounded-lg overflow-hidden bg-black border border-zinc-800 hover:border-red-500/70 transition-colors cursor-crosshair touch-none select-none group/align ${
                                previewAlign === 'contain'
                                  ? 'flex items-center justify-center'
                                  : 'aspect-[16/10]'
                              }`}
                            >
                              <img
                                src={photo.url}
                                alt={photo.caption || `Photo ${pIdx + 1}`}
                                draggable={false}
                                className={
                                  previewAlign === 'contain'
                                    ? 'block w-full h-auto max-h-[340px] object-contain pointer-events-none'
                                    : `w-full h-full pointer-events-none ${getPhotoAlignClass(
                                        previewAlign
                                      )}`
                                }
                                style={getPhotoObjectPositionStyle(
                                  photo,
                                  isDraggingThis ? activeFocus : undefined
                                )}
                              />

                              {/* Focal Point Reticle */}
                              {showReticle && (
                                <span
                                  aria-hidden="true"
                                  style={{
                                    left: `${activeFocus.x}%`,
                                    top: `${activeFocus.y}%`,
                                  }}
                                  className={`pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 w-5 h-5 rounded-full border-2 flex items-center justify-center transition-opacity ${
                                    isDraggingThis || currentAlign === 'custom'
                                      ? 'border-red-500 bg-red-500/20 shadow-[0_0_10px_rgba(239,68,68,0.9)] opacity-100'
                                      : 'border-white/75 bg-black/30 opacity-65 group-hover/align:opacity-100'
                                  }`}
                                >
                                  <span className="w-1.5 h-1.5 rounded-full bg-white" />
                                </span>
                              )}

                              <span className="pointer-events-none absolute top-2 left-2 px-1.5 py-0.5 rounded bg-black/80 text-[10px] font-mono text-zinc-200 border border-white/10">
                                {pIdx === 0 ? 'Cover' : `#${pIdx + 1}`}
                              </span>

                              <span className="pointer-events-none absolute bottom-1.5 right-1.5 px-1.5 py-0.5 rounded bg-black/80 text-[10px] font-mono text-zinc-200 border border-white/10 tabular-nums">
                                {previewAlign === 'contain'
                                  ? 'Click to align'
                                  : isDraggingThis || currentAlign === 'custom'
                                  ? `${activeFocus.x}% · ${activeFocus.y}%`
                                  : 'Drag to align'}
                              </span>
                            </div>

                            {/* Controls */}
                            <div className="space-y-3 min-w-0 flex flex-col justify-between">
                              <div className="space-y-2.5">
                                {/* Auto Presets + Manual Spot Alignment */}
                                <div className="space-y-2">
                                  <div className="flex items-center justify-between gap-2 text-[10px] font-mono text-zinc-400 uppercase">
                                    <span className="flex items-center gap-1.5">
                                      <AlignCenter className="w-3 h-3 text-red-500" />
                                      <span>Photo Alignment</span>
                                    </span>
                                    <span className="text-[10px] normal-case text-zinc-500">
                                      Drag photo or pick preset
                                    </span>
                                  </div>
                                  <div className="flex flex-wrap gap-1.5">
                                    {ALIGN_OPTIONS.map((opt) => (
                                      <button
                                        key={opt.value}
                                        type="button"
                                        onClick={() => {
                                          const preset = getPresetFocus(opt.value);
                                          const next = targetPhotos.map((item, idx) =>
                                            idx === pIdx
                                              ? {
                                                  ...item,
                                                  align: opt.value,
                                                  focusX: preset.x,
                                                  focusY: preset.y,
                                                }
                                              : item
                                          );
                                          commitMilestonePhotos(editingTarget.id, next);
                                        }}
                                        className={`px-2.5 py-1 rounded-md text-[11px] font-mono border transition-colors cursor-pointer ${
                                          currentAlign === opt.value
                                            ? 'bg-red-600 border-red-500 text-white font-semibold'
                                            : 'bg-zinc-950 border-zinc-800 text-zinc-400 hover:text-zinc-200 hover:border-zinc-700'
                                        }`}
                                      >
                                        {opt.label}
                                      </button>
                                    ))}
                                    <button
                                      type="button"
                                      onClick={() => {
                                        const focus = getPhotoFocus(photo);
                                        const next = targetPhotos.map((item, idx) =>
                                          idx === pIdx
                                            ? {
                                                ...item,
                                                align: 'custom' as MilestonePhotoAlign,
                                                focusX: focus.x,
                                                focusY: focus.y,
                                              }
                                            : item
                                        );
                                        commitMilestonePhotos(editingTarget.id, next);
                                      }}
                                      className={`px-2.5 py-1 rounded-md text-[11px] font-mono border transition-colors cursor-pointer ${
                                        currentAlign === 'custom'
                                          ? 'bg-red-600 border-red-500 text-white font-semibold'
                                          : 'bg-zinc-950 border-zinc-800 text-zinc-400 hover:text-zinc-200 hover:border-zinc-700'
                                      }`}
                                    >
                                      Manual
                                    </button>
                                  </div>

                                  {/* Fine-tune X / Y sliders */}
                                  <div className="grid grid-cols-2 gap-3 pt-1">
                                    <label className="space-y-1">
                                      <div className="flex items-center justify-between text-[10px] font-mono text-zinc-500">
                                        <span>X (Left–Right)</span>
                                        <span className="text-zinc-300 tabular-nums">
                                          {activeFocus.x}%
                                        </span>
                                      </div>
                                      <input
                                        type="range"
                                        min={0}
                                        max={100}
                                        value={activeFocus.x}
                                        onChange={(e) => {
                                          const nextX = Number(e.target.value);
                                          const next = targetPhotos.map((item, idx) =>
                                            idx === pIdx
                                              ? {
                                                  ...item,
                                                  align: 'custom' as MilestonePhotoAlign,
                                                  focusX: nextX,
                                                  focusY: activeFocus.y,
                                                }
                                              : item
                                          );
                                          commitMilestonePhotos(editingTarget.id, next);
                                        }}
                                        className="w-full h-1.5 rounded-lg appearance-none bg-zinc-800 accent-red-500 cursor-pointer"
                                      />
                                    </label>
                                    <label className="space-y-1">
                                      <div className="flex items-center justify-between text-[10px] font-mono text-zinc-500">
                                        <span>Y (Top–Bottom)</span>
                                        <span className="text-zinc-300 tabular-nums">
                                          {activeFocus.y}%
                                        </span>
                                      </div>
                                      <input
                                        type="range"
                                        min={0}
                                        max={100}
                                        value={activeFocus.y}
                                        onChange={(e) => {
                                          const nextY = Number(e.target.value);
                                          const next = targetPhotos.map((item, idx) =>
                                            idx === pIdx
                                              ? {
                                                  ...item,
                                                  align: 'custom' as MilestonePhotoAlign,
                                                  focusX: activeFocus.x,
                                                  focusY: nextY,
                                                }
                                              : item
                                          );
                                          commitMilestonePhotos(editingTarget.id, next);
                                        }}
                                        className="w-full h-1.5 rounded-lg appearance-none bg-zinc-800 accent-red-500 cursor-pointer"
                                      />
                                    </label>
                                  </div>
                                </div>

                                {/* Caption Input */}
                                <div>
                                  <label className="block text-[10px] font-mono text-zinc-400 uppercase mb-1">
                                    Caption
                                  </label>
                                  <input
                                    type="text"
                                    value={photo.caption || ''}
                                    onChange={(e) => {
                                      const next = targetPhotos.map((item, idx) =>
                                        idx === pIdx
                                          ? { ...item, caption: e.target.value }
                                          : item
                                      );
                                      commitMilestonePhotos(editingTarget.id, next);
                                    }}
                                    placeholder="Optional caption for this photo"
                                    className="w-full px-2.5 py-1.5 bg-zinc-950 border border-zinc-800 rounded-lg text-xs font-mono text-zinc-200 placeholder-zinc-600 focus:outline-none focus:border-red-500"
                                  />
                                </div>
                              </div>

                              {/* Order / Cover / Delete Actions */}
                              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-zinc-800/80">
                                <div className="flex items-center gap-1.5">
                                  {pIdx > 0 && (
                                    <button
                                      type="button"
                                      onClick={() => {
                                        const next = [...targetPhotos];
                                        const [moved] = next.splice(pIdx, 1);
                                        next.unshift(moved);
                                        commitMilestonePhotos(editingTarget.id, next);
                                      }}
                                      className="px-2 py-1 rounded-md bg-zinc-950 hover:bg-zinc-800 border border-zinc-800 text-[10px] font-mono text-zinc-300 flex items-center gap-1 cursor-pointer"
                                      title="Set as first cover photo"
                                    >
                                      <Star className="w-3 h-3 text-amber-400" />
                                      <span>Set Cover</span>
                                    </button>
                                  )}
                                  {pIdx > 0 && (
                                    <button
                                      type="button"
                                      onClick={() => {
                                        const next = [...targetPhotos];
                                        [next[pIdx - 1], next[pIdx]] = [
                                          next[pIdx],
                                          next[pIdx - 1],
                                        ];
                                        commitMilestonePhotos(editingTarget.id, next);
                                      }}
                                      className="p-1 rounded-md bg-zinc-950 hover:bg-zinc-800 border border-zinc-800 text-zinc-400 hover:text-white cursor-pointer"
                                      title="Move earlier"
                                    >
                                      <ChevronLeft className="w-3.5 h-3.5" />
                                    </button>
                                  )}
                                  {pIdx < targetPhotos.length - 1 && (
                                    <button
                                      type="button"
                                      onClick={() => {
                                        const next = [...targetPhotos];
                                        [next[pIdx + 1], next[pIdx]] = [
                                          next[pIdx],
                                          next[pIdx + 1],
                                        ];
                                        commitMilestonePhotos(editingTarget.id, next);
                                      }}
                                      className="p-1 rounded-md bg-zinc-950 hover:bg-zinc-800 border border-zinc-800 text-zinc-400 hover:text-white cursor-pointer"
                                      title="Move later"
                                    >
                                      <ChevronRight className="w-3.5 h-3.5" />
                                    </button>
                                  )}
                                </div>

                                <button
                                  type="button"
                                  onClick={() => {
                                    const next = targetPhotos.filter((_, idx) => idx !== pIdx);
                                    commitMilestonePhotos(editingTarget.id, next);
                                  }}
                                  className="px-2.5 py-1 rounded-md bg-red-950/40 hover:bg-red-900/60 border border-red-900/50 text-[10px] font-mono text-red-400 flex items-center gap-1 cursor-pointer"
                                >
                                  <Trash2 className="w-3 h-3" />
                                  <span>Remove</span>
                                </button>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  );
                })()}
              </div>

              {/* Modal Footer */}
              <div className="px-5 sm:px-6 py-3.5 border-t border-zinc-800 bg-zinc-900/60 flex items-center justify-end shrink-0">
                <button
                  type="button"
                  onClick={() => setEditingPhotoMilestoneId(null)}
                  className="px-5 py-2 bg-red-600 hover:bg-red-500 text-white font-medium rounded-lg text-xs font-sans transition-colors cursor-pointer"
                >
                  Done
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}

      {/* Header & Interactive Year Jump Bar */}
      <div className="relative z-10 flex flex-col xl:flex-row xl:items-end justify-between gap-6">
        <div className="space-y-2 min-w-0">
          {(isOwner ||
            (siteContent?.aboutTimelineKicker ?? 'Chronological Record · Career Progression')) && (
            <div className="text-[11px] font-mono text-red-400 tracking-[0.22em] uppercase font-semibold print:text-red-700">
              <EditableText
                value={
                  siteContent?.aboutTimelineKicker ?? 'Chronological Record · Career Progression'
                }
                onChange={(v) => onUpdateSiteContent?.('aboutTimelineKicker', v)}
                isOwner={isOwner}
                label="Timeline Kicker"
                as="span"
              />
            </div>
          )}

          <h3 className="text-2xl sm:text-4xl font-display font-bold text-white tracking-tight print:text-zinc-950">
            <EditableText
              value={siteContent?.aboutTimelineHeadline ?? 'Career Timeline'}
              onChange={(v) => onUpdateSiteContent?.('aboutTimelineHeadline', v)}
              isOwner={isOwner}
              label="Timeline Heading"
              as="span"
            />
          </h3>
        </div>

        <div className="flex flex-wrap items-center gap-4 print:hidden">
          {yearNavItems.length > 1 && (
            <nav
              aria-label="Timeline year compact jump"
              className="flex xl:hidden flex-wrap items-center gap-x-4 gap-y-2 text-[11px] font-mono"
            >
              {yearNavItems.map((item) => {
                const isSelected = Boolean(
                  activeMilestoneId && item.milestoneIds.includes(activeMilestoneId)
                );
                return (
                  <button
                    key={`jump-mobile-${item.compactYear}`}
                    type="button"
                    onClick={() => handleJumpToMilestone(item.targetId)}
                    className={`flex items-center gap-2 transition-colors cursor-pointer ${
                      isSelected
                        ? 'text-white font-bold tracking-[0.1em]'
                        : 'text-zinc-500 hover:text-zinc-300'
                    }`}
                  >
                    <span>{item.compactYear}</span>
                    <span
                      className={`rounded-full transition-colors duration-200 ${
                        isSelected
                          ? 'w-3 h-3 shadow-[0_0_10px_rgba(220,38,38,0.85)] ring-1 ring-red-400/50'
                          : 'w-2 h-2 bg-zinc-600/80'
                      }`}
                      style={
                        isSelected
                          ? {
                              background:
                                'radial-gradient(circle at 35% 32%, #ef4444 0%, #dc2626 58%, #7f1d1d 100%)',
                            }
                          : undefined
                      }
                    />
                  </button>
                );
              })}
            </nav>
          )}

          {isOwner && (
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleAddNewMilestone}
                className="px-3.5 py-2 bg-red-600 hover:bg-red-500 text-white font-medium rounded-xl text-xs flex items-center gap-1.5 transition-colors font-sans cursor-pointer shadow-sm shadow-red-600/30 whitespace-nowrap shrink-0"
              >
                <Plus className="w-3.5 h-3.5 shrink-0" />
                <span>Add Entry</span>
              </button>
              {onRemoveSection && (
                <button
                  type="button"
                  onClick={onRemoveSection}
                  className="px-3 py-2 bg-zinc-900/90 hover:bg-zinc-800 text-zinc-400 hover:text-red-400 border border-zinc-800 rounded-xl text-xs font-mono flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                  title="Remove Timeline section"
                >
                  <Trash2 className="w-3.5 h-3.5 shrink-0" />
                  <span>Remove Section</span>
                </button>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Empty State */}
      {milestones.length === 0 ? (
        <div className="relative z-10 p-10 border-2 border-dashed border-zinc-800 rounded-2xl text-center space-y-3">
          <p className="text-xs font-mono text-zinc-500">
            No career timeline entries yet. Add your first entry.
          </p>
          {isOwner && (
            <button
              type="button"
              onClick={handleAddNewMilestone}
              className="px-4 py-2 bg-red-600 hover:bg-red-500 text-white font-medium rounded-xl text-xs inline-flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add First Entry</span>
            </button>
          )}
        </div>
      ) : (
        /* Bottom-up Year Timeline + Sticky Right Year Rail */
        <div
          className={`relative z-10 ${
            yearNavItems.length > 1
              ? 'xl:grid xl:grid-cols-[minmax(0,1fr)_116px] xl:gap-8 2xl:grid-cols-[minmax(0,1fr)_132px] 2xl:gap-10'
              : ''
          } print:block`}
        >
          <div
            ref={spineContainerRef}
            className="relative min-w-0 pl-9 sm:pl-11 lg:pl-0 space-y-10 lg:space-y-16 print:pl-0 print:space-y-6"
          >
            {/* Base Static Spine Rail */}
            <div
              aria-hidden="true"
              className="absolute left-[12px] sm:left-[16px] lg:left-1/2 -translate-x-1/2 top-0 bottom-0 w-px bg-zinc-700/60 print:hidden"
            />

            {/* Scroll-Linked Emissive Crimson Beam growing upward from bottom */}
            <div
              ref={beamFillRef}
              aria-hidden="true"
              style={{
                transform: 'translate3d(-50%, 0, 0) scaleY(0.1)',
                transformOrigin: 'bottom center',
                willChange: 'transform',
              }}
              className="absolute left-[12px] sm:left-[16px] lg:left-1/2 top-0 bottom-0 w-[2px] bg-gradient-to-t from-red-900 via-red-600 to-red-500 shadow-[0_0_10px_rgba(220,38,38,0.7)] rounded-full pointer-events-none print:hidden"
            />

            {/* Leading Crimson Beacon Tip */}
            <div
              ref={beamTipRef}
              aria-hidden="true"
              style={{
                transform: 'translate3d(-50%, 0, 0)',
                willChange: 'transform',
              }}
              className="absolute left-[12px] sm:left-[16px] lg:left-1/2 top-0 -mt-[5px] w-2.5 h-2.5 rounded-full bg-red-500 shadow-[0_0_10px_2px_rgba(239,68,68,0.85)] pointer-events-none z-20 print:hidden"
            />

            {milestones.map((milestone, index) => {
              const yearLabel = getYearLabel(milestone);
              const { company, title: projectTitle } = parseCompanyAndTitle(milestone);
              const companyHref = sanitizeExternalLinkUrl(milestone.studioUrl);
              const photos = getMilestonePhotos(milestone);
              const activePhotoIdx =
                photos.length > 0
                  ? Math.min(activePhotoIndexMap[milestone.id] ?? 0, photos.length - 1)
                  : 0;
              const currentPhoto = photos[activePhotoIdx];
              const isActive = activeMilestoneId === milestone.id;
              const visibleTags = milestone.techStack
                .map((tech, originalIdx) => ({ tech, originalIdx }))
                .filter(({ tech }) => isOwner || Boolean(tech.trim()));
              const hasRightContent =
                isOwner ||
                Boolean(currentPhoto) ||
                Boolean(milestone.description) ||
                milestone.achievements.length > 0 ||
                visibleTags.length > 0;

              const panelSurfaceClass = `relative rounded-2xl p-5 sm:p-6 border transition-colors duration-300 overflow-hidden print:bg-white print:border-zinc-300 print:shadow-none ${
                isActive
                  ? 'bg-[#0b0b0f]/95 border-red-500/40 shadow-[0_18px_42px_-16px_rgba(0,0,0,0.82),0_0_22px_-12px_rgba(239,68,68,0.42)]'
                  : 'bg-[#0a0a0e]/92 border-zinc-800/85 hover:border-zinc-700/90 shadow-lg shadow-black/50'
              }`;

              const rimLight = (
                <span
                  aria-hidden="true"
                  className={`pointer-events-none absolute inset-x-0 top-0 h-px transition-opacity duration-500 print:hidden ${
                    isActive ? 'opacity-100' : 'opacity-45 group-hover/row:opacity-85'
                  }`}
                  style={{
                    background:
                      'linear-gradient(90deg, rgba(220,38,38,0.95) 0%, rgba(239,68,68,0.55) 45%, rgba(153,27,27,0.12) 100%)',
                  }}
                />
              );

              const identityPanel = (
                <div className={panelSurfaceClass}>
                  {rimLight}

                  <div className="space-y-4">
                    {/* 1. Year Line + Owner Controls */}
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-mono text-red-500 font-bold tracking-[0.16em] uppercase print:text-red-700 whitespace-nowrap">
                        <EditableText
                          value={milestone.year}
                          onChange={(v) => onUpdateMilestone(milestone.id, { year: v })}
                          isOwner={isOwner}
                          label="Year / Period"
                          placeholder="e.g. 2024 — Present"
                        />
                      </span>

                      {isOwner && (
                        <div className="flex items-center gap-1 shrink-0 print:hidden">
                          {onReorderMilestones && (
                            <>
                              <button
                                type="button"
                                disabled={index === 0}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleMoveMilestone(index, 'up');
                                }}
                                className="p-1 text-zinc-500 hover:text-white disabled:opacity-30 rounded hover:bg-zinc-900 cursor-pointer disabled:cursor-not-allowed"
                                title="Move entry up"
                              >
                                <ArrowUp className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                disabled={index === milestones.length - 1}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleMoveMilestone(index, 'down');
                                }}
                                className="p-1 text-zinc-500 hover:text-white disabled:opacity-30 rounded hover:bg-zinc-900 cursor-pointer disabled:cursor-not-allowed"
                                title="Move entry down"
                              >
                                <ArrowDown className="w-3.5 h-3.5" />
                              </button>
                            </>
                          )}
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setEditingPhotoMilestoneId(milestone.id);
                            }}
                            className="px-2 py-1 text-[10px] font-mono text-red-400 hover:text-white bg-red-950/40 hover:bg-red-900/60 border border-red-800/50 rounded-lg transition-colors flex items-center gap-1 cursor-pointer"
                            title="Upload or manage photos"
                          >
                            <Upload className="w-3 h-3" />
                            <span>
                              {photos.length > 0 ? `Photos (${photos.length})` : 'Add Photos'}
                            </span>
                          </button>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onDeleteMilestone(milestone.id);
                            }}
                            className="p-1 text-zinc-500 hover:text-red-400 rounded hover:bg-zinc-900 cursor-pointer"
                            title="Delete entry"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}
                    </div>

                    {/* 2. Role, Clickable Company, Title Below Company, Location */}
                    <div className="space-y-2">
                      <h4 className="text-xl sm:text-2xl font-display font-bold text-white leading-snug tracking-tight print:text-zinc-950">
                        <EditableText
                          value={milestone.role}
                          onChange={(v) => onUpdateMilestone(milestone.id, { role: v })}
                          isOwner={isOwner}
                          label="Role"
                          as="span"
                        />
                      </h4>

                      {/* Company Name (clickable link to website when studioUrl is set) */}
                      {(isOwner || company) && (
                        <div className="space-y-1.5">
                          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-mono">
                            <span
                              className={`inline-flex items-center gap-1.5 min-w-0 px-2.5 py-1 rounded-lg bg-gradient-to-r from-red-700/90 via-red-950/90 to-black border border-red-500/35 text-white font-semibold shadow-[0_2px_12px_-4px_rgba(220,38,38,0.5)] transition-colors ${
                                companyHref
                                  ? 'hover:from-red-600 hover:via-red-900 hover:border-red-400/65'
                                  : ''
                              }`}
                            >
                              <Building2 className="w-3.5 h-3.5 text-red-200 shrink-0" />
                              {isOwner ? (
                                <>
                                  <EditableText
                                    value={company}
                                    onChange={(v) =>
                                      onUpdateMilestone(milestone.id, {
                                        studio: v,
                                        projectTitle,
                                      })
                                    }
                                    isOwner={isOwner}
                                    label="Company Name"
                                    placeholder="Add company name"
                                    className="text-white"
                                  />
                                  {companyHref && (
                                    <a
                                      href={companyHref}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      onClick={(e) => e.stopPropagation()}
                                      title={`Open ${company || 'company website'}`}
                                      aria-label={`Open ${company || 'company website'}`}
                                      className="inline-flex items-center justify-center p-0.5 rounded text-red-200 hover:text-white transition-colors shrink-0"
                                    >
                                      <ExternalLink className="w-3 h-3" />
                                    </a>
                                  )}
                                </>
                              ) : companyHref ? (
                                <a
                                  href={companyHref}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  onClick={(e) => e.stopPropagation()}
                                  className="text-white hover:text-red-100 inline-flex items-center gap-1.5 transition-colors"
                                >
                                  <span>{company}</span>
                                  <ExternalLink className="w-3 h-3 text-red-200 shrink-0" />
                                </a>
                              ) : (
                                <span className="text-white">{company}</span>
                              )}
                            </span>

                            {(isOwner || milestone.location) && (
                              <span className="inline-flex items-center gap-1.5 text-zinc-400 print:text-zinc-700 min-w-0">
                                <MapPin className="w-3.5 h-3.5 text-zinc-500 shrink-0" />
                                <EditableText
                                  value={milestone.location || ''}
                                  onChange={(v) =>
                                    onUpdateMilestone(milestone.id, { location: v })
                                  }
                                  isOwner={isOwner}
                                  label="Location"
                                  placeholder="Add location"
                                />
                              </span>
                            )}
                          </div>

                          {/* Owner Company Website Link Input */}
                          {isOwner && (
                            <div
                              onClick={(e) => e.stopPropagation()}
                              className="flex items-center gap-2 print:hidden"
                            >
                              <div className="relative flex-1 min-w-0">
                                <Link2 className="w-3 h-3 text-zinc-500 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                                <input
                                  type="url"
                                  value={milestone.studioUrl || ''}
                                  onChange={(e) =>
                                    onUpdateMilestone(milestone.id, {
                                      studioUrl: e.target.value,
                                    })
                                  }
                                  placeholder="Paste company website link (https://...)"
                                  className="w-full pl-7 pr-2.5 py-1 bg-zinc-950/80 border border-zinc-800 rounded-md text-[11px] font-mono text-zinc-300 placeholder-zinc-600 focus:outline-none focus:border-red-500"
                                />
                              </div>
                              {companyHref && (
                                <a
                                  href={companyHref}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="p-1.5 rounded-md bg-zinc-900 border border-zinc-800 text-zinc-400 hover:text-red-400 transition-colors shrink-0"
                                  title="Open company website"
                                >
                                  <ExternalLink className="w-3 h-3" />
                                </a>
                              )}
                            </div>
                          )}

                          {/* Project Title listed BELOW company */}
                          {(isOwner || projectTitle) && (
                            <div className="text-xs font-mono text-zinc-400 pl-5">
                              <EditableText
                                value={projectTitle}
                                onChange={(v) =>
                                  onUpdateMilestone(milestone.id, {
                                    studio: company,
                                    projectTitle: v,
                                  })
                                }
                                isOwner={isOwner}
                                label="Project Title"
                                placeholder="Add project / title below company"
                              />
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              );

              const contentPanel = hasRightContent ? (
                <div className={panelSurfaceClass}>
                  {rimLight}

                  <div className="space-y-4">
                    {/* 3. Photos Gallery (ABOVE description, achievements, and tags) */}
                    {currentPhoto ? (
                      <div className="space-y-2">
                        <div
                          onClick={(e) => {
                            e.stopPropagation();
                            setActiveMilestoneId(milestone.id);
                            setLightboxState({
                              milestoneId: milestone.id,
                              index: activePhotoIdx,
                            });
                          }}
                          className={`relative w-full rounded-xl overflow-hidden bg-black border transition-colors duration-300 cursor-zoom-in group/photo ${
                            !currentPhoto.align || currentPhoto.align === 'contain'
                              ? 'flex items-center justify-center'
                              : 'aspect-[16/10]'
                          } ${
                            isActive
                              ? 'border-zinc-700/90'
                              : 'border-zinc-800/80 hover:border-zinc-700'
                          }`}
                        >
                          <img
                            src={currentPhoto.url}
                            alt={currentPhoto.caption || milestone.role}
                            loading="lazy"
                            decoding="async"
                            className={
                              !currentPhoto.align || currentPhoto.align === 'contain'
                                ? 'block w-full h-auto max-h-[70vh] object-contain transition-transform duration-500 ease-out group-hover/photo:scale-[1.01]'
                                : `w-full h-full ${getPhotoAlignClass(
                                    currentPhoto.align
                                  )} transition-transform duration-500 ease-out group-hover/photo:scale-[1.02]`
                            }
                            style={getPhotoObjectPositionStyle(currentPhoto)}
                          />

                          {/* Prev/Next Controls for multi-photo gallery */}
                          {photos.length > 1 && (
                            <>
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setActivePhotoIndexMap((prev) => ({
                                    ...prev,
                                    [milestone.id]:
                                      (activePhotoIdx - 1 + photos.length) % photos.length,
                                  }));
                                }}
                                aria-label="Previous photo"
                                className="absolute left-2.5 top-1/2 -translate-y-1/2 p-1.5 rounded-full bg-zinc-950/80 hover:bg-red-600 border border-zinc-700/80 text-white transition-colors cursor-pointer print:hidden"
                              >
                                <ChevronLeft className="w-4 h-4" />
                              </button>
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setActivePhotoIndexMap((prev) => ({
                                    ...prev,
                                    [milestone.id]: (activePhotoIdx + 1) % photos.length,
                                  }));
                                }}
                                aria-label="Next photo"
                                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 rounded-full bg-zinc-950/80 hover:bg-red-600 border border-zinc-700/80 text-white transition-colors cursor-pointer print:hidden"
                              >
                                <ChevronRight className="w-4 h-4" />
                              </button>
                              <span className="absolute bottom-2.5 left-3 px-2 py-0.5 rounded-full bg-black/80 border border-white/10 text-[10px] font-mono text-zinc-200 tabular-nums">
                                {activePhotoIdx + 1} / {photos.length}
                              </span>
                            </>
                          )}

                          {/* Bottom-right Zoom Hint */}
                          <span className="absolute bottom-2.5 right-3 p-1.5 rounded-lg bg-black/75 border border-white/15 text-white opacity-75 group-hover/photo:opacity-100 transition-opacity print:hidden">
                            <ZoomIn className="w-3.5 h-3.5" />
                          </span>
                        </div>

                        {/* Photo Caption */}
                        {currentPhoto.caption && (
                          <p className="text-[11px] font-mono text-zinc-400 px-0.5">
                            {currentPhoto.caption}
                          </p>
                        )}

                        {/* Thumbnail Strip when multiple photos exist */}
                        {photos.length > 1 && (
                          <div className="flex items-center gap-2 overflow-x-auto pb-1 print:hidden">
                            {photos.map((p, pIdx) => (
                              <button
                                key={`${p.url.slice(0, 20)}-${pIdx}`}
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setActivePhotoIndexMap((prev) => ({
                                    ...prev,
                                    [milestone.id]: pIdx,
                                  }));
                                }}
                                className={`relative shrink-0 w-16 h-11 rounded-md overflow-hidden border-2 bg-black transition-all cursor-pointer ${
                                  pIdx === activePhotoIdx
                                    ? 'border-red-500 opacity-100'
                                    : 'border-zinc-800 opacity-60 hover:opacity-100'
                                }`}
                                aria-label={`Show photo ${pIdx + 1}`}
                              >
                                <img
                                  src={p.url}
                                  alt={p.caption || `Thumbnail ${pIdx + 1}`}
                                  className={`w-full h-full ${getPhotoAlignClass(p.align)}`}
                                  style={getPhotoObjectPositionStyle(p)}
                                />
                              </button>
                            ))}
                          </div>
                        )}

                        {/* Owner Quick Action Row */}
                        {isOwner && (
                          <div className="flex items-center justify-end gap-3 text-[11px] font-mono px-0.5 print:hidden">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setEditingPhotoMilestoneId(milestone.id);
                              }}
                              className="text-red-400 hover:underline cursor-pointer"
                            >
                              Edit / Add Photos &amp; Alignment
                            </button>
                          </div>
                        )}
                      </div>
                    ) : isOwner ? (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setEditingPhotoMilestoneId(milestone.id);
                        }}
                        className="w-full py-8 rounded-xl border-2 border-dashed border-zinc-800 hover:border-red-500/60 bg-zinc-950/60 flex flex-col items-center justify-center gap-1.5 text-zinc-500 hover:text-red-400 transition-colors cursor-pointer print:hidden"
                      >
                        <Upload className="w-5 h-5" />
                        <span className="text-xs font-mono">
                          + Upload {yearLabel} Photos
                        </span>
                      </button>
                    ) : null}

                    {/* 4. Description, Key Achievements & Metrics, Tags (ALL BELOW the photos) */}
                    {(isOwner || milestone.description) && (
                      <p className="text-xs sm:text-sm text-zinc-300/90 font-light leading-relaxed print:text-zinc-800 pt-1">
                        <EditableText
                          value={milestone.description}
                          onChange={(v) => onUpdateMilestone(milestone.id, { description: v })}
                          isOwner={isOwner}
                          label="Description"
                          multiline={true}
                          as="span"
                        />
                      </p>
                    )}

                    {/* Key Achievements & Metrics (always visible) */}
                    {(milestone.achievements.length > 0 || isOwner) && (
                      <div className="space-y-2.5">
                        <div className="text-[11px] font-mono text-zinc-400 uppercase tracking-wider">
                          {isOwner ? (
                            <EditableText
                              value={
                                siteContent?.aboutTimelineAchievementsLabel ??
                                'Key Achievements & Metrics'
                              }
                              onChange={(v) =>
                                onUpdateSiteContent?.('aboutTimelineAchievementsLabel', v)
                              }
                              isOwner={isOwner}
                              label="Achievements Section Label"
                            />
                          ) : (
                            <span>
                              {siteContent?.aboutTimelineAchievementsLabel ||
                                'Key Achievements & Metrics'}{' '}
                              ({milestone.achievements.length})
                            </span>
                          )}
                        </div>

                        <div className="space-y-2 pl-3 border-l border-red-500/35">
                          <ul className="space-y-1.5">
                            {milestone.achievements.map((ach, aIdx) => (
                              <li
                                key={aIdx}
                                className="flex items-start gap-2 text-xs text-zinc-300/90 font-light leading-relaxed print:text-zinc-800"
                              >
                                <span className="w-1 h-1 rounded-full bg-red-500 mt-2 shrink-0" />
                                <div className="flex-1">
                                  <EditableText
                                    value={ach}
                                    onChange={(v) =>
                                      handleUpdateAchievement(
                                        milestone.id,
                                        aIdx,
                                        v,
                                        milestone.achievements
                                      )
                                    }
                                    isOwner={isOwner}
                                    label={`Achievement ${aIdx + 1}`}
                                    multiline={true}
                                    as="span"
                                  />
                                </div>
                                {isOwner && (
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      handleDeleteAchievement(
                                        milestone.id,
                                        aIdx,
                                        milestone.achievements
                                      );
                                    }}
                                    className="text-zinc-600 hover:text-red-400 p-0.5 cursor-pointer print:hidden"
                                    title="Delete achievement"
                                  >
                                    <X className="w-3 h-3" />
                                  </button>
                                )}
                              </li>
                            ))}
                          </ul>

                          {isOwner && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleAddAchievement(milestone.id, milestone.achievements);
                              }}
                              className="text-[11px] font-mono text-red-400 hover:underline flex items-center gap-1 pt-1 cursor-pointer print:hidden"
                            >
                              <Plus className="w-3 h-3" />
                              <span>Add Achievement Bullet</span>
                            </button>
                          )}
                        </div>
                      </div>
                    )}

                    {/* Tech Stack Tags */}
                    {(visibleTags.length > 0 || isOwner) &&
                      (isOwner ? (
                        <div className="pt-3 border-t border-zinc-800/80 flex flex-wrap items-center gap-2 text-[11px] font-mono text-zinc-300/90 print:border-zinc-300 print:text-zinc-700">
                          {visibleTags.map(({ tech, originalIdx }) => (
                            <span
                              key={`${milestone.id}-tag-${originalIdx}`}
                              onClick={(e) => e.stopPropagation()}
                              className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-zinc-900/80 border border-zinc-800/90 max-w-full min-w-0"
                            >
                              <EditableText
                                value={tech}
                                onChange={(v) => {
                                  const nextStack = milestone.techStack.map((item, idx) =>
                                    idx === originalIdx ? v : item
                                  );
                                  onUpdateMilestone(milestone.id, { techStack: nextStack });
                                }}
                                isOwner={isOwner}
                                label="Tech Tag"
                                placeholder="Tag name"
                                as="span"
                              />
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleDeleteTechTag(
                                    milestone.id,
                                    originalIdx,
                                    milestone.techStack
                                  );
                                }}
                                className="text-zinc-500 hover:text-red-400 cursor-pointer shrink-0 print:hidden"
                                title="Remove tag"
                              >
                                <X className="w-2.5 h-2.5" />
                              </button>
                            </span>
                          ))}

                          <span className="inline-flex items-center gap-1 print:hidden">
                            <input
                              type="text"
                              value={newTagDrafts[milestone.id] || ''}
                              onChange={(e) =>
                                setNewTagDrafts((prev) => ({
                                  ...prev,
                                  [milestone.id]: e.target.value,
                                }))
                              }
                              onClick={(e) => e.stopPropagation()}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                  e.preventDefault();
                                  handleAddTechTag(milestone.id, milestone.techStack);
                                }
                              }}
                              placeholder="+ Add tag"
                              className="w-24 px-2 py-0.5 rounded bg-zinc-950/80 border border-zinc-800 text-[11px] font-mono text-zinc-200 placeholder-zinc-600 focus:outline-none focus:border-red-500"
                            />
                            {(newTagDrafts[milestone.id] || '').trim() && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleAddTechTag(milestone.id, milestone.techStack);
                                }}
                                className="px-2 py-0.5 bg-red-600 hover:bg-red-500 text-white rounded text-[10px] font-mono cursor-pointer whitespace-nowrap shrink-0"
                              >
                                Add
                              </button>
                            )}
                          </span>
                        </div>
                      ) : (
                        <div className="pt-3 border-t border-zinc-800/80 overflow-hidden min-w-0 print:border-zinc-300">
                          <div className="flex flex-wrap items-center -ml-5 gap-y-1.5 text-[11px] font-mono text-zinc-300/90 print:text-zinc-700">
                            {visibleTags.map(({ tech, originalIdx }) => (
                              <span
                                key={`${milestone.id}-tag-${originalIdx}`}
                                className="relative pl-5 inline-flex items-center max-w-full min-w-0 break-words before:content-['·'] before:absolute before:left-2.5 before:-translate-x-1/2 before:text-zinc-600 before:pointer-events-none"
                              >
                                {tech.trim()}
                              </span>
                            ))}
                          </div>
                        </div>
                      ))}
                  </div>
                </div>
              ) : null;

              return (
                <div
                  key={milestone.id}
                  id={`timeline-card-${milestone.id}`}
                  ref={(el) => {
                    rowRefs.current[milestone.id] = el;
                  }}
                  onClick={() => setActiveMilestoneId(milestone.id)}
                  className="group/row relative scroll-mt-28 grid grid-cols-1 lg:grid-cols-[1fr_56px_1fr] gap-4 lg:gap-4 items-center print:grid-cols-1 print:break-inside-avoid"
                >
                  {/* Mobile / Tablet Spine Node */}
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleJumpToMilestone(milestone.id);
                    }}
                    aria-label={`Jump to ${yearLabel}: ${milestone.role}`}
                    className={`lg:hidden absolute -left-[24px] sm:-left-[28px] -translate-x-1/2 top-6 w-6 h-6 rounded-full border-2 flex items-center justify-center transition-[border-color,transform] duration-200 cursor-pointer z-20 print:hidden ${
                      isActive
                        ? 'bg-[#08080b] border-red-400 shadow-[0_0_14px_rgba(239,68,68,0.85)] scale-110'
                        : 'bg-[#08080b] border-zinc-700 hover:border-red-400'
                    }`}
                  >
                    <span
                      className={`w-2 h-2 rounded-full transition-colors ${
                        isActive ? 'bg-red-500' : 'bg-zinc-500'
                      }`}
                    />
                  </button>

                  {/* Left Slot: Year, Role, Company, Website Link, Location, Project Title */}
                  <div className="min-w-0">{identityPanel}</div>

                  {/* Desktop Center Spine Node */}
                  <div className="hidden lg:flex items-center justify-center relative z-20 print:hidden">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleJumpToMilestone(milestone.id);
                      }}
                      aria-label={`Jump to ${yearLabel}: ${milestone.role}`}
                      className={`w-7 h-7 rounded-full border flex items-center justify-center transition-[border-color,transform] duration-200 cursor-pointer ${
                        isActive
                          ? 'bg-[#050505] border-red-500 shadow-[0_0_14px_rgba(220,38,38,0.82)] scale-110'
                          : 'bg-[#050505] border-zinc-700 hover:border-red-500/80 hover:scale-105'
                      }`}
                    >
                      <span
                        className={`w-2.5 h-2.5 rounded-full transition-colors duration-300 ${
                          isActive
                            ? 'bg-red-500 shadow-[0_0_8px_rgba(239,68,68,0.95)]'
                            : 'bg-zinc-600 group-hover/row:bg-red-500'
                        }`}
                      />
                    </button>
                  </div>

                  {/* Right Slot: Photos Gallery, Description, Achievements & Tech Stack */}
                  <div className="min-w-0">{contentPanel}</div>
                </div>
              );
            })}
          </div>

          {/* Dedicated Sticky Right Year Rail (xl+) */}
          {yearNavItems.length > 1 && (
            <aside
              aria-label="Timeline year navigation"
              className="hidden xl:block min-w-0 print:hidden"
            >
              <nav className="sticky top-[40vh] flex flex-col items-end gap-5 py-2 pr-1">
                {yearNavItems.map((item) => {
                  const isSelected = Boolean(
                    activeMilestoneId && item.milestoneIds.includes(activeMilestoneId)
                  );
                  return (
                    <button
                      key={`rail-dot-${item.compactYear}`}
                      type="button"
                      onClick={() => handleJumpToMilestone(item.targetId)}
                      title={item.fullYear}
                      aria-label={`Jump to ${item.fullYear}`}
                      className="group/dot flex items-center justify-end gap-3 py-0.5 cursor-pointer focus:outline-none max-w-full"
                    >
                      <span
                        className={`flex flex-col items-end leading-tight transition-[opacity,transform] duration-200 select-none ${
                          isSelected
                            ? 'opacity-100 translate-x-0'
                            : 'opacity-55 translate-x-0 group-hover/dot:opacity-100'
                        }`}
                      >
                        <span
                          className={`text-xs font-mono font-bold tracking-[0.12em] whitespace-nowrap ${
                            isSelected ? 'text-white' : 'text-zinc-400 group-hover/dot:text-zinc-200'
                          }`}
                        >
                          {item.compactYear}
                        </span>
                      </span>

                      <span
                        className={`shrink-0 rounded-full transition-[background-color,transform] duration-200 ${
                          isSelected
                            ? 'w-3.5 h-3.5 shadow-[0_0_12px_2px_rgba(220,38,38,0.72)] ring-1 ring-red-400/50 scale-110'
                            : 'w-2.5 h-2.5 bg-zinc-600/80 group-hover/dot:bg-red-500/80 group-hover/dot:scale-125'
                        }`}
                        style={
                          isSelected
                            ? {
                                background:
                                  'radial-gradient(circle at 35% 30%, #ef4444 0%, #dc2626 58%, #991b1b 100%)',
                              }
                            : undefined
                        }
                      />
                    </button>
                  );
                })}
              </nav>
            </aside>
          )}
        </div>
      )}
    </div>
  );
};

export const CareerTimeline = React.memo(CareerTimelineInner);
