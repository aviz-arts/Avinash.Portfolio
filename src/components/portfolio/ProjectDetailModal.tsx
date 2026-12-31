import React, { useState, useEffect } from 'react';
import { ProjectItem } from '../../types/portfolio';
import { CinematicVideoPlayer } from './CinematicVideoPlayer';
import {
  X,
  Play,
  Compass,
  Zap,
  ArrowRight,
  Box,
  Edit3,
  ChevronLeft,
  ChevronRight,
  Image as ImageIcon,
  ExternalLink,
} from 'lucide-react';

interface ProjectDetailModalProps {
  project: ProjectItem | null;
  onClose: () => void;
  onOpenInStudio: (sceneStyle: 'cyberpunk' | 'crypt' | 'turret') => void;
  isOwner?: boolean;
  onEdit?: (project: ProjectItem) => void;
}

export const ProjectDetailModal: React.FC<ProjectDetailModalProps> = ({
  project,
  onClose,
  onOpenInStudio,
  isOwner,
  onEdit,
}) => {
  const [viewMode, setViewMode] = useState<'video' | 'image'>('video');
  const [activeImageIndex, setActiveImageIndex] = useState(0);

  useEffect(() => {
    if (!project) return;
    const hasVideo = Boolean(project.customVideoUrl?.trim());
    const hasImages =
      (Array.isArray(project.galleryImages) && project.galleryImages.length > 0) ||
      Boolean(project.customImageUrl);

    setViewMode(hasVideo ? 'video' : hasImages ? 'image' : 'video');
    setActiveImageIndex(0);

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [project, onClose]);

  if (!project) return null;

  const galleryImages = Array.from(
    new Set(
      [
        ...(Array.isArray(project.galleryImages) ? project.galleryImages : []),
        ...(project.customImageUrl ? [project.customImageUrl] : []),
      ].filter(Boolean)
    )
  );
  const safeImageIndex =
    galleryImages.length > 0 ? Math.min(activeImageIndex, galleryImages.length - 1) : 0;

  const hasVideo = Boolean(project.customVideoUrl?.trim());
  const categoryLabel = project.category === 'lighting' ? 'Lighting' : 'Game Designs';

  const studioSceneMap: Record<string, 'cyberpunk' | 'crypt' | 'turret'> = {
    cyberpunk: 'cyberpunk',
    crypt: 'crypt',
    turret: 'turret',
    scifi: 'cyberpunk',
    derelict: 'cyberpunk',
    ruins: 'crypt',
  };

  const activeMediaTab =
    viewMode === 'video' && (hasVideo || galleryImages.length === 0) ? 'video' : 'image';

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 overflow-y-auto bg-black/85 backdrop-blur-md flex items-center justify-center p-3 sm:p-6 animate-in fade-in duration-200"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative w-full max-w-5xl bg-zinc-950 border border-zinc-800 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[92vh]"
      >
        {/* Modal Header */}
        <div className="px-4 sm:px-6 py-4 border-b border-zinc-800 flex items-start sm:items-center justify-between gap-3 sm:gap-4 bg-zinc-900/60 shrink-0">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-mono text-zinc-400">
              <span className="inline-flex items-center gap-1 text-red-500 whitespace-nowrap shrink-0">
                {project.category === 'lighting' ? (
                  <Zap className="w-3 h-3 shrink-0" />
                ) : (
                  <Compass className="w-3 h-3 shrink-0" />
                )}
                <span>{categoryLabel}</span>
              </span>
              {project.engine?.trim() && (
                <>
                  <span aria-hidden="true" className="text-zinc-600 shrink-0">
                    ·
                  </span>
                  <span className="truncate min-w-0">{project.engine.trim()}</span>
                </>
              )}
            </div>
            <h2 className="text-lg sm:text-2xl font-display font-bold text-zinc-100 mt-0.5 break-words">
              {project.title}
            </h2>
            {project.subtitle?.trim() && (
              <p className="text-xs sm:text-sm text-zinc-400 mt-0.5 break-words">
                {project.subtitle.trim()}
              </p>
            )}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {isOwner && onEdit && (
              <button
                onClick={() => {
                  onEdit(project);
                  onClose();
                }}
                className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-mono bg-red-600 hover:bg-red-500 text-white font-semibold rounded-lg transition-colors shadow-sm shadow-red-600/30 whitespace-nowrap shrink-0 cursor-pointer"
                title="Edit this project"
              >
                <Edit3 className="w-3.5 h-3.5 shrink-0" />
                <span className="hidden min-[420px]:inline">Edit Project</span>
              </button>
            )}

            <button
              onClick={() => {
                onOpenInStudio(studioSceneMap[project.dummySceneStyle] || 'cyberpunk');
                onClose();
              }}
              className="hidden sm:flex items-center gap-1.5 px-3 py-1.5 text-xs font-mono bg-zinc-900 hover:bg-zinc-800 text-zinc-200 border border-zinc-700 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Box className="w-3.5 h-3.5 shrink-0" />
              <span>Launch in 3D Lab</span>
            </button>

            <button
              onClick={onClose}
              className="p-2 text-zinc-400 hover:text-white rounded-lg hover:bg-zinc-800 transition-colors shrink-0 cursor-pointer"
              aria-label="Close modal"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Modal Scrollable Body */}
        <div className="p-4 sm:p-6 overflow-y-auto space-y-6 text-zinc-300">
          {/* Media Inspection Viewport */}
          <div className="space-y-3">
            {(hasVideo || galleryImages.length > 0) && (
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1 bg-zinc-900/90 p-1 rounded-lg border border-zinc-800 max-w-full">
                  {hasVideo && (
                    <button
                      onClick={() => setViewMode('video')}
                      className={`px-3 py-1 text-xs font-mono rounded-md transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer ${
                        activeMediaTab === 'video'
                          ? 'bg-red-600 text-white font-semibold shadow-sm shadow-red-600/30'
                          : 'text-zinc-400 hover:text-zinc-200'
                      }`}
                    >
                      <Play className="w-3 h-3 fill-current shrink-0" />
                      <span>Video Reel</span>
                    </button>
                  )}

                  {galleryImages.length > 0 && (
                    <button
                      onClick={() => setViewMode('image')}
                      className={`px-3 py-1 text-xs font-mono rounded-md transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer ${
                        activeMediaTab === 'image'
                          ? 'bg-red-600 text-white font-semibold shadow-sm shadow-red-600/30'
                          : 'text-zinc-400 hover:text-zinc-200'
                      }`}
                    >
                      <ImageIcon className="w-3 h-3 shrink-0" />
                      <span>
                        {galleryImages.length > 1
                          ? `Gallery (${galleryImages.length})`
                          : 'Uploaded Image'}
                      </span>
                    </button>
                  )}
                </div>
              </div>
            )}

            {/* Selected Media Player / Uncropped Gallery */}
            {activeMediaTab === 'image' && galleryImages.length > 0 ? (
              <div className="space-y-2.5">
                <div className="relative w-full rounded-xl overflow-hidden bg-black border border-zinc-800 flex items-center justify-center">
                  <img
                    src={galleryImages[safeImageIndex]}
                    alt={`${project.title} — image ${safeImageIndex + 1}`}
                    className="w-full h-auto max-h-[65vh] object-contain mx-auto block"
                  />

                  {galleryImages.length > 1 && (
                    <>
                      <button
                        type="button"
                        onClick={() =>
                          setActiveImageIndex(
                            (prev) => (prev - 1 + galleryImages.length) % galleryImages.length
                          )
                        }
                        aria-label="Previous image"
                        className="absolute left-3 top-1/2 -translate-y-1/2 p-2 rounded-full bg-zinc-950/80 hover:bg-red-600 border border-zinc-700/80 text-white transition-colors cursor-pointer"
                      >
                        <ChevronLeft className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setActiveImageIndex((prev) => (prev + 1) % galleryImages.length)
                        }
                        aria-label="Next image"
                        className="absolute right-3 top-1/2 -translate-y-1/2 p-2 rounded-full bg-zinc-950/80 hover:bg-red-600 border border-zinc-700/80 text-white transition-colors cursor-pointer"
                      >
                        <ChevronRight className="w-4 h-4" />
                      </button>
                      <span className="absolute bottom-3 right-3 px-2.5 py-1 rounded-full bg-zinc-950/85 border border-zinc-800 text-[11px] font-mono text-zinc-200 tabular-nums">
                        {safeImageIndex + 1} / {galleryImages.length}
                      </span>
                    </>
                  )}
                </div>

                {galleryImages.length > 1 && (
                  <div className="flex items-center gap-2 overflow-x-auto pb-1">
                    {galleryImages.map((imgUrl, idx) => (
                      <button
                        key={`${imgUrl.slice(0, 24)}-${idx}`}
                        type="button"
                        onClick={() => setActiveImageIndex(idx)}
                        className={`relative shrink-0 w-24 h-16 rounded-lg overflow-hidden border-2 bg-zinc-950 flex items-center justify-center transition-all cursor-pointer ${
                          idx === safeImageIndex
                            ? 'border-red-500 opacity-100'
                            : 'border-zinc-800 opacity-60 hover:opacity-100'
                        }`}
                        aria-label={`View image ${idx + 1}`}
                      >
                        <img
                          src={imgUrl}
                          alt={`${project.title} thumbnail ${idx + 1}`}
                          className="w-full h-full object-contain"
                        />
                      </button>
                    ))}
                  </div>
                )}
              </div>
            ) : (
              <CinematicVideoPlayer
                style={project.dummySceneStyle}
                title={project.title}
                duration={project.videoDuration || '0:42'}
                autoPlay={false}
                videoUrl={project.customVideoUrl}
                posterUrl={galleryImages[0]}
              />
            )}
          </div>

          {/* Project Details (matches the fields provided in Edit Project) */}
          <div className="p-4 sm:p-5 bg-zinc-900/50 border border-zinc-800/80 rounded-xl space-y-3">
            <h4 className="text-xs font-mono font-semibold text-red-500 uppercase tracking-wider">
              Project Details
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs font-mono">
              <div className="p-3 rounded-lg bg-zinc-950/70 border border-zinc-800/70">
                <div className="text-[10px] text-zinc-500 uppercase">Project Title</div>
                <div className="text-zinc-100 font-semibold mt-0.5 break-words">
                  {project.title}
                </div>
              </div>

              {project.subtitle?.trim() && (
                <div className="p-3 rounded-lg bg-zinc-950/70 border border-zinc-800/70">
                  <div className="text-[10px] text-zinc-500 uppercase">Subtitle / Setting</div>
                  <div className="text-zinc-200 mt-0.5 break-words">
                    {project.subtitle.trim()}
                  </div>
                </div>
              )}

              <div className="p-3 rounded-lg bg-zinc-950/70 border border-zinc-800/70">
                <div className="text-[10px] text-zinc-500 uppercase">Category</div>
                <div className="text-zinc-200 mt-0.5">{categoryLabel}</div>
              </div>

              {project.engine?.trim() && (
                <div className="p-3 rounded-lg bg-zinc-950/70 border border-zinc-800/70">
                  <div className="text-[10px] text-zinc-500 uppercase">Engine &amp; Pipeline</div>
                  <div className="text-zinc-200 mt-0.5 break-words">{project.engine.trim()}</div>
                </div>
              )}

              {project.customVideoUrl?.trim() && (
                <div className="sm:col-span-2 p-3 rounded-lg bg-zinc-950/70 border border-zinc-800/70 flex flex-wrap items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-[10px] text-zinc-500 uppercase">Video Link</div>
                    <div className="text-zinc-300 mt-0.5 truncate max-w-full">
                      {project.customVideoUrl.trim()}
                    </div>
                  </div>
                  <a
                    href={project.customVideoUrl.trim()}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-zinc-800 hover:bg-red-600 text-zinc-200 hover:text-white transition-colors whitespace-nowrap shrink-0"
                  >
                    <span>Watch Video</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Modal Footer */}
        <div className="px-4 sm:px-6 py-3.5 border-t border-zinc-800/80 bg-zinc-900/80 flex flex-wrap items-center justify-end gap-3 shrink-0">
          <button
            onClick={() => {
              onOpenInStudio(studioSceneMap[project.dummySceneStyle] || 'cyberpunk');
              onClose();
            }}
            className="px-4 py-2 text-xs font-medium bg-red-600 hover:bg-red-500 text-white rounded-lg flex items-center gap-1.5 transition-colors font-sans shadow-sm shadow-red-600/30 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span>Open in 3D Lighting Workbench</span>
            <ArrowRight className="w-3.5 h-3.5 shrink-0" />
          </button>
        </div>
      </div>
    </div>
  );
};
