import React, { useState, useEffect, useRef } from 'react';
import { Edit3, Check, X, Trash2 } from 'lucide-react';

interface EditableTextProps {
  value: string;
  onChange: (newValue: string) => void;
  isOwner: boolean;
  as?: 'h1' | 'h2' | 'h3' | 'h4' | 'p' | 'span' | 'div';
  className?: string;
  multiline?: boolean;
  label?: string;
  placeholder?: string;
  allowClear?: boolean;
  clearLabel?: string;
}

export const EditableText: React.FC<EditableTextProps> = ({
  value,
  onChange,
  isOwner,
  as: Component = 'span',
  className = '',
  multiline = false,
  label,
  placeholder,
  allowClear = true,
  clearLabel = 'Remove',
}) => {
  const [isEditing, setIsEditing] = useState(false);
  const [draft, setDraft] = useState(value);
  const inputRef = useRef<HTMLInputElement | HTMLTextAreaElement>(null);
  const skipBlurRef = useRef(false);

  useEffect(() => {
    setDraft(value);
  }, [value]);

  useEffect(() => {
    if (isEditing && inputRef.current) {
      inputRef.current.focus();
      if ('select' in inputRef.current) {
        inputRef.current.select();
      }
    }
  }, [isEditing]);

  if (!isOwner) {
    if (!value) return null;
    return <Component className={className}>{value}</Component>;
  }

  const handleSave = () => {
    if (skipBlurRef.current) {
      skipBlurRef.current = false;
      return;
    }
    setIsEditing(false);
    const trimmed = draft.trim();
    if (trimmed !== value) {
      onChange(trimmed);
    }
  };

  const handleCancel = () => {
    skipBlurRef.current = true;
    setDraft(value);
    setIsEditing(false);
  };

  const handleClear = (e?: React.MouseEvent) => {
    if (e) {
      e.preventDefault();
      e.stopPropagation();
    }
    skipBlurRef.current = true;
    setDraft('');
    setIsEditing(false);
    if (value !== '') {
      onChange('');
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      handleCancel();
    } else if (e.key === 'Enter' && !multiline) {
      e.preventDefault();
      skipBlurRef.current = true;
      setIsEditing(false);
      const trimmed = draft.trim();
      if (trimmed !== value) {
        onChange(trimmed);
      }
    } else if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
      e.preventDefault();
      skipBlurRef.current = true;
      setIsEditing(false);
      const trimmed = draft.trim();
      if (trimmed !== value) {
        onChange(trimmed);
      }
    }
  };

  if (isEditing) {
    return (
      <span className="relative inline-block w-full min-w-[140px] z-30" onClick={(e) => e.stopPropagation()}>
        {multiline ? (
          <textarea
            ref={inputRef as React.RefObject<HTMLTextAreaElement>}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onBlur={handleSave}
            onKeyDown={handleKeyDown}
            placeholder={placeholder || `Type ${label || 'text'} or leave blank to remove`}
            rows={3}
            className={`w-full p-2 bg-zinc-900 border-2 border-red-500 rounded-lg text-zinc-100 font-sans text-xs focus:outline-none shadow-2xl resize-y ${className}`}
          />
        ) : (
          <input
            ref={inputRef as React.RefObject<HTMLInputElement>}
            type="text"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onBlur={handleSave}
            onKeyDown={handleKeyDown}
            placeholder={placeholder || `Type ${label || 'text'} or leave blank to remove`}
            className={`w-full px-2 py-1 bg-zinc-900 border-2 border-red-500 rounded text-zinc-100 font-sans text-xs focus:outline-none shadow-2xl ${className}`}
          />
        )}
        <span className="absolute -top-8 right-0 flex items-center gap-1 bg-zinc-950 px-1.5 py-0.5 rounded-lg border border-red-500/40 text-[10px] font-mono text-zinc-300 shadow-xl whitespace-nowrap">
          <span className="text-red-400 px-1">{label || 'Edit'}</span>
          <span
            role="button"
            tabIndex={0}
            onMouseDown={(e) => {
              e.preventDefault();
              skipBlurRef.current = true;
            }}
            onClick={(e) => {
              e.stopPropagation();
              setIsEditing(false);
              const trimmed = draft.trim();
              if (trimmed !== value) {
                onChange(trimmed);
              }
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                e.stopPropagation();
                setIsEditing(false);
                const trimmed = draft.trim();
                if (trimmed !== value) {
                  onChange(trimmed);
                }
              }
            }}
            className="p-0.5 rounded text-red-400 hover:text-white hover:bg-red-950/70 cursor-pointer inline-flex items-center"
            title="Save (Enter)"
            aria-label="Save"
          >
            <Check className="w-3 h-3" />
          </span>
          <span
            role="button"
            tabIndex={0}
            onMouseDown={(e) => {
              e.preventDefault();
              skipBlurRef.current = true;
            }}
            onClick={(e) => {
              e.stopPropagation();
              handleCancel();
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                e.stopPropagation();
                handleCancel();
              }
            }}
            className="p-0.5 rounded text-zinc-400 hover:text-white hover:bg-zinc-800 cursor-pointer inline-flex items-center"
            title="Cancel (Esc)"
            aria-label="Cancel"
          >
            <X className="w-3 h-3" />
          </span>
          {allowClear && value && (
            <span
              role="button"
              tabIndex={0}
              onMouseDown={(e) => {
                e.preventDefault();
                skipBlurRef.current = true;
              }}
              onClick={handleClear}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  e.stopPropagation();
                  handleClear();
                }
              }}
              className="px-1.5 py-0.5 rounded text-red-400 hover:text-white hover:bg-red-900/70 inline-flex items-center gap-0.5 cursor-pointer border-l border-zinc-800 ml-0.5"
              title={`${clearLabel} "${label || 'text'}"`}
              aria-label={`${clearLabel} ${label || 'text'}`}
            >
              <Trash2 className="w-2.5 h-2.5" />
              <span>{clearLabel}</span>
            </span>
          )}
        </span>
      </span>
    );
  }

  return (
    <Component
      onClick={(e) => {
        e.stopPropagation();
        setIsEditing(true);
      }}
      title={
        value
          ? `Owner: Click to edit or remove "${label || 'text'}"`
          : `Owner: Click to add "${label || 'text'}"`
      }
      className={`group/edit relative ${
        multiline ? 'inline-block w-full' : 'inline-flex items-center gap-1'
      } cursor-pointer hover:outline-dashed hover:outline-1 hover:outline-red-500/80 hover:bg-red-500/10 rounded px-1 -mx-1 transition-all ${className}`}
    >
      {value ? (
        <>
          <span>{value}</span>
          <span
            className={`${
              multiline ? 'ml-1.5 inline-flex align-middle' : 'inline-flex align-middle shrink-0'
            } items-center gap-0.5 opacity-0 group-hover/edit:opacity-100 transition-opacity`}
          >
            <Edit3 className="w-3 h-3 text-red-400" />
            {allowClear && (
              <span
                role="button"
                tabIndex={0}
                onClick={handleClear}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    e.stopPropagation();
                    handleClear();
                  }
                }}
                className="p-0.5 rounded hover:bg-red-950/90 text-zinc-400 hover:text-red-400 transition-colors cursor-pointer inline-flex items-center"
                title={`Remove "${label || 'text'}"`}
                aria-label={`Remove ${label || 'text'}`}
              >
                <Trash2 className="w-2.5 h-2.5" />
              </span>
            )}
          </span>
        </>
      ) : (
        <span className="text-[11px] font-mono text-zinc-500 hover:text-red-400 italic font-normal border border-dashed border-zinc-700/80 rounded px-1.5 py-0.5">
          + {placeholder || `Add ${label || 'text'}`}
        </span>
      )}
    </Component>
  );
};
