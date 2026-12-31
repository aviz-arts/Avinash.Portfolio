import React, { useState, useEffect } from 'react';
import { ProjectItem, ProjectCategory } from '../../types/portfolio';
import { X, Save, Image as ImageIcon } from 'lucide-react';
import { MediaUploadField } from '../common/MediaUploadField';
import { MultiImageUploadField } from '../common/MultiImageUploadField';

interface ProjectEditorModalProps {
  isOpen: boolean;
  projectToEdit: ProjectItem | null;
  onClose: () => void;
  onSave: (project: ProjectItem) => void;
}

export const ProjectEditorModal: React.FC<ProjectEditorModalProps> = ({
  isOpen,
  projectToEdit,
  onClose,
  onSave,
}) => {
  const [formData, setFormData] = useState<Partial<ProjectItem>>({
    title: '',
    subtitle: '',
    category: 'game-design',
    engine: 'Unreal Engine 5.4 · Lumen & Nanite',
    role: 'Lead Game Designer',
    year: '2025',
    duration: '6 Months',
    featured: true,
    heroType: 'video',
    videoDuration: '0:42',
    summary: '',
    creativeIntent: '',
    technicalChallenge: '',
    solution: '',
    lightingSetup: {
      keyLight: 'Directional Key Light (5600K, 14 Lux)',
      fillBounce: 'Sky/Ground Hemisphere GI with 0.85 bounce',
      volumetricFog: 'Exponential height fog with anisotropic scattering',
      colorPalette: ['#00f0ff', '#ff0055', '#ffe600', '#0a0d17'],
      exposureEV: 'EV 8.5 (ACES Filmic Tone Curve)',
    },
    levelDesign: {
      flowTopology: 'Three-lane combat arena with cloverleaf intersections',
      sightlines: 'Max uninterrupted sightline capped at 42m',
      verticalityLayers: 3,
      combatEncounters: 4,
      pacingNote: 'Alternating tension zones with tactical recovery areas',
    },
    metrics: [
      { label: 'Target Frame Time', value: '16.6ms', detail: 'Locked 60 FPS' },
      { label: 'Lumen GI Cost', value: '2.0ms', detail: 'Optimized screen probes' },
    ],
    tags: ['Unreal Engine 5', 'Lumen', 'Level Design', 'Cinematic Lighting'],
    dummySceneStyle: 'cyberpunk',
  });

  const [galleryImages, setGalleryImages] = useState<string[]>([]);

  useEffect(() => {
    if (projectToEdit) {
      setFormData(projectToEdit);
      const initialGallery = Array.from(
        new Set(
          [
            ...(Array.isArray(projectToEdit.galleryImages) ? projectToEdit.galleryImages : []),
            ...(projectToEdit.customImageUrl ? [projectToEdit.customImageUrl] : []),
          ].filter(Boolean)
        )
      );
      setGalleryImages(initialGallery);
    } else {
      // New project default state
      setFormData({
        id: `project-${Date.now()}`,
        title: '',
        subtitle: '',
        category: 'game-design',
        engine: 'Unreal Engine 5.4 · Lumen',
        role: 'Lead Game Designer',
        year: '2025',
        duration: '5 Months',
        featured: true,
        heroType: 'video',
        videoDuration: '0:45',
        summary: '',
        creativeIntent: '',
        technicalChallenge: '',
        solution: '',
        lightingSetup: {
          keyLight: 'Directional Key (5600K)',
          fillBounce: 'Hemisphere Sky/Ground bounce',
          volumetricFog: 'Anisotropic scattering 0.6',
          colorPalette: ['#00f0ff', '#ff0055', '#f59e0b', '#0b0d13'],
          exposureEV: 'EV 9.0',
        },
        levelDesign: {
          flowTopology: 'Pivotal central hub with flanking corridors',
          sightlines: '45-degree angle buffers',
          verticalityLayers: 3,
          combatEncounters: 4,
          pacingNote: 'High tension combat loops',
        },
        metrics: [
          { label: 'Target Frame Time', value: '16.6ms', detail: 'Locked 60 FPS' },
          { label: 'Lumen GI Cost', value: '2.1ms', detail: 'Screen probes' },
        ],
        passes: [
          { id: 'final', name: 'Final Composition', description: 'Full Lit pass', type: 'final', accentColor: '#00f0ff' },
          { id: 'clay', name: 'Lighting Only (Clay)', description: 'Monochrome diffuse', type: 'clay', accentColor: '#ffffff' },
          { id: 'normals', name: 'World Normals', description: 'Normal buffer', type: 'normals', accentColor: '#a855f7' },
        ],
        tags: ['Unreal Engine 5', 'Lumen', 'Level Design'],
        dummySceneStyle: 'cyberpunk',
      });
      setGalleryImages([]);
    }
  }, [projectToEdit, isOpen]);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.title?.trim()) return;

    const existingPalette = formData.lightingSetup?.colorPalette;
    const existingTags = formData.tags;

    const fullProject: ProjectItem = {
      id: formData.id || projectToEdit?.id || `project-${Date.now()}`,
      title: formData.title || 'Untitled Project',
      subtitle: formData.subtitle || '',
      category: formData.category as ProjectCategory,
      engine: formData.engine || 'Unreal Engine 5',
      role: formData.role || 'Lighting Artist',
      year: formData.year || '2025',
      duration: formData.duration || '6 Months',
      featured: formData.featured ?? true,
      heroType: formData.heroType || 'video',
      videoDuration: formData.videoDuration || '0:42',
      summary: formData.summary || '',
      creativeIntent: formData.creativeIntent || '',
      technicalChallenge: formData.technicalChallenge || '',
      solution: formData.solution || '',
      lightingSetup: {
        keyLight: formData.lightingSetup?.keyLight || 'Key Light 5600K',
        fillBounce: formData.lightingSetup?.fillBounce || 'Hemisphere bounce',
        volumetricFog: formData.lightingSetup?.volumetricFog || 'Exponential fog',
        colorPalette: existingPalette && existingPalette.length > 0 ? existingPalette : ['#00f0ff', '#ff0055'],
        exposureEV: formData.lightingSetup?.exposureEV || 'EV 9.0',
      },
      levelDesign: formData.levelDesign,
      metrics: formData.metrics || [],
      passes: formData.passes || [
        { id: 'final', name: 'Final Composition', description: 'Lit pass', type: 'final', accentColor: '#00f0ff' },
        { id: 'clay', name: 'Lighting Only (Clay)', description: 'Clay pass', type: 'clay', accentColor: '#ffffff' },
      ],
      tags: existingTags || [],
      dummySceneStyle: formData.dummySceneStyle || 'cyberpunk',
      customImageUrl: galleryImages[0] || undefined,
      galleryImages: galleryImages.length > 0 ? galleryImages : undefined,
      customVideoUrl: formData.customVideoUrl,
    };

    onSave(fullProject);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-black/85 backdrop-blur-md flex items-center justify-center p-3 sm:p-6 animate-in fade-in duration-200">
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative w-full max-w-4xl bg-zinc-950 border border-zinc-800 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[92vh] text-zinc-200"
      >
        {/* Header */}
        <div className="px-6 py-4 border-b border-zinc-800 flex items-center justify-between gap-4 bg-zinc-900/60 shrink-0">
          <div>
            <div className="text-[10px] font-mono text-red-500">PORTFOLIO CMS · OWNER MODE</div>
            <h3 className="text-xl font-display font-bold text-zinc-100">
              {projectToEdit ? `Edit "${projectToEdit.title}"` : 'Publish New Portfolio Project'}
            </h3>
          </div>

          <button
            onClick={onClose}
            className="p-1.5 text-zinc-400 hover:text-white rounded-lg hover:bg-zinc-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="overflow-y-auto p-6 space-y-6">
          {/* Section 1: Basic Identifiers */}
          <div className="space-y-4">
            <h4 className="text-xs font-mono font-semibold text-red-500 uppercase tracking-wider pb-1 border-b border-zinc-800">
              01. Basic Project Identity
            </h4>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-mono text-zinc-400 mb-1">Project Title *</label>
                <input
                  type="text"
                  required
                  value={formData.title}
                  onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                  placeholder="e.g. District 9: Neon Subterranean"
                  className="w-full px-3 py-2 bg-zinc-900 border border-zinc-800 rounded-lg text-xs text-zinc-100 focus:outline-none focus:border-red-500"
                />
              </div>

              <div>
                <label className="block text-xs font-mono text-zinc-400 mb-1">Subtitle / Setting</label>
                <input
                  type="text"
                  value={formData.subtitle}
                  onChange={(e) => setFormData({ ...formData, subtitle: e.target.value })}
                  placeholder="e.g. Cyberpunk Subterranean Night Market"
                  className="w-full px-3 py-2 bg-zinc-900 border border-zinc-800 rounded-lg text-xs text-zinc-100 focus:outline-none focus:border-red-500"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div>
                <label className="block font-mono text-zinc-400 mb-1">Category</label>
                <select
                  value={formData.category === 'lighting' ? 'lighting' : 'game-design'}
                  onChange={(e) => setFormData({ ...formData, category: e.target.value as ProjectCategory })}
                  className="w-full px-2.5 py-2 bg-zinc-900 border border-zinc-800 rounded-lg text-xs text-zinc-200 focus:outline-none focus:border-red-500"
                >
                  <option value="game-design">Game Designs</option>
                  <option value="lighting">Lighting</option>
                </select>
              </div>

              <div>
                <label className="block font-mono text-zinc-400 mb-1">Engine & Pipeline</label>
                <input
                  type="text"
                  value={formData.engine}
                  onChange={(e) => setFormData({ ...formData, engine: e.target.value })}
                  placeholder="Unreal Engine 5.4 · Lumen"
                  className="w-full px-2.5 py-2 bg-zinc-900 border border-zinc-800 rounded-lg text-xs text-zinc-100 focus:outline-none focus:border-red-500"
                />
              </div>
            </div>
          </div>

          {/* Section 2: Visual Media Uploads (Photos & Videos) */}
          <div className="space-y-4 p-4 rounded-xl bg-zinc-900/40 border border-zinc-800/80">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-1 border-b border-zinc-800">
              <h4 className="text-xs font-mono font-semibold text-red-500 uppercase tracking-wider flex items-center gap-1.5">
                <ImageIcon className="w-3.5 h-3.5" />
                <span>02. Visual Media Uploads</span>
              </h4>
              <span className="text-[10px] font-mono text-zinc-500">
                Upload multiple project screenshots or a video reel
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Media 1: Multiple Project Artwork / Screenshots */}
              <MultiImageUploadField
                label="Project Images / Gallery"
                images={galleryImages}
                onChange={setGalleryImages}
                hint="Add one or more rendered visuals, concept art, or engine screenshots. The first image is the cover thumbnail."
                placeholder="https://.../screenshot.jpg"
              />

              {/* Media 2: Cinematic Reel Video */}
              <MediaUploadField
                label="Gameplay / Lighting Reel Video"
                value={formData.customVideoUrl}
                onChange={(url) => setFormData({ ...formData, customVideoUrl: url })}
                mediaType="video"
                aspectRatio="video"
                hint="Upload an MP4/WebM clip or paste a direct video URL to showcase real-time movement."
                placeholder="https://.../video.mp4 or upload file"
              />
            </div>
          </div>

          {/* Submit Footer */}
          <div className="pt-4 border-t border-zinc-800 flex items-center justify-between">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 bg-zinc-900 hover:bg-zinc-800 text-zinc-300 rounded-lg text-xs font-medium transition-colors"
            >
              Cancel
            </button>

            <button
              type="submit"
              className="px-5 py-2 bg-red-600 hover:bg-red-500 text-white rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors font-sans shadow-sm shadow-red-600/30"
            >
              <Save className="w-4 h-4" />
              <span>Save & Publish Project</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
