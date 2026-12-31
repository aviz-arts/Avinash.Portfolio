import React, { useState, useRef } from 'react';
import { Upload, Link2, X, Image as ImageIcon, AlertCircle, Loader2, Star, Plus } from 'lucide-react';
import { compressImageFile } from '../../utils/mediaUploader';
import { uploadMediaFileToServer } from '../../utils/portfolioStorage';

interface MultiImageUploadFieldProps {
  label: string;
  images: string[];
  onChange: (nextImages: string[]) => void;
  hint?: string;
  placeholder?: string;
}

export const MultiImageUploadField: React.FC<MultiImageUploadFieldProps> = ({
  label,
  images,
  onChange,
  hint,
  placeholder = 'https://.../screenshot.jpg',
}) => {
  const [mode, setMode] = useState<'upload' | 'url'>('upload');
  const [urlInput, setUrlInput] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleProcessFiles = async (fileList: FileList | File[]) => {
    const files = Array.from(fileList).filter((f) => f.type.startsWith('image/'));
    if (files.length === 0) {
      setErrorMsg('Please select valid image files (JPG, PNG, WebP, GIF).');
      return;
    }

    setErrorMsg(null);
    setIsProcessing(true);

    try {
      const addedUrls: string[] = [];
      for (const file of files) {
        const compressed = await compressImageFile(file, 1920, 1080, 0.85);
        const uploaded = await uploadMediaFileToServer(compressed, file.name);
        addedUrls.push(uploaded.ok && uploaded.url ? uploaded.url : compressed);
      }
      if (addedUrls.length > 0) {
        onChange([...images, ...addedUrls]);
      }
    } catch (err: any) {
      console.error('Multi-image upload error:', err);
      setErrorMsg(err?.message || 'Failed to process one or more images.');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      void handleProcessFiles(e.target.files);
    }
    e.target.value = '';
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      void handleProcessFiles(e.dataTransfer.files);
    }
  };

  const handleAddUrl = () => {
    const trimmed = urlInput.trim();
    if (!trimmed) return;
    setErrorMsg(null);
    onChange([...images, trimmed]);
    setUrlInput('');
  };

  const handleRemove = (index: number) => {
    onChange(images.filter((_, i) => i !== index));
  };

  const handleSetCover = (index: number) => {
    if (index <= 0 || index >= images.length) return;
    const picked = images[index];
    const rest = images.filter((_, i) => i !== index);
    onChange([picked, ...rest]);
  };

  return (
    <div className="space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <label className="text-xs font-mono text-zinc-300 font-semibold flex items-center gap-1.5">
          <ImageIcon className="w-3.5 h-3.5 text-red-500 shrink-0" />
          <span>{label}</span>
          {images.length > 0 && (
            <span className="text-[10px] font-mono text-zinc-500 font-normal">
              ({images.length})
            </span>
          )}
        </label>

        <div className="flex items-center gap-1 bg-zinc-900 border border-zinc-800 rounded-lg p-0.5 text-[11px] font-mono shrink-0">
          <button
            type="button"
            onClick={() => setMode('upload')}
            className={`px-2 py-0.5 rounded transition-colors flex items-center gap-1 cursor-pointer ${
              mode === 'upload' ? 'bg-red-600 text-white font-medium' : 'text-zinc-400 hover:text-zinc-200'
            }`}
          >
            <Upload className="w-3 h-3" />
            <span>Upload</span>
          </button>
          <button
            type="button"
            onClick={() => setMode('url')}
            className={`px-2 py-0.5 rounded transition-colors flex items-center gap-1 cursor-pointer ${
              mode === 'url' ? 'bg-red-600 text-white font-medium' : 'text-zinc-400 hover:text-zinc-200'
            }`}
          >
            <Link2 className="w-3 h-3" />
            <span>URL</span>
          </button>
        </div>
      </div>

      {hint && <p className="text-[11px] text-zinc-500 font-sans">{hint}</p>}

      {errorMsg && (
        <div className="p-2.5 bg-red-950/60 border border-red-800/70 rounded-lg text-xs text-red-300 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0 text-red-400" />
          <span>{errorMsg}</span>
        </div>
      )}

      <input
        type="file"
        ref={fileInputRef}
        onChange={handleFileChange}
        accept="image/jpeg,image/png,image/webp,image/gif"
        multiple
        className="hidden"
      />

      {mode === 'upload' ? (
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={handleDrop}
          onClick={() => fileInputRef.current?.click()}
          className={`border-2 border-dashed rounded-xl p-4 text-center cursor-pointer transition-all flex flex-col items-center justify-center gap-2 ${
            isDragging
              ? 'border-red-500 bg-red-950/20'
              : 'border-zinc-800 hover:border-zinc-700 bg-zinc-900/60 hover:bg-zinc-900/90'
          }`}
        >
          {isProcessing ? (
            <div className="flex flex-col items-center gap-2 py-1.5">
              <Loader2 className="w-5 h-5 text-red-500 animate-spin" />
              <span className="text-xs font-mono text-zinc-300">
                Optimizing &amp; uploading images...
              </span>
            </div>
          ) : (
            <>
              <div className="w-9 h-9 rounded-full bg-zinc-800 flex items-center justify-center text-zinc-300">
                <Upload className="w-4 h-4 text-red-400" />
              </div>
              <div className="space-y-0.5">
                <div className="text-xs font-sans text-zinc-200 font-medium">
                  Click to add images or drag &amp; drop multiple files
                </div>
                <div className="text-[10px] font-mono text-zinc-500">
                  JPG, PNG, WebP · First image is used as the cover thumbnail
                </div>
              </div>
            </>
          )}
        </div>
      ) : (
        <div className="flex items-center gap-2">
          <input
            type="text"
            value={urlInput}
            onChange={(e) => setUrlInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                handleAddUrl();
              }
            }}
            placeholder={placeholder}
            className="flex-1 px-3 py-2 bg-zinc-900 border border-zinc-800 rounded-lg text-xs font-mono text-zinc-200 placeholder-zinc-600 focus:outline-none focus:border-red-500 transition-colors"
          />
          <button
            type="button"
            onClick={handleAddUrl}
            className="px-3 py-2 bg-zinc-800 hover:bg-zinc-700 text-zinc-200 rounded-lg text-xs font-mono transition-colors shrink-0 inline-flex items-center gap-1 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add</span>
          </button>
        </div>
      )}

      {/* Gallery Grid */}
      {images.length > 0 && (
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 pt-1">
          {images.map((url, idx) => (
            <div
              key={`${url.slice(0, 32)}-${idx}`}
              className={`relative aspect-video rounded-lg overflow-hidden border bg-black group ${
                idx === 0 ? 'border-red-500/80' : 'border-zinc-800'
              }`}
            >
              <img
                src={url}
                alt={`Project image ${idx + 1}`}
                className="w-full h-full object-cover"
              />

              {idx === 0 ? (
                <span className="absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded bg-red-600 text-[9px] font-mono font-semibold text-white uppercase tracking-wide shadow">
                  Cover
                </span>
              ) : (
                <button
                  type="button"
                  onClick={() => handleSetCover(idx)}
                  title="Set as cover thumbnail"
                  className="absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded bg-zinc-950/90 hover:bg-red-600 border border-zinc-700 hover:border-red-500 text-[9px] font-mono text-zinc-200 hover:text-white inline-flex items-center gap-1 transition-colors cursor-pointer"
                >
                  <Star className="w-2.5 h-2.5" />
                  <span>Cover</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => handleRemove(idx)}
                title="Remove image"
                className="absolute top-1.5 right-1.5 p-1 rounded bg-zinc-950/90 hover:bg-red-600 border border-zinc-700 hover:border-red-500 text-zinc-300 hover:text-white transition-colors cursor-pointer"
              >
                <X className="w-3 h-3" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
