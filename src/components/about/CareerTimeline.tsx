import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  MapPin,
  Building2,
  Plus,
  Trash2,
  Upload,
  Image as ImageIcon,
  ZoomIn,
  X,
  ChevronDown,
  ChevronUp,
  ArrowUp,
  ArrowDown,
} from 'lucide-react';
import { ResumeMilestone, SiteContent } from '../../utils/portfolioStorage';
import { EditableText } from '../common/EditableText';
import { MediaUploadField } from '../common/MediaUploadField';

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

const formatChapterLabel = (index: number) =>
  `CHAPTER ${String(index + 1).padStart(2, '0')}`;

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
  const [selectedImage, setSelectedImage] = useState<{ url: string; caption?: string } | null>(null);
  const [editingPhotoMilestoneId, setEditingPhotoMilestoneId] = useState<string | null>(null);
  const [activeMilestoneId, setActiveMilestoneId] = useState<string | null>(
    milestones[0]?.id ?? null
  );
  const [expandedAchievements, setExpandedAchievements] = useState<Record<string, boolean>>({});
  const [newTagDrafts, setNewTagDrafts] = useState<Record<string, string>>({});

  const spineContainerRef = useRef<HTMLDivElement>(null);
  const beamFillRef = useRef<HTMLDivElement>(null);
  const beamTipRef = useRef<HTMLDivElement>(null);
  const rowRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const activeIdRef = useRef<string | null>(milestones[0]?.id ?? null);
  const geometryCacheRef = useRef<{
    height: number;
    centers: Array<{ id: string; center: number }>;
  }>({ height: 1, centers: [] });
  const lastBeamProgressRef = useRef<number>(-1);

  activeIdRef.current = activeMilestoneId;

  useEffect(() => {
    if (milestones.length === 0) {
      setActiveMilestoneId(null);
    } else if (!activeMilestoneId || !milestones.some((m) => m.id === activeMilestoneId)) {
      setActiveMilestoneId(milestones[0].id);
    }
  }, [milestones, activeMilestoneId]);

  // Measure spine height & row centers once on mount/resize/layout change (zero per-row layout reads during scroll)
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

  // GPU-composited scroll-linked beam (scaleY) + beacon (translate3d) with zero layout thrash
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
    const clamped = Math.max(0, Math.min(1, localFocalY / safeHeight));

    if (Math.abs(clamped - lastBeamProgressRef.current) > 0.0008) {
      lastBeamProgressRef.current = clamped;
      beam.style.transform = `translate3d(-50%, 0, 0) scaleY(${clamped.toFixed(4)})`;
      tip.style.transform = `translate3d(-50%, ${(clamped * safeHeight).toFixed(1)}px, 0)`;
    }

    // Pure arithmetic lookup using cached row offsets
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

    // Never cancel pending rAF during continuous scroll (prevents frame starvation/stutter)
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

  const handleAddNewMilestone = () => {
    const newId = `milestone-${Date.now()}`;
    const newMilestone: ResumeMilestone = {
      id: newId,
      year: `${new Date().getFullYear()} — Present`,
      role: 'Senior Game Designer & Technical Lighting',
      studio: 'Studio Name · Project Title',
      location: 'Remote / Studio',
      description:
        'Describe core gameplay loops, mechanics architecture, and level pacing systems.',
      achievements: [
        'Engineered responsive combat traversal mechanics and encounter pacing.',
        'Applied diegetic lighting to reinforce subconscious player wayfinding at 60 FPS.',
      ],
      techStack: ['Unreal Engine 5.4', 'Game Design', 'Lumen GI'],
      photoUrl:
        'https://images.unsplash.com/photo-1542751371-adc38448a05e?auto=format&fit=crop&w=1200&q=80',
      photoCaption: 'Mechanics blockout & sightline analysis pass',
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
    setExpandedAchievements((prev) => ({ ...prev, [milestoneId]: true }));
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

  const toggleAchievements = (id: string) => {
    setExpandedAchievements((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const activeIndex = Math.max(
    0,
    milestones.findIndex((m) => m.id === activeMilestoneId)
  );
  const activeBackdropPhoto = milestones[activeIndex]?.photoUrl || '';

  if (milestones.length === 0 && !isOwner) {
    return null;
  }

  return (
    <div
      id="career-timeline"
      className="relative rounded-3xl border border-zinc-800/80 bg-[#050507]/50 px-4 sm:px-8 lg:px-10 xl:px-12 py-10 sm:py-14 space-y-10 scroll-mt-20 print:border-zinc-300 print:bg-white print:p-4"
    >
      {/* Viewport-bounded Atmospheric Chapter Backdrop (lightweight gradient everywhere, soft single-viewport image wash on desktop) */}
      {activeBackdropPhoto && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 overflow-hidden rounded-[inherit] print:hidden"
        >
          <div className="hidden lg:block sticky top-0 h-[100dvh] max-h-full overflow-hidden">
            {milestones.map((m) =>
              m.photoUrl ? (
                <img
                  key={`bg-${m.id}`}
                  src={m.photoUrl}
                  alt=""
                  loading="lazy"
                  decoding="async"
                  className={`absolute inset-0 w-full h-full object-cover scale-[1.03] blur-md will-change-[opacity] transition-opacity duration-500 ${
                    m.id === activeMilestoneId ? 'opacity-[0.14]' : 'opacity-0'
                  }`}
                />
              ) : null
            )}
          </div>
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,rgba(153,27,27,0.20),transparent_62%)]" />
          <div className="absolute inset-0 bg-gradient-to-b from-[#050507]/84 via-[#050507]/62 to-[#050507]/92" />
        </div>
      )}

      {/* Lightbox Modal for Milestone Photos */}
      {selectedImage && (
        <div
          onClick={() => setSelectedImage(null)}
          className="fixed inset-0 z-50 bg-black/92 backdrop-blur-md flex items-center justify-center p-4 cursor-zoom-out animate-in fade-in duration-200 print:hidden"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative max-w-4xl w-full bg-zinc-950 border border-zinc-800 rounded-2xl overflow-hidden shadow-2xl p-2"
          >
            <button
              type="button"
              onClick={() => setSelectedImage(null)}
              className="absolute top-4 right-4 z-10 p-2 rounded-full bg-black/80 text-zinc-300 hover:text-white border border-zinc-700 hover:bg-zinc-800 transition-colors cursor-pointer"
              aria-label="Close lightbox"
            >
              <X className="w-5 h-5" />
            </button>
            <div className="relative aspect-video w-full overflow-hidden rounded-xl bg-black">
              <img
                src={selectedImage.url}
                alt={selectedImage.caption || 'Chapter capture'}
                className="w-full h-full object-contain"
              />
            </div>
            {selectedImage.caption && (
              <p className="p-4 text-xs font-mono text-zinc-400 text-center border-t border-zinc-900 mt-2">
                {selectedImage.caption}
              </p>
            )}
          </div>
        </div>
      )}

      {/* Photo Uploader Modal for Specific Milestone */}
      {editingPhotoMilestoneId && (
        <div
          onClick={() => setEditingPhotoMilestoneId(null)}
          className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-4 animate-in fade-in print:hidden"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative max-w-lg w-full bg-zinc-950 border border-zinc-800 rounded-2xl p-6 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between pb-3 border-b border-zinc-800">
              <div className="flex items-center gap-2">
                <ImageIcon className="w-4 h-4 text-red-500" />
                <h3 className="text-base font-display font-bold text-white">
                  Upload Chapter Photo / Screenshot
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setEditingPhotoMilestoneId(null)}
                className="p-1 text-zinc-400 hover:text-white rounded-lg hover:bg-zinc-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {(() => {
              const target = milestones.find((m) => m.id === editingPhotoMilestoneId);
              if (!target) return null;
              return (
                <div className="space-y-4">
                  <MediaUploadField
                    label="Chapter Screenshot or Photo"
                    value={target.photoUrl || ''}
                    onChange={(newUrl) => onUpdateMilestone(target.id, { photoUrl: newUrl })}
                    mediaType="image"
                    aspectRatio="video"
                    hint="Displayed inside the viewfinder frame opposite the chapter card."
                  />

                  <div>
                    <label className="block text-xs font-mono text-zinc-400 mb-1">
                      Photo Caption
                    </label>
                    <input
                      type="text"
                      value={target.photoCaption || ''}
                      onChange={(e) =>
                        onUpdateMilestone(target.id, { photoCaption: e.target.value })
                      }
                      placeholder="e.g. Greybox encounter blockout & sightline pass"
                      className="w-full px-3 py-2 bg-zinc-900 border border-zinc-800 rounded-lg text-xs font-mono text-zinc-200 focus:outline-none focus:border-red-500 transition-colors"
                    />
                  </div>

                  <div className="flex justify-between items-center pt-2">
                    {target.photoUrl ? (
                      <button
                        type="button"
                        onClick={() => {
                          onUpdateMilestone(target.id, { photoUrl: '', photoCaption: '' });
                          setEditingPhotoMilestoneId(null);
                        }}
                        className="px-3 py-1.5 text-xs font-mono text-red-400 hover:text-red-300 bg-red-950/40 border border-red-900/50 rounded-lg cursor-pointer"
                      >
                        Remove Photo
                      </button>
                    ) : (
                      <span />
                    )}
                    <button
                      type="button"
                      onClick={() => setEditingPhotoMilestoneId(null)}
                      className="px-4 py-2 bg-red-600 hover:bg-red-500 text-white font-medium rounded-lg text-xs font-sans transition-colors cursor-pointer"
                    >
                      Done
                    </button>
                  </div>
                </div>
              );
            })()}
          </div>
        </div>
      )}

      {/* Header & Interactive Chapter Index Scrubber */}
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
          {milestones.length > 1 && (
            <nav
              aria-label="Chapter timeline compact jump"
              className="flex xl:hidden flex-wrap items-center gap-x-4 gap-y-2 text-[11px] font-mono"
            >
              {milestones.map((m, idx) => {
                const isSelected = activeMilestoneId === m.id;
                return (
                  <button
                    key={`jump-mobile-${m.id}`}
                    type="button"
                    onClick={() => handleJumpToMilestone(m.id)}
                    className={`flex items-center gap-2 transition-colors cursor-pointer ${
                      isSelected ? 'text-white font-bold tracking-[0.14em]' : 'text-zinc-500 hover:text-zinc-300'
                    }`}
                  >
                    {isSelected && (
                      <span className="uppercase">{formatChapterLabel(idx)}</span>
                    )}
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
                <span>Add Chapter</span>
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
            No career chapters yet. Add your first timeline chapter.
          </p>
          {isOwner && (
            <button
              type="button"
              onClick={handleAddNewMilestone}
              className="px-4 py-2 bg-red-600 hover:bg-red-500 text-white font-medium rounded-xl text-xs inline-flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add First Chapter</span>
            </button>
          )}
        </div>
      ) : (
        /* Alternating Split-Spine Chapter Timeline + Dedicated Sticky Chapter Rail (xl+) */
        <div
          className={`relative z-10 ${
            milestones.length > 1
              ? 'xl:grid xl:grid-cols-[minmax(0,1fr)_152px] xl:gap-8 2xl:grid-cols-[minmax(0,1fr)_168px] 2xl:gap-10'
              : ''
          } print:block`}
        >
        <div
          ref={spineContainerRef}
          className="relative min-w-0 pl-9 sm:pl-11 lg:pl-0 space-y-12 lg:space-y-20 print:pl-0 print:space-y-6"
        >
          {/* Base Static Spine Rail (left on mobile/tablet, dead center on lg+) */}
          <div
            aria-hidden="true"
            className="absolute left-[12px] sm:left-[16px] lg:left-1/2 -translate-x-1/2 top-0 bottom-0 w-px bg-zinc-700/60 print:hidden"
          />

          {/* Scroll-Linked Emissive Crimson Spine Beam (GPU scaleY only — zero layout/paint on scroll) */}
          <div
            ref={beamFillRef}
            aria-hidden="true"
            style={{
              transform: 'translate3d(-50%, 0, 0) scaleY(0)',
              transformOrigin: 'top center',
              willChange: 'transform',
            }}
            className="absolute left-[12px] sm:left-[16px] lg:left-1/2 top-0 bottom-0 w-[2px] bg-gradient-to-b from-red-900 via-red-600 to-red-500 shadow-[0_0_10px_rgba(220,38,38,0.7)] rounded-full pointer-events-none print:hidden"
          />

          {/* Leading Crimson Beacon Tip (GPU translate3d only — zero layout/paint on scroll) */}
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
            const chapterLabel = formatChapterLabel(index);
            const hasPhoto = Boolean(milestone.photoUrl);
            const photoOnLeft = index % 2 === 0;
            const isActive = activeMilestoneId === milestone.id;
            const isAchievementsOpen = isOwner || Boolean(expandedAchievements[milestone.id]);
            const visibleTags = milestone.techStack
              .map((tech, originalIdx) => ({ tech, originalIdx }))
              .filter(({ tech }) => isOwner || Boolean(tech.trim()));

            const photoPanel = hasPhoto ? (
              <div className="space-y-2 w-full">
                <div
                  onClick={(e) => {
                    e.stopPropagation();
                    setActiveMilestoneId(milestone.id);
                    setSelectedImage({
                      url: milestone.photoUrl || '',
                      caption: milestone.photoCaption || `${chapterLabel} · ${milestone.role}`,
                    });
                  }}
                  className={`relative aspect-[16/10] w-full rounded-2xl overflow-hidden bg-zinc-950 border transition-colors duration-300 cursor-zoom-in group/photo shadow-xl ${
                    isActive
                      ? 'border-zinc-700/90 shadow-black/70'
                      : 'border-zinc-800/80 shadow-black/50 hover:border-zinc-700'
                  }`}
                >
                  <img
                    src={milestone.photoUrl}
                    alt={milestone.photoCaption || milestone.role}
                    loading="lazy"
                    decoding="async"
                    className="w-full h-full object-cover group-hover/photo:scale-[1.03] transition-transform duration-500 ease-out"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-black/25" />

                  {/* Viewfinder L-Corner Brackets */}
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute top-3.5 left-3.5 w-4 h-4 border-t border-l border-white/60 transition-colors duration-200 group-hover/photo:border-red-400"
                  />
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute top-3.5 right-3.5 w-4 h-4 border-t border-r border-white/40 opacity-0 group-hover/photo:opacity-100 transition-opacity duration-200"
                  />
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute bottom-3.5 left-3.5 w-4 h-4 border-b border-l border-white/40 opacity-0 group-hover/photo:opacity-100 transition-opacity duration-200"
                  />
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute bottom-3.5 right-3.5 w-4 h-4 border-b border-r border-white/60 transition-colors duration-200 group-hover/photo:border-red-400"
                  />

                  {/* Bottom-Left Chapter Stamp + Zoom Hint */}
                  <div className="absolute bottom-3.5 left-4 right-4 flex items-end justify-between gap-3">
                    <div>
                      <div className="text-[11px] font-mono font-bold tracking-[0.18em] uppercase text-white drop-shadow">
                        {chapterLabel}
                      </div>
                      {milestone.photoCaption && (
                        <p className="text-[11px] font-mono text-zinc-300/90 line-clamp-1 mt-0.5 max-w-[260px] drop-shadow">
                          {milestone.photoCaption}
                        </p>
                      )}
                    </div>
                    <span className="p-1.5 rounded-lg bg-black/75 border border-white/15 text-white opacity-75 group-hover/photo:opacity-100 transition-opacity shrink-0 print:hidden">
                      <ZoomIn className="w-3.5 h-3.5" />
                    </span>
                  </div>
                </div>

                {isOwner && (
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-zinc-500 px-1 print:hidden">
                    <div className="min-w-0 flex-1">
                      <EditableText
                        value={milestone.photoCaption ?? ''}
                        onChange={(v) => onUpdateMilestone(milestone.id, { photoCaption: v })}
                        isOwner={isOwner}
                        label="Photo Caption"
                        placeholder="Add photo caption"
                      />
                    </div>
                    <div className="flex items-center gap-2.5 shrink-0">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setEditingPhotoMilestoneId(milestone.id);
                        }}
                        className="text-red-400 hover:underline cursor-pointer"
                      >
                        Change
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onUpdateMilestone(milestone.id, { photoUrl: '', photoCaption: '' });
                        }}
                        className="text-zinc-500 hover:text-red-400 cursor-pointer"
                        title="Remove photo"
                      >
                        Remove
                      </button>
                    </div>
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
                className="w-full aspect-[16/10] rounded-2xl border-2 border-dashed border-zinc-800 hover:border-red-500/60 bg-zinc-950/60 flex flex-col items-center justify-center gap-2 text-zinc-500 hover:text-red-400 transition-colors cursor-pointer print:hidden"
              >
                <Upload className="w-5 h-5" />
                <span className="text-xs font-mono">+ Upload {chapterLabel} Photo</span>
              </button>
            ) : null;

            const cardPanel = (
              <div
                className={`relative rounded-2xl p-5 sm:p-7 border transition-colors duration-300 overflow-hidden print:bg-white print:border-zinc-300 print:shadow-none ${
                  isActive
                    ? 'bg-[#0b0b0f]/95 border-red-500/40 shadow-[0_18px_42px_-16px_rgba(0,0,0,0.82),0_0_22px_-12px_rgba(239,68,68,0.42)]'
                    : 'bg-[#0a0a0e]/92 border-zinc-800/85 hover:border-zinc-700/90 shadow-lg shadow-black/50'
                }`}
              >
                {/* Signature Top-Edge Crimson→White Rim Light */}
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

                <div className="space-y-4">
                  {/* Top Chapter Line + Owner Actions */}
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] font-mono min-w-0">
                      <span className="text-red-500 font-bold tracking-[0.2em] uppercase print:text-red-700 whitespace-nowrap shrink-0">
                        {chapterLabel}
                      </span>
                      {(isOwner || milestone.year) && (
                        <>
                          <span aria-hidden="true" className="text-zinc-600 shrink-0">
                            /
                          </span>
                          <span className="text-zinc-300 print:text-zinc-700 whitespace-nowrap">
                            <EditableText
                              value={milestone.year}
                              onChange={(v) => onUpdateMilestone(milestone.id, { year: v })}
                              isOwner={isOwner}
                              label="Chapter Year / Status"
                              placeholder="Add year or status"
                            />
                          </span>
                        </>
                      )}
                    </div>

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
                              title="Move chapter up"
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
                              title="Move chapter down"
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
                          title="Upload or change chapter photo"
                        >
                          <Upload className="w-3 h-3" />
                          <span>{hasPhoto ? 'Photo' : 'Add Photo'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onDeleteMilestone(milestone.id);
                          }}
                          className="p-1 text-zinc-500 hover:text-red-400 rounded hover:bg-zinc-900 cursor-pointer"
                          title="Delete chapter"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Role / Chapter Title */}
                  <div className="space-y-1.5">
                    <h4 className="text-xl sm:text-2xl font-display font-bold text-white leading-snug tracking-tight print:text-zinc-950">
                      <EditableText
                        value={milestone.role}
                        onChange={(v) => onUpdateMilestone(milestone.id, { role: v })}
                        isOwner={isOwner}
                        label="Chapter Title / Role"
                        as="span"
                      />
                    </h4>

                    {(isOwner || milestone.location || milestone.studio) && (
                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-mono">
                        {(isOwner || milestone.location) && (
                          <span className="inline-flex items-center gap-1.5 text-zinc-300/90 print:text-zinc-700 min-w-0">
                            <MapPin className="w-3.5 h-3.5 text-red-500 shrink-0" />
                            <EditableText
                              value={milestone.location || ''}
                              onChange={(v) => onUpdateMilestone(milestone.id, { location: v })}
                              isOwner={isOwner}
                              label="Location"
                              placeholder="Add location"
                            />
                          </span>
                        )}
                        {(isOwner || milestone.studio) && (
                          <span className="inline-flex items-center gap-1.5 text-zinc-400 print:text-zinc-600 min-w-0">
                            <Building2 className="w-3.5 h-3.5 text-zinc-500 shrink-0" />
                            <EditableText
                              value={milestone.studio}
                              onChange={(v) => onUpdateMilestone(milestone.id, { studio: v })}
                              isOwner={isOwner}
                              label="Studio & Project"
                              placeholder="Add studio"
                            />
                          </span>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Chapter Narrative */}
                  {(isOwner || milestone.description) && (
                    <p className="text-xs sm:text-sm text-zinc-300/90 font-light leading-relaxed print:text-zinc-800">
                      <EditableText
                        value={milestone.description}
                        onChange={(v) => onUpdateMilestone(milestone.id, { description: v })}
                        isOwner={isOwner}
                        label="Chapter Narrative"
                        multiline={true}
                        as="span"
                      />
                    </p>
                  )}

                  {/* Collapsible Key Achievements & Metrics Drawer */}
                  {(milestone.achievements.length > 0 || isOwner) && (
                    <div className="pt-1">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          toggleAchievements(milestone.id);
                        }}
                        className="text-[11px] font-mono text-zinc-400 hover:text-red-400 inline-flex items-center gap-1.5 transition-colors cursor-pointer print:hidden"
                      >
                        <span className="uppercase tracking-wider">
                          {siteContent?.aboutTimelineAchievementsLabel ||
                            'Key Achievements & Metrics'}{' '}
                          ({milestone.achievements.length})
                        </span>
                        {isAchievementsOpen ? (
                          <ChevronUp className="w-3.5 h-3.5" />
                        ) : (
                          <ChevronDown className="w-3.5 h-3.5" />
                        )}
                      </button>

                      <div
                        className={`mt-2.5 space-y-2 pl-3 border-l border-red-500/35 ${
                          isAchievementsOpen ? 'block' : 'hidden print:block'
                        }`}
                      >
                        {isOwner && (
                          <div className="text-[10px] font-mono uppercase tracking-wider text-zinc-500 mb-1">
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
                          </div>
                        )}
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

                  {/* Minimalist Dot-Separated Tech Stack Footer (no dangling trailing dots) */}
                  {(visibleTags.length > 0 || isOwner) && (
                    isOwner ? (
                      <div className="pt-4 border-t border-zinc-800/80 flex flex-wrap items-center gap-2 text-[11px] font-mono text-zinc-300/90 print:border-zinc-300 print:text-zinc-700">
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
                                handleDeleteTechTag(milestone.id, originalIdx, milestone.techStack);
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
                      <div className="pt-4 border-t border-zinc-800/80 overflow-hidden min-w-0 print:border-zinc-300">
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
                    )
                  )}
                </div>
              </div>
            );

            return (
              <div
                key={milestone.id}
                id={`timeline-card-${milestone.id}`}
                ref={(el) => {
                  rowRefs.current[milestone.id] = el;
                }}
                onClick={() => setActiveMilestoneId(milestone.id)}
                className="group/row relative scroll-mt-28 grid grid-cols-1 lg:grid-cols-[1fr_56px_1fr] gap-5 lg:gap-4 items-center print:grid-cols-1 print:break-inside-avoid"
              >
                {/* Mobile / Tablet Spine Node (dead-centered on rail at 12px / 16px) */}
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleJumpToMilestone(milestone.id);
                  }}
                  aria-label={`Jump to ${chapterLabel}: ${milestone.role}`}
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

                {/* Desktop Column 1: Photo (even index) or Card (odd index); Mobile/Tablet: consistent Photo-then-Card order */}
                <div
                  className={`min-w-0 ${
                    photoOnLeft
                      ? photoPanel
                        ? 'order-1 lg:order-none'
                        : 'hidden lg:block print:hidden'
                      : 'order-2 lg:order-none'
                  }`}
                >
                  {photoOnLeft ? photoPanel : cardPanel}
                </div>

                {/* Desktop Center Spine Node */}
                <div className="hidden lg:flex items-center justify-center relative z-20 print:hidden">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleJumpToMilestone(milestone.id);
                    }}
                    aria-label={`Jump to ${chapterLabel}: ${milestone.role}`}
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

                {/* Desktop Column 3: Card (even index) or Photo (odd index); Mobile/Tablet: consistent Photo-then-Card order */}
                <div
                  className={`min-w-0 ${
                    photoOnLeft
                      ? 'order-2 lg:order-none'
                      : photoPanel
                      ? 'order-1 lg:order-none'
                      : 'hidden lg:block print:hidden'
                  }`}
                >
                  {photoOnLeft ? cardPanel : photoPanel}
                </div>
              </div>
            );
          })}
        </div>

        {/* Dedicated Non-Overlapping Sticky Right Chapter Dot-Rail Column (xl+) */}
        {milestones.length > 1 && (
          <aside
            aria-label="Chapter timeline navigation"
            className="hidden xl:block min-w-0 print:hidden"
          >
            <nav className="sticky top-[40vh] flex flex-col items-end gap-5 py-2 pr-1">
              {milestones.map((m, idx) => {
                const isSelected = activeMilestoneId === m.id;
                const label = formatChapterLabel(idx);
                return (
                  <button
                    key={`rail-dot-${m.id}`}
                    type="button"
                    onClick={() => handleJumpToMilestone(m.id)}
                    title={m.year ? `${label} · ${m.year}` : label}
                    aria-label={`Jump to ${label}${m.year ? ` (${m.year})` : ''}`}
                    className="group/dot flex items-center justify-end gap-3 py-0.5 cursor-pointer focus:outline-none max-w-full"
                  >
                    <span
                      className={`flex flex-col items-end leading-tight transition-[opacity,transform] duration-200 select-none ${
                        isSelected
                          ? 'opacity-100 translate-x-0'
                          : 'opacity-0 translate-x-1.5 group-hover/dot:opacity-100 group-hover/dot:translate-x-0'
                      }`}
                    >
                      <span
                        className={`text-[11px] font-display font-extrabold tracking-[0.18em] uppercase whitespace-nowrap ${
                          isSelected ? 'text-white' : 'text-zinc-300/90'
                        }`}
                      >
                        {label}
                      </span>
                      {m.year && (
                        <span className="text-[10px] font-mono font-normal tracking-wider text-zinc-400 whitespace-nowrap mt-0.5 hidden group-hover/dot:block">
                          {m.year}
                        </span>
                      )}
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
