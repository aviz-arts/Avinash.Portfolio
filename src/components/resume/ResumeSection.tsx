import React, { useMemo, useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import {
  Download,
  Printer,
  FileText,
  Sparkles,
  Plus,
  Trash2,
  Upload,
  CheckCircle2,
  Eye,
  X,
  Loader2,
  AlertCircle,
} from 'lucide-react';
import {
  OwnerProfile,
  StoredResumePdf,
  SiteContent,
  CustomSection,
  StatCardItem,
  ResumeSkillItem,
  ResumeEducationItem,
  LevelDesignCardItem,
  resolveResumeBenchmarks,
  resolveResumeSkills,
  resolveResumeEducation,
  resolveLevelCards,
  resolveSoftwareItems,
} from '../../utils/portfolioStorage';
import {
  getBalancedContainerClass,
  getBalancedItemSpanClass,
} from '../../utils/layoutHelpers';
import {
  reconcileTabSectionOrder,
  moveSectionInOrder,
  moveSectionToPosition,
  nudgeSectionInOrder,
  getSectionLabel,
  parseCustomSectionBlockId,
} from '../../utils/sectionLayout';
import { EditableText } from '../common/EditableText';
import { CustomSectionCard } from '../portfolio/CustomSectionRenderer';
import { SectionReorderWrapper, useTabSectionDrag } from '../owner/SectionReorderWrapper';
import {
  RenderedPdfDocument,
  RenderedPdfPage,
  renderUploadedResumePages,
} from '../../utils/pdfPageRenderer';

function waitForImagesDecoded(pages: RenderedPdfPage[]): Promise<void> {
  if (typeof Image === 'undefined' || pages.length === 0) {
    return Promise.resolve();
  }
  return Promise.all(
    pages.map(
      (page) =>
        new Promise<void>((resolve) => {
          const img = new Image();
          img.onload = () => {
            if (typeof img.decode === 'function') {
              img.decode().catch(() => {}).finally(resolve);
            } else {
              resolve();
            }
          };
          img.onerror = () => resolve();
          img.src = page.url;
        })
    )
  ).then(() => undefined);
}

interface ResumeSectionProps {
  profile: OwnerProfile;
  resumePdf: StoredResumePdf | null;
  onDownloadResume: () => void;
  onOpenResumeUploader: () => void;
  isOwner?: boolean;
  siteContent?: SiteContent;
  onUpdateSiteContent?: (key: keyof SiteContent, value: any) => void;
  customSections?: CustomSection[];
  onUpdateCustomSection?: (id: string, updated: Partial<CustomSection>) => void;
  onDeleteCustomSection?: (id: string) => void;
  onAddSectionClick?: (tab: 'home' | 'work' | 'about' | 'resume' | 'contact') => void;
  onEditSectionClick?: (section: CustomSection) => void;
}

export const ResumeSection: React.FC<ResumeSectionProps> = ({
  profile,
  resumePdf,
  onDownloadResume,
  onOpenResumeUploader,
  isOwner = false,
  siteContent,
  onUpdateSiteContent,
  customSections = [],
  onUpdateCustomSection,
  onDeleteCustomSection,
  onAddSectionClick,
  onEditSectionClick,
}) => {
  const [isPreparingPrint, setIsPreparingPrint] = useState(false);
  const [printError, setPrintError] = useState<string | null>(null);
  const [renderedPdfDoc, setRenderedPdfDoc] = useState<RenderedPdfDocument | null>(null);
  const [isPreviewModalOpen, setIsPreviewModalOpen] = useState(false);
  const [newCompetencyDraft, setNewCompetencyDraft] = useState('');
  const [newSoftwareDraft, setNewSoftwareDraft] = useState('');
  const renderPromiseRef = useRef<Promise<RenderedPdfDocument> | null>(null);
  const currentDocRef = useRef<RenderedPdfDocument | null>(null);

  // Pre-render the uploaded PDF pages in the background so Print PDF & Cmd+P print the uploaded resume immediately
  useEffect(() => {
    let cancelled = false;
    setPrintError(null);
    setIsPreviewModalOpen(false);
    document.documentElement.classList.remove('printing-uploaded-resume');

    if (currentDocRef.current) {
      currentDocRef.current.revokeAll();
      currentDocRef.current = null;
    }
    setRenderedPdfDoc(null);

    const sourceUrl = resumePdf?.dataUrl?.trim();
    if (!sourceUrl) {
      renderPromiseRef.current = null;
      return;
    }

    const promise = renderUploadedResumePages(sourceUrl);
    renderPromiseRef.current = promise;

    promise
      .then(async (doc) => {
        await waitForImagesDecoded(doc.pages);
        if (cancelled) {
          doc.revokeAll();
          return;
        }
        currentDocRef.current = doc;
        setRenderedPdfDoc(doc);
      })
      .catch(() => {
        // Defer error message until the user explicitly requests Print or Preview
      });

    return () => {
      cancelled = true;
      document.documentElement.classList.remove('printing-uploaded-resume');
      if (currentDocRef.current) {
        currentDocRef.current.revokeAll();
        currentDocRef.current = null;
      }
    };
  }, [resumePdf?.dataUrl]);

  // Also ensure browser Cmd+P / Ctrl+P while on Resume tab prints the uploaded PDF when ready
  useEffect(() => {
    if (!resumePdf?.dataUrl || !renderedPdfDoc) return;

    const handleBeforePrint = () => {
      document.documentElement.classList.add('printing-uploaded-resume');
    };
    const handleAfterPrint = () => {
      document.documentElement.classList.remove('printing-uploaded-resume');
    };

    window.addEventListener('beforeprint', handleBeforePrint);
    window.addEventListener('afterprint', handleAfterPrint);
    return () => {
      window.removeEventListener('beforeprint', handleBeforePrint);
      window.removeEventListener('afterprint', handleAfterPrint);
      document.documentElement.classList.remove('printing-uploaded-resume');
    };
  }, [resumePdf?.dataUrl, renderedPdfDoc]);

  const benchmarks = resolveResumeBenchmarks(siteContent);
  const skills = resolveResumeSkills(siteContent);
  const educationList = resolveResumeEducation(siteContent);
  const levelCards = resolveLevelCards(siteContent);
  const softwareItems = resolveSoftwareItems(siteContent);

  const showBenchmarks =
    siteContent?.resumeShowBenchmarks !== false && (benchmarks.length > 0 || isOwner);
  const showExecutiveProfile = siteContent?.resumeShowExecutiveProfile !== false;
  const showSkills =
    siteContent?.resumeShowSkills !== false && (skills.length > 0 || isOwner);
  const showEducation =
    siteContent?.resumeShowEducation !== false && (educationList.length > 0 || isOwner);
  const showCoreCompetency = siteContent?.workShowLevelDesign !== false;

  const fullOrder = useMemo(
    () => reconcileTabSectionOrder('resume', siteContent?.tabSectionOrders?.resume, customSections),
    [siteContent?.tabSectionOrders?.resume, customSections]
  );

  const customSectionMap = useMemo(
    () => new Map(customSections.filter((s) => s.tab === 'resume').map((s) => [s.id, s])),
    [customSections]
  );

  const visibleOrder = useMemo(
    () =>
      fullOrder.filter((blockId) => {
        if (blockId === 'resume:header') return true;
        if (blockId === 'resume:benchmarks') return showBenchmarks;
        if (blockId === 'resume:executive') return showExecutiveProfile;
        if (blockId === 'resume:skills') return showSkills;
        if (blockId === 'resume:education') return showEducation;
        if (blockId === 'resume:competency') return showCoreCompetency;
        const cid = parseCustomSectionBlockId(blockId);
        if (cid) {
          const sec = customSectionMap.get(cid);
          return Boolean(sec && sec.visible !== false);
        }
        return false;
      }),
    [
      fullOrder,
      showBenchmarks,
      showExecutiveProfile,
      showSkills,
      showEducation,
      showCoreCompetency,
      customSectionMap,
    ]
  );

  const commitOrder = (nextOrder: string[]) => {
    if (!onUpdateSiteContent) return;
    onUpdateSiteContent('tabSectionOrders', {
      ...(siteContent?.tabSectionOrders || {}),
      resume: nextOrder,
    });
  };

  const drag = useTabSectionDrag((sourceId, targetId, placement) => {
    commitOrder(moveSectionInOrder(fullOrder, sourceId, targetId, placement));
  });

  const ensureRenderedDocument = async (): Promise<RenderedPdfDocument> => {
    if (currentDocRef.current && currentDocRef.current.pages.length > 0) {
      return currentDocRef.current;
    }
    if (!resumePdf?.dataUrl) {
      throw new Error('No uploaded resume PDF found.');
    }

    let doc: RenderedPdfDocument;
    if (renderPromiseRef.current) {
      try {
        doc = await renderPromiseRef.current;
      } catch {
        const fresh = renderUploadedResumePages(resumePdf.dataUrl);
        renderPromiseRef.current = fresh;
        doc = await fresh;
      }
    } else {
      const fresh = renderUploadedResumePages(resumePdf.dataUrl);
      renderPromiseRef.current = fresh;
      doc = await fresh;
    }

    await waitForImagesDecoded(doc.pages);
    if (currentDocRef.current && currentDocRef.current !== doc) {
      currentDocRef.current.revokeAll();
    }
    currentDocRef.current = doc;
    setRenderedPdfDoc(doc);
    return doc;
  };

  const handleOpenPdfPreview = async () => {
    if (!resumePdf?.dataUrl) return;
    setPrintError(null);
    setIsPreparingPrint(true);
    try {
      await ensureRenderedDocument();
      setIsPreviewModalOpen(true);
    } catch (err) {
      setPrintError(
        err instanceof Error ? err.message : 'Unable to load the uploaded PDF resume.'
      );
    } finally {
      setIsPreparingPrint(false);
    }
  };

  const handlePrint = async () => {
    setPrintError(null);

    if (resumePdf && resumePdf.dataUrl) {
      if (isPreparingPrint) return;
      setIsPreparingPrint(true);
      try {
        await ensureRenderedDocument();
        // Wait two animation frames so the React portal renders all decoded PDF page <img> elements
        await new Promise<void>((resolve) =>
          requestAnimationFrame(() => requestAnimationFrame(() => resolve()))
        );

        const cleanupAfterPrint = () => {
          document.documentElement.classList.remove('printing-uploaded-resume');
          window.removeEventListener('afterprint', cleanupAfterPrint);
          window.removeEventListener('pointerdown', cleanupAfterPrint);
        };
        window.addEventListener('afterprint', cleanupAfterPrint, { once: true });
        window.setTimeout(() => {
          window.addEventListener('pointerdown', cleanupAfterPrint, { once: true });
        }, 400);

        document.documentElement.classList.add('printing-uploaded-resume');
        window.print();
      } catch (err) {
        document.documentElement.classList.remove('printing-uploaded-resume');
        setPrintError(
          err instanceof Error
            ? err.message
            : 'Could not prepare uploaded resume PDF for printing.'
        );
      } finally {
        setIsPreparingPrint(false);
      }
      return;
    }

    document.documentElement.classList.remove('printing-uploaded-resume');
    window.print();
  };

  const handlePrintPageSummary = () => {
    document.documentElement.classList.remove('printing-uploaded-resume');
    window.print();
  };

  // Benchmark CRUD
  const handleAddBenchmark = () => {
    const next: StatCardItem[] = [
      ...benchmarks,
      {
        id: `bench-${Date.now()}`,
        value: 'UE5.4',
        label: 'Custom Benchmark Metric',
      },
    ];
    onUpdateSiteContent?.('resumeBenchmarks', next);
  };

  const handleUpdateBenchmark = (id: string, patch: Partial<StatCardItem>) => {
    const next = benchmarks.map((b) => (b.id === id ? { ...b, ...patch } : b));
    onUpdateSiteContent?.('resumeBenchmarks', next);
  };

  const handleDeleteBenchmark = (id: string) => {
    const next = benchmarks.filter((b) => b.id !== id);
    onUpdateSiteContent?.('resumeBenchmarks', next);
  };

  // Skills CRUD
  const handleAddSkill = () => {
    const next: ResumeSkillItem[] = [
      ...skills,
      {
        id: `rskill-${Date.now()}`,
        category: 'New Technical Area',
        items: 'Systems Architecture, Blueprints, Unreal Engine 5.4 Tools',
      },
    ];
    onUpdateSiteContent?.('resumeSkills', next);
  };

  const handleUpdateSkill = (id: string, patch: Partial<ResumeSkillItem>) => {
    const next = skills.map((s) => (s.id === id ? { ...s, ...patch } : s));
    onUpdateSiteContent?.('resumeSkills', next);
  };

  const handleDeleteSkill = (id: string) => {
    const next = skills.filter((s) => s.id !== id);
    onUpdateSiteContent?.('resumeSkills', next);
  };

  // Education CRUD
  const handleAddEducation = () => {
    const next: ResumeEducationItem[] = [
      ...educationList,
      {
        id: `redu-${Date.now()}`,
        degree: 'Certification or Academic Credential',
        details: 'Institution · Specialization',
        badge: 'Unreal Engine 5',
      },
    ];
    onUpdateSiteContent?.('resumeEducation', next);
  };

  const handleUpdateEducation = (id: string, patch: Partial<ResumeEducationItem>) => {
    const next = educationList.map((e) => (e.id === id ? { ...e, ...patch } : e));
    onUpdateSiteContent?.('resumeEducation', next);
  };

  const handleDeleteEducation = (id: string) => {
    const next = educationList.filter((e) => e.id !== id);
    onUpdateSiteContent?.('resumeEducation', next);
  };

  const renderResumeBlock = (blockId: string): React.ReactNode => {
    if (blockId === 'resume:header') {
      return (
        <div className="space-y-4">
          {/* Top Action Bar & Header Banner */}
          <div className="p-5 sm:p-8 bg-zinc-950/95 border border-zinc-800 rounded-3xl shadow-2xl flex flex-col md:flex-row md:items-center justify-between gap-6 print:border-zinc-300 print:border-b print:border-t-0 print:border-x-0 print:rounded-none print:bg-white print:p-0 print:pb-4 print:shadow-none">
            <div className="space-y-2 min-w-0">
              {((siteContent?.resumeHeaderKicker ?? 'OFFICIAL CURRICULUM VITAE') || isOwner) && (
                <div className="flex items-center gap-2 text-xs font-mono text-red-500 print:text-red-700 uppercase tracking-widest font-semibold">
                  <FileText className="w-4 h-4 shrink-0" />
                  <EditableText
                    value={siteContent?.resumeHeaderKicker ?? 'OFFICIAL CURRICULUM VITAE'}
                    onChange={(v) => onUpdateSiteContent?.('resumeHeaderKicker', v)}
                    isOwner={isOwner}
                    label="Resume Kicker"
                    as="span"
                  />
                </div>
              )}

              <h1 className="text-3xl sm:text-4xl font-display font-black text-white print:text-zinc-950 tracking-tight">
                <EditableText
                  value={siteContent?.resumeHeaderHeadline ?? `${profile.name} — Resume`}
                  onChange={(v) => onUpdateSiteContent?.('resumeHeaderHeadline', v)}
                  isOwner={isOwner}
                  label="Resume Headline"
                  as="span"
                />
              </h1>

              {(() => {
                const roleVal = siteContent?.resumeHeaderRole ?? profile.title;
                const engineVal =
                  siteContent?.resumeHeaderEngine ?? 'Unreal Engine 5.4 · C++ & Blueprints';
                const availabilityVal =
                  siteContent?.resumeHeaderAvailability ?? 'Available for Lead & Senior Roles';
                const metaItems = [
                  {
                    key: 'resumeHeaderRole' as const,
                    value: roleVal,
                    label: 'Resume Role',
                    className: 'text-red-400 print:text-red-700 font-semibold',
                  },
                  {
                    key: 'resumeHeaderEngine' as const,
                    value: engineVal,
                    label: 'Resume Engine & Tools',
                    className: '',
                  },
                  {
                    key: 'resumeHeaderAvailability' as const,
                    value: availabilityVal,
                    label: 'Resume Availability',
                    className: '',
                  },
                ].filter((item) => isOwner || Boolean(item.value));

                if (metaItems.length === 0) return null;

                return (
                  <div className="text-xs font-mono text-zinc-400 print:text-zinc-600 flex flex-wrap items-center gap-x-2.5 gap-y-1">
                    {metaItems.map((item, idx) => (
                      <React.Fragment key={item.key}>
                        {idx > 0 && (
                          <span aria-hidden="true" className="text-zinc-600 print:text-zinc-400 shrink-0">
                            ·
                          </span>
                        )}
                        <span className={`${item.className} min-w-0`}>
                          <EditableText
                            value={item.value}
                            onChange={(v) => onUpdateSiteContent?.(item.key, v)}
                            isOwner={isOwner}
                            label={item.label}
                            as="span"
                          />
                        </span>
                      </React.Fragment>
                    ))}
                  </div>
                );
              })()}
            </div>

            {/* Action Buttons */}
            <div className="flex flex-wrap items-center gap-3 shrink-0 print:hidden">
              <button
                onClick={onDownloadResume}
                className="px-5 py-3 bg-red-600 hover:bg-red-500 text-white font-medium rounded-xl text-xs flex items-center gap-2 transition-all shadow-lg shadow-red-600/30 cursor-pointer font-sans whitespace-nowrap"
                title="Download official PDF resume"
              >
                <Download className="w-4 h-4" />
                <span>Download PDF</span>
              </button>

              <button
                type="button"
                onClick={handlePrint}
                disabled={isPreparingPrint}
                className="px-4 py-3 bg-zinc-900 hover:bg-zinc-800 disabled:opacity-60 text-zinc-300 hover:text-white border border-zinc-700/80 rounded-xl text-xs font-mono transition-colors flex items-center gap-2 cursor-pointer whitespace-nowrap"
                title={
                  resumePdf
                    ? `Print uploaded PDF (${resumePdf.filename})`
                    : 'Print or save as browser PDF'
                }
              >
                {isPreparingPrint ? (
                  <Loader2 className="w-4 h-4 text-red-400 animate-spin" />
                ) : (
                  <Printer className="w-4 h-4 text-zinc-400" />
                )}
                <span>
                  {isPreparingPrint ? 'Preparing PDF...' : resumePdf ? 'Print PDF' : 'Print'}
                </span>
              </button>

              {isOwner && (
                <button
                  onClick={onOpenResumeUploader}
                  className="px-3.5 py-3 bg-red-950/50 hover:bg-red-900/60 text-red-300 border border-red-800/60 rounded-xl text-xs font-mono transition-colors flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                  title="Upload or replace your custom PDF resume file"
                >
                  <Upload className="w-3.5 h-3.5 text-red-400" />
                  <span>{resumePdf ? 'Replace PDF' : 'Upload PDF'}</span>
                </button>
              )}
            </div>
          </div>

          {printError && (
            <div className="p-3.5 bg-red-950/40 border border-red-800/60 rounded-2xl flex flex-wrap items-center justify-between gap-3 text-xs font-mono text-red-200 print:hidden">
              <div className="flex items-center gap-2">
                <AlertCircle className="w-4 h-4 text-red-400 shrink-0" />
                <span>{printError}</span>
              </div>
              <div className="flex items-center gap-2">
                {resumePdf && (
                  <button
                    type="button"
                    onClick={onDownloadResume}
                    className="px-2.5 py-1 bg-zinc-900 hover:bg-zinc-800 text-zinc-200 border border-zinc-700 rounded-lg cursor-pointer whitespace-nowrap"
                  >
                    Download PDF
                  </button>
                )}
                <button
                  type="button"
                  onClick={handlePrintPageSummary}
                  className="px-2.5 py-1 bg-zinc-900 hover:bg-zinc-800 text-zinc-300 border border-zinc-700 rounded-lg cursor-pointer whitespace-nowrap"
                >
                  Print Page Summary
                </button>
              </div>
            </div>
          )}

          {/* Status notice if custom resume PDF is uploaded (Owner Mode only) */}
          {isOwner && resumePdf && (
            <div className="p-3.5 bg-zinc-900/60 border border-zinc-800 rounded-2xl flex flex-wrap items-center justify-between gap-3 text-xs font-mono text-zinc-300 print:hidden">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-red-500 shrink-0" />
                <span>
                  Active Custom PDF: <strong className="text-white">{resumePdf.filename}</strong>
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => handleOpenPdfPreview()}
                  disabled={isPreparingPrint}
                  className="text-zinc-300 hover:text-white flex items-center gap-1 cursor-pointer whitespace-nowrap"
                >
                  <Eye className="w-3.5 h-3.5 text-red-400" />
                  <span>Preview PDF</span>
                </button>
                <span className="text-zinc-700">·</span>
                <button
                  type="button"
                  onClick={onDownloadResume}
                  className="text-red-400 hover:underline flex items-center gap-1 cursor-pointer whitespace-nowrap"
                >
                  <span>Download Attached File</span>
                  <Download className="w-3 h-3" />
                </button>
              </div>
            </div>
          )}
        </div>
      );
    }

    if (blockId === 'resume:benchmarks') {
      return (
        <div className="space-y-3 print:break-inside-avoid">
          {isOwner && (
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono print:hidden">
              <span className="text-[11px] uppercase tracking-wider text-red-400 font-semibold flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5" />
                <span>Production Benchmarks ({benchmarks.length})</span>
              </span>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={handleAddBenchmark}
                  className="px-2.5 py-1 bg-red-600 hover:bg-red-500 text-white rounded-lg flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Plus className="w-3.5 h-3.5 shrink-0" />
                  <span>+ Add Benchmark</span>
                </button>
                <button
                  type="button"
                  onClick={() => onUpdateSiteContent?.('resumeShowBenchmarks', false)}
                  className="px-2.5 py-1 text-[11px] font-mono text-zinc-400 hover:text-red-400 bg-zinc-900/90 hover:bg-zinc-800 border border-zinc-800 hover:border-red-500/40 rounded-lg transition-colors flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0"
                  title="Remove this Benchmarks section"
                >
                  <Trash2 className="w-3.5 h-3.5 shrink-0" />
                  <span>Remove Section</span>
                </button>
              </div>
            </div>
          )}

          {benchmarks.length > 0 && (
            <div className={getBalancedContainerClass(benchmarks.length, 'stats')}>
              {benchmarks.map((item, idx) => (
                <div
                  key={item.id}
                  className={`${getBalancedItemSpanClass(idx, benchmarks.length, 'stats')} group relative p-5 bg-zinc-950/80 border border-zinc-800 rounded-2xl space-y-1 print:bg-zinc-50 print:border-zinc-300 print:p-3.5 print:rounded-xl`}
                >
                  {isOwner && (
                    <button
                      type="button"
                      onClick={() => handleDeleteBenchmark(item.id)}
                      className="absolute top-2.5 right-2.5 p-1 text-zinc-500 hover:text-red-400 bg-zinc-900 rounded border border-zinc-800 opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer print:hidden"
                      title="Remove benchmark card"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  )}

                  <div
                    className={`text-2xl font-display font-extrabold ${
                      idx % 2 === 0
                        ? 'text-red-500 print:text-red-700'
                        : 'text-white print:text-zinc-950'
                    }`}
                  >
                    <EditableText
                      value={item.value}
                      onChange={(v) => handleUpdateBenchmark(item.id, { value: v })}
                      isOwner={isOwner}
                      label="Benchmark Value"
                      as="span"
                    />
                  </div>
                  <div className="text-xs font-mono text-zinc-500 print:text-zinc-600">
                    <EditableText
                      value={item.label}
                      onChange={(v) => handleUpdateBenchmark(item.id, { label: v })}
                      isOwner={isOwner}
                      label="Benchmark Label"
                      as="span"
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      );
    }

    if (blockId === 'resume:executive') {
      return (
        <div className="relative bg-zinc-950/80 border border-zinc-800 rounded-3xl p-5 sm:p-8 space-y-3 print:bg-white print:border-zinc-300 print:p-5 print:rounded-xl print:break-inside-avoid">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="text-xs font-mono uppercase tracking-widest text-red-500 print:text-red-700 font-semibold">
              <EditableText
                value={siteContent?.resumeExecutiveKicker ?? 'EXECUTIVE DESIGN PROFILE'}
                onChange={(v) => onUpdateSiteContent?.('resumeExecutiveKicker', v)}
                isOwner={isOwner}
                label="Executive Kicker"
              />
            </div>

            {isOwner && (
              <button
                type="button"
                onClick={() => onUpdateSiteContent?.('resumeShowExecutiveProfile', false)}
                className="px-2.5 py-1 text-[11px] font-mono text-zinc-400 hover:text-red-400 bg-zinc-900/90 hover:bg-zinc-800 border border-zinc-800 hover:border-red-500/40 rounded-lg transition-colors flex items-center gap-1 cursor-pointer print:hidden whitespace-nowrap shrink-0"
                title="Remove Executive Profile section"
              >
                <Trash2 className="w-3.5 h-3.5 shrink-0" />
                <span>Remove Section</span>
              </button>
            )}
          </div>

          <p className="text-sm sm:text-base text-zinc-300 print:text-zinc-800 font-light leading-relaxed text-justify">
            <EditableText
              value={
                siteContent?.resumeExecutiveText ??
                profile.leadCopy ??
                'Professional Game Designer specializing in core gameplay loops, mechanics, player pacing, and level architecture — powered by a lifelong hobby and passion as a Lighting Artist.'
              }
              onChange={(v) => onUpdateSiteContent?.('resumeExecutiveText', v)}
              isOwner={isOwner}
              label="Executive Narrative"
              multiline={true}
              as="span"
            />
          </p>
        </div>
      );
    }

    if (blockId === 'resume:skills') {
      return (
        <div className="p-6 sm:p-8 bg-zinc-950/80 border border-zinc-800 rounded-3xl space-y-6 print:bg-white print:border-zinc-300 print:p-5 print:rounded-xl print:break-inside-avoid">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="text-xs font-mono uppercase tracking-widest text-red-500 print:text-red-700 font-semibold">
              <EditableText
                value={siteContent?.resumeSkillsHeading ?? 'TECHNICAL MATRIX & PROFICIENCIES'}
                onChange={(v) => onUpdateSiteContent?.('resumeSkillsHeading', v)}
                isOwner={isOwner}
                label="Technical Matrix Heading"
                as="span"
              />
            </div>

            {isOwner && (
              <div className="flex items-center gap-2 text-xs font-mono print:hidden">
                <button
                  type="button"
                  onClick={handleAddSkill}
                  className="px-2.5 py-1 bg-red-600 hover:bg-red-500 text-white rounded-lg flex items-center gap-1 transition-colors cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>+ Add Proficiency</span>
                </button>
                <button
                  type="button"
                  onClick={() => onUpdateSiteContent?.('resumeShowSkills', false)}
                  className="px-2.5 py-1 bg-zinc-900 hover:bg-zinc-800 text-zinc-400 hover:text-red-400 border border-zinc-800 rounded-lg flex items-center gap-1 transition-colors cursor-pointer"
                  title="Remove Technical Matrix section"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Remove Section</span>
                </button>
              </div>
            )}
          </div>

          {skills.length > 0 && (
            <div className={`${getBalancedContainerClass(skills.length, 'split')} text-xs`}>
              {skills.map((skill, idx) => (
                <div
                  key={skill.id}
                  className={`${getBalancedItemSpanClass(idx, skills.length, 'split')} group relative p-4 bg-zinc-900/50 border border-zinc-800/80 rounded-2xl space-y-1.5 print:bg-zinc-50 print:border-zinc-300 print:rounded-xl`}
                >
                  {isOwner && (
                    <button
                      type="button"
                      onClick={() => handleDeleteSkill(skill.id)}
                      className="absolute top-3 right-3 p-1 text-zinc-500 hover:text-red-400 bg-zinc-950 rounded border border-zinc-800 opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer print:hidden"
                      title="Remove skill block"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  )}

                  <div className="font-mono font-bold text-white print:text-zinc-950 pr-6">
                    <EditableText
                      value={skill.category}
                      onChange={(v) => handleUpdateSkill(skill.id, { category: v })}
                      isOwner={isOwner}
                      label="Skill Category"
                      as="span"
                    />
                  </div>
                  <div className="text-zinc-400 print:text-zinc-700 font-light leading-relaxed">
                    <EditableText
                      value={skill.items}
                      onChange={(v) => handleUpdateSkill(skill.id, { items: v })}
                      isOwner={isOwner}
                      label="Skill Details"
                      multiline={true}
                      as="span"
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      );
    }

    if (blockId === 'resume:education') {
      return (
        <div className="p-6 sm:p-8 bg-zinc-950/80 border border-zinc-800 rounded-3xl space-y-4 print:bg-white print:border-zinc-300 print:p-5 print:rounded-xl print:break-inside-avoid">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="text-xs font-mono uppercase tracking-widest text-red-500 print:text-red-700 font-semibold">
              <EditableText
                value={siteContent?.resumeEducationHeading ?? 'EDUCATION & ACCREDITATIONS'}
                onChange={(v) => onUpdateSiteContent?.('resumeEducationHeading', v)}
                isOwner={isOwner}
                label="Education Heading"
                as="span"
              />
            </div>

            {isOwner && (
              <div className="flex items-center gap-2 text-xs font-mono print:hidden">
                <button
                  type="button"
                  onClick={handleAddEducation}
                  className="px-2.5 py-1 bg-red-600 hover:bg-red-500 text-white rounded-lg flex items-center gap-1 transition-colors cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>+ Add Credential</span>
                </button>
                <button
                  type="button"
                  onClick={() => onUpdateSiteContent?.('resumeShowEducation', false)}
                  className="px-2.5 py-1 bg-zinc-900 hover:bg-zinc-800 text-zinc-400 hover:text-red-400 border border-zinc-800 rounded-lg flex items-center gap-1 transition-colors cursor-pointer"
                  title="Remove Education section"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Remove Section</span>
                </button>
              </div>
            )}
          </div>

          <div className="space-y-4">
            {educationList.map((edu) => (
              <div
                key={edu.id}
                className="group relative flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs pt-2 first:pt-0 border-t border-zinc-900 first:border-t-0 print:border-zinc-200"
              >
                <div>
                  <div className="font-semibold text-white print:text-zinc-950 font-display text-sm">
                    <EditableText
                      value={edu.degree}
                      onChange={(v) => handleUpdateEducation(edu.id, { degree: v })}
                      isOwner={isOwner}
                      label="Degree / Certification"
                      as="span"
                    />
                  </div>
                  <div className="text-zinc-400 print:text-zinc-600 font-mono mt-0.5">
                    <EditableText
                      value={edu.details}
                      onChange={(v) => handleUpdateEducation(edu.id, { details: v })}
                      isOwner={isOwner}
                      label="Institution / Honors"
                      as="span"
                    />
                  </div>
                </div>

                <div className="flex items-center gap-2 self-start sm:self-auto shrink-0">
                  <span className="px-3 py-1 bg-zinc-900 border border-zinc-800 rounded-xl font-mono text-[11px] text-red-400 print:bg-zinc-100 print:border-zinc-300 print:text-red-700 whitespace-nowrap">
                    <EditableText
                      value={edu.badge}
                      onChange={(v) => handleUpdateEducation(edu.id, { badge: v })}
                      isOwner={isOwner}
                      label="Credential Badge"
                      as="span"
                    />
                  </span>

                  {isOwner && (
                    <button
                      type="button"
                      onClick={() => handleDeleteEducation(edu.id)}
                      className="p-1.5 text-zinc-500 hover:text-red-400 bg-zinc-900 border border-zinc-800 rounded-lg opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer print:hidden"
                      title="Remove credential"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      );
    }

    if (blockId === 'resume:competency') {
      return (
        <section
          id="level-design"
          className="p-6 sm:p-8 bg-zinc-950/80 border border-zinc-800 rounded-3xl space-y-5 print:bg-white print:border-zinc-300 print:p-5 print:rounded-xl print:break-inside-avoid"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-zinc-800/80 print:border-zinc-300">
            <div className="text-xs font-mono text-red-500 print:text-red-700 uppercase tracking-wider">
              <EditableText
                value={siteContent?.levelKicker ?? 'Profession · Game Design | Passion · Lighting'}
                onChange={(v) => onUpdateSiteContent?.('levelKicker', v)}
                isOwner={isOwner}
                label="Core Competency Kicker"
              />
            </div>

            {isOwner && (
              <button
                type="button"
                onClick={() => onUpdateSiteContent?.('workShowLevelDesign', false)}
                className="px-2.5 py-1.5 bg-red-950/30 hover:bg-red-900/50 text-red-400 border border-red-900/50 rounded-xl text-xs font-mono flex items-center gap-1 cursor-pointer print:hidden"
                title="Remove Core Competency section (restore in Manage Sections)"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Remove Section</span>
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-8 md:gap-0">
            {/* Left Half: Core Competencies */}
            <div className="space-y-3 md:pr-8">
              <div className="text-[11px] font-mono font-semibold text-zinc-400 print:text-zinc-700 uppercase tracking-[0.16em]">
                <EditableText
                  value={siteContent?.coreCompetenciesHeading ?? 'CORE COMPETENCIES'}
                  onChange={(v) => onUpdateSiteContent?.('coreCompetenciesHeading', v)}
                  isOwner={isOwner}
                  label="Core Competencies Heading"
                />
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {levelCards.map((card, cardIdx) => (
                  <div
                    key={card.id}
                    className="group/chip inline-flex items-center gap-1.5 px-3.5 py-2 bg-zinc-900/80 hover:bg-zinc-800/90 border border-zinc-800 hover:border-zinc-600 rounded-lg text-xs sm:text-sm font-medium text-zinc-200 transition-colors print:bg-zinc-100 print:border-zinc-300 print:text-zinc-900 whitespace-nowrap"
                  >
                    <EditableText
                      value={card.title}
                      onChange={(v) =>
                        onUpdateSiteContent?.(
                          'levelCards',
                          levelCards.map((c) => (c.id === card.id ? { ...c, title: v } : c))
                        )
                      }
                      isOwner={isOwner}
                      label={`Competency ${cardIdx + 1}`}
                      as="span"
                    />
                    {isOwner && (
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateSiteContent?.(
                            'levelCards',
                            levelCards.filter((c) => c.id !== card.id)
                          )
                        }
                        className="ml-0.5 text-zinc-500 hover:text-red-400 transition-colors cursor-pointer print:hidden"
                        title="Remove competency"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                ))}

                {isOwner && (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      const label = newCompetencyDraft.trim();
                      if (!label) return;
                      const nextCard: LevelDesignCardItem = {
                        id: `level-card-${Date.now()}`,
                        title: label,
                        description: '',
                        tag: '',
                        icon: 'compass',
                      };
                      onUpdateSiteContent?.('levelCards', [...levelCards, nextCard]);
                      setNewCompetencyDraft('');
                    }}
                    className="inline-flex items-center gap-1.5 print:hidden"
                  >
                    <input
                      type="text"
                      value={newCompetencyDraft}
                      onChange={(e) => setNewCompetencyDraft(e.target.value)}
                      placeholder="+ Add item..."
                      className="w-32 sm:w-40 px-3 py-2 bg-zinc-950/80 border border-dashed border-zinc-700 focus:border-red-500 rounded-lg text-xs sm:text-sm text-zinc-200 placeholder-zinc-500 focus:outline-none transition-colors"
                    />
                    <button
                      type="submit"
                      className="px-2.5 py-2 bg-red-600 hover:bg-red-500 text-white rounded-lg text-xs font-mono flex items-center gap-1 shadow-sm shadow-red-600/30 cursor-pointer whitespace-nowrap"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Add</span>
                    </button>
                  </form>
                )}
              </div>
            </div>

            {/* Right Half: Software */}
            <div className="space-y-3 border-t border-zinc-800/80 pt-6 md:border-t-0 md:pt-0 md:border-l md:border-zinc-800/80 md:pl-8">
              <div className="text-[11px] font-mono font-semibold text-zinc-400 print:text-zinc-700 uppercase tracking-[0.16em]">
                <EditableText
                  value={siteContent?.softwareHeading ?? 'SOFTWARE'}
                  onChange={(v) => onUpdateSiteContent?.('softwareHeading', v)}
                  isOwner={isOwner}
                  label="Software Heading"
                />
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {softwareItems.map((item, swIdx) => (
                  <div
                    key={`${item}-${swIdx}`}
                    className="group/chip inline-flex items-center gap-1.5 px-3.5 py-2 bg-zinc-900/80 hover:bg-zinc-800/90 border border-zinc-800 hover:border-zinc-600 rounded-lg text-xs sm:text-sm font-medium text-zinc-200 transition-colors print:bg-zinc-100 print:border-zinc-300 print:text-zinc-900 whitespace-nowrap"
                  >
                    <EditableText
                      value={item}
                      onChange={(v) =>
                        onUpdateSiteContent?.(
                          'softwareItems',
                          softwareItems.map((entry, i) => (i === swIdx ? v : entry))
                        )
                      }
                      isOwner={isOwner}
                      label={`Software ${swIdx + 1}`}
                      as="span"
                    />
                    {isOwner && (
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateSiteContent?.(
                            'softwareItems',
                            softwareItems.filter((_, i) => i !== swIdx)
                          )
                        }
                        className="ml-0.5 text-zinc-500 hover:text-red-400 transition-colors cursor-pointer print:hidden"
                        title="Remove software"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                ))}

                {isOwner && (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      const label = newSoftwareDraft.trim();
                      if (!label) return;
                      onUpdateSiteContent?.('softwareItems', [...softwareItems, label]);
                      setNewSoftwareDraft('');
                    }}
                    className="inline-flex items-center gap-1.5 print:hidden"
                  >
                    <input
                      type="text"
                      value={newSoftwareDraft}
                      onChange={(e) => setNewSoftwareDraft(e.target.value)}
                      placeholder="+ Add software..."
                      className="w-36 sm:w-44 px-3 py-2 bg-zinc-950/80 border border-dashed border-zinc-700 focus:border-red-500 rounded-lg text-xs sm:text-sm text-zinc-200 placeholder-zinc-500 focus:outline-none transition-colors"
                    />
                    <button
                      type="submit"
                      className="px-2.5 py-2 bg-red-600 hover:bg-red-500 text-white rounded-lg text-xs font-mono flex items-center gap-1 shadow-sm shadow-red-600/30 cursor-pointer whitespace-nowrap"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Add</span>
                    </button>
                  </form>
                )}
              </div>
            </div>
          </div>
        </section>
      );
    }

    const cid = parseCustomSectionBlockId(blockId);
    const customSec = cid ? customSectionMap.get(cid) : undefined;
    if (customSec) {
      return (
        <CustomSectionCard
          section={customSec}
          isOwner={isOwner}
          onUpdateSection={onUpdateCustomSection}
          onDeleteSection={onDeleteCustomSection}
          onEditSectionClick={onEditSectionClick}
        />
      );
    }

    return null;
  };

  return (
    <div className="relative min-h-[calc(100vh-80px)] py-12 sm:py-16 bg-transparent print:min-h-0 print:py-0 print:bg-white">
      <div className="w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10 xl:px-14 relative z-10 space-y-8 print:px-0 print:space-y-5">
        {visibleOrder.map((blockId, idx) => {
          const content = renderResumeBlock(blockId);
          if (!content) return null;
          return (
            <SectionReorderWrapper
              key={blockId}
              sectionId={blockId}
              label={getSectionLabel('resume', blockId, customSections)}
              isOwner={isOwner}
              positionIndex={idx}
              totalCount={visibleOrder.length}
              draggingId={drag.draggingId}
              dropTarget={drag.dropTarget}
              onMoveUp={() =>
                commitOrder(nudgeSectionInOrder(fullOrder, blockId, 'up', visibleOrder))
              }
              onMoveDown={() =>
                commitOrder(nudgeSectionInOrder(fullOrder, blockId, 'down', visibleOrder))
              }
              onMoveToPosition={(targetIdx) =>
                commitOrder(moveSectionToPosition(fullOrder, blockId, targetIdx, visibleOrder))
              }
              onDragStart={drag.handleDragStart}
              onDragOver={drag.handleDragOver}
              onDrop={drag.handleDrop}
              onDragEnd={drag.handleDragEnd}
            >
              {content}
            </SectionReorderWrapper>
          );
        })}

        {/* Owner Quick-Add Section bar on Resume tab */}
        {isOwner && onAddSectionClick && (
          <div className="p-4 bg-zinc-950/60 border border-zinc-800 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs font-mono print:hidden">
            <span className="text-zinc-400">
              Need another Benchmarks KPI strip, Callout box, or custom cards section in Resume?
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => onAddSectionClick('resume')}
                className="px-3.5 py-1.5 bg-red-600 hover:bg-red-500 text-white font-medium rounded-xl flex items-center gap-1.5 transition-colors cursor-pointer shadow-sm shadow-red-600/30 whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>+ Add Section to Resume</span>
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Print-Only Portal rendering exact pages of the uploaded PDF */}
      {renderedPdfDoc &&
        typeof document !== 'undefined' &&
        createPortal(
          <div id="uploaded-resume-print-sheet" aria-hidden="true">
            {renderedPdfDoc.pages.map((page) => (
              <div key={page.pageNumber} className="uploaded-resume-print-page">
                <img
                  src={page.url}
                  alt={`${resumePdf?.filename || 'Resume'} — Page ${page.pageNumber}`}
                />
              </div>
            ))}
          </div>,
          document.body
        )}

      {/* Uploaded Resume PDF Preview & Print Modal */}
      {isPreviewModalOpen && renderedPdfDoc && resumePdf && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-md print:hidden"
          onClick={() => setIsPreviewModalOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-4xl h-[88vh] bg-[#0a0a0c] border border-zinc-800 rounded-3xl shadow-2xl flex flex-col overflow-hidden text-zinc-100"
          >
            <div className="px-5 py-4 border-b border-zinc-800 flex flex-wrap items-center justify-between gap-3 bg-zinc-950/60">
              <div className="flex items-center gap-2.5 min-w-0">
                <FileText className="w-4 h-4 text-red-500 shrink-0" />
                <span className="text-xs font-mono font-semibold text-zinc-100 truncate">
                  {resumePdf.filename}
                </span>
                <span className="px-2 py-0.5 rounded bg-zinc-900 border border-zinc-800 text-[10px] font-mono text-zinc-400 shrink-0">
                  {renderedPdfDoc.pages.length}{' '}
                  {renderedPdfDoc.pages.length === 1 ? 'Page' : 'Pages'}
                </span>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={handlePrint}
                  disabled={isPreparingPrint}
                  className="px-3.5 py-1.5 bg-red-600 hover:bg-red-500 text-white rounded-xl text-xs font-mono flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Print PDF</span>
                </button>
                <button
                  type="button"
                  onClick={onDownloadResume}
                  className="px-3.5 py-1.5 bg-zinc-800 hover:bg-zinc-700 text-zinc-200 border border-zinc-700 rounded-xl text-xs font-mono flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Download</span>
                </button>
                <button
                  type="button"
                  onClick={() => setIsPreviewModalOpen(false)}
                  className="p-2 text-zinc-400 hover:text-white hover:bg-zinc-800 rounded-xl transition-colors cursor-pointer"
                  aria-label="Close PDF preview"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="flex-1 bg-zinc-950 p-4 sm:p-6 overflow-y-auto space-y-6">
              {renderedPdfDoc.pages.map((page) => (
                <div
                  key={page.pageNumber}
                  className="mx-auto max-w-3xl bg-white rounded-xl overflow-hidden shadow-2xl border border-zinc-800"
                >
                  <img
                    src={page.url}
                    alt={`${resumePdf.filename} — Page ${page.pageNumber}`}
                    className="w-full h-auto block"
                  />
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
