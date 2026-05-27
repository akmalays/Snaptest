import React, { useState } from 'react';
import { Image as ImageIcon, X, Upload, Loader2, Check } from 'lucide-react';
import { Input, Label } from './index';
import { useToast } from '../../hooks/useToast';

/**
 * Reusable image-upload primitives for question editors.
 *
 * The image data path is intentionally simple: read the file as a data URL
 * (base64) and stuff it into the JSON column. No Supabase Storage round-trip.
 *
 * Trade-offs:
 *  + Zero infra setup, works the moment a quiz row is inserted.
 *  + Survives RLS as part of the same row (no cross-bucket policies).
 *  − Bloats the row size; we hard-cap each image at 500KB to keep payloads
 *    manageable.
 *  − Less efficient when the same image is reused across many rows.
 *
 * Used by CustomTestBuilder and the Question Bank alike. Move to Storage
 * later if/when row size becomes a real problem.
 */

const MAX_IMAGE_BYTES = 500 * 1024;
const ALLOWED_TYPES = ['image/jpeg', 'image/jpg', 'image/png'];

/**
 * Hook returning a stable handler that converts a File to a data-URL string,
 * surfacing user-friendly errors via toast.
 */
export function useImageUpload() {
  const { toast } = useToast();
  return React.useCallback(
    (file: File): Promise<string> => {
      return new Promise((resolve, reject) => {
        if (file.size > MAX_IMAGE_BYTES) {
          toast({
            type: 'error',
            title: 'Image too large',
            description: 'Maximum 500KB per image. Compress and try again.',
          });
          reject(new Error('File too large'));
          return;
        }
        if (!ALLOWED_TYPES.includes(file.type)) {
          toast({
            type: 'error',
            title: 'Unsupported format',
            description: 'Use JPG or PNG.',
          });
          reject(new Error('Invalid file type'));
          return;
        }
        const reader = new FileReader();
        reader.readAsDataURL(file);
        reader.onload = () => resolve(reader.result as string);
        reader.onerror = (err) => reject(err);
      });
    },
    [toast],
  );
}

// ─── Upload button ──────────────────────────────────────────────
export function UploadButton({
  onUpload,
  onResult,
  size = 'md',
}: {
  onUpload: (file: File) => Promise<string>;
  onResult: (url: string) => void;
  size?: 'sm' | 'md';
}) {
  const [isUploading, setIsUploading] = useState(false);
  const isSm = size === 'sm';

  return (
    <label
      className={`shrink-0 cursor-pointer inline-flex items-center justify-center gap-1.5 rounded-md border border-[var(--color-border)] bg-[var(--color-surface-1)] hover:bg-[var(--color-surface-2)] hover:border-[var(--color-border-strong)] text-[var(--color-text-muted)] hover:text-[var(--color-text)] font-medium transition-colors ${
        isSm ? 'h-8 px-2.5 text-xs' : 'h-9 px-3 text-sm'
      } ${isUploading ? 'opacity-60 pointer-events-none' : ''}`}
    >
      {isUploading ? (
        <Loader2 className={`${isSm ? 'w-3 h-3' : 'w-3.5 h-3.5'} animate-spin`} />
      ) : (
        <Upload className={isSm ? 'w-3 h-3' : 'w-3.5 h-3.5'} />
      )}
      {!isSm && <span>Upload</span>}
      <input
        type="file"
        className="hidden"
        accept="image/png, image/jpeg, image/jpg"
        onChange={async (e) => {
          const file = e.target.files?.[0];
          if (!file) return;
          setIsUploading(true);
          try {
            const base64 = await onUpload(file);
            onResult(base64);
          } catch (_err) {
            /* toast handled in onUpload */
          } finally {
            setIsUploading(false);
            e.target.value = '';
          }
        }}
      />
    </label>
  );
}

// ─── Image field (question-level) ───────────────────────────────
export function ImageField({
  label,
  imageUrl,
  onChange,
  onUpload,
}: {
  label: string;
  imageUrl?: string;
  onChange: (url: string) => void;
  onUpload: (file: File) => Promise<string>;
}) {
  return (
    <div>
      <Label className="flex items-center gap-1.5">
        <ImageIcon className="w-3 h-3" />
        {label}
        <span className="text-[var(--color-text-subtle)] font-normal">· optional</span>
      </Label>

      {imageUrl ? (
        <div className="flex items-start gap-3">
          <div className="relative w-24 h-24 sm:w-32 sm:h-32 rounded-md overflow-hidden border border-[var(--color-border)] bg-[var(--color-surface-2)] shrink-0">
            <img
              src={imageUrl}
              alt="Preview"
              className="w-full h-full object-contain"
            />
            <button
              onClick={() => onChange('')}
              className="absolute top-1 right-1 w-6 h-6 rounded-md bg-[var(--color-bg)]/80 hover:bg-[var(--color-danger)] hover:text-white text-[var(--color-text)] flex items-center justify-center transition-colors"
              aria-label="Remove image"
            >
              <X className="w-3 h-3" />
            </button>
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-xs text-[var(--color-text-dim)] truncate">
              {imageUrl.startsWith('data:') ? 'Uploaded image' : imageUrl}
            </p>
            <button
              onClick={() => onChange('')}
              className="text-xs text-[var(--color-text-muted)] hover:text-[var(--color-text)] transition-colors mt-1"
            >
              Replace
            </button>
          </div>
        </div>
      ) : (
        <div className="flex items-center gap-2">
          <Input
            placeholder="Paste image URL"
            value={imageUrl || ''}
            onChange={(e) => onChange(e.target.value)}
            className="flex-1"
          />
          <UploadButton onUpload={onUpload} onResult={onChange} />
        </div>
      )}
    </div>
  );
}

// ─── Option row (with optional image per option) ───────────────
export function OptionRow({
  letter,
  value,
  imageUrl,
  isCorrect,
  canRemove = false,
  onMarkCorrect,
  onChangeText,
  onChangeImage,
  onRemove,
  onUpload,
}: {
  key?: string | number;
  letter: string;
  value: string;
  imageUrl?: string;
  isCorrect: boolean;
  canRemove?: boolean;
  onMarkCorrect: () => void;
  onChangeText: (text: string) => void;
  onChangeImage: (url: string) => void;
  onRemove?: () => void;
  onUpload: (file: File) => Promise<string>;
}) {
  const [showImage, setShowImage] = useState<boolean>(!!imageUrl);

  return (
    <div
      className={`rounded-md border transition-colors ${
        isCorrect
          ? 'border-[var(--color-success)]/50 bg-[var(--color-success)]/5'
          : 'border-[var(--color-border)] bg-[var(--color-surface-1)]'
      }`}
    >
      <div className="flex items-stretch gap-2 p-2">
        <button
          type="button"
          onClick={onMarkCorrect}
          className={`shrink-0 w-9 h-9 rounded-md border flex items-center justify-center transition-colors ${
            isCorrect
              ? 'bg-[var(--color-success)] border-[var(--color-success)] text-white'
              : 'border-[var(--color-border-strong)] text-[var(--color-text-dim)] hover:border-[var(--color-text-muted)] hover:text-[var(--color-text)]'
          }`}
          aria-label={`Mark option ${letter} as correct`}
          title={isCorrect ? 'Correct answer' : 'Mark as correct'}
        >
          {isCorrect ? (
            <Check className="w-3.5 h-3.5" />
          ) : (
            <span className="text-xs font-medium">{letter}</span>
          )}
        </button>

        <input
          type="text"
          placeholder={`Option ${letter}`}
          value={value}
          onChange={(e) => onChangeText(e.target.value)}
          className="flex-1 min-w-0 h-9 px-3 rounded-md bg-transparent border border-transparent text-sm text-[var(--color-text)] placeholder:text-[var(--color-text-subtle)] focus:bg-[var(--color-surface-2)] focus:border-[var(--color-border-strong)] focus:outline-none transition-colors"
        />

        {!showImage && !imageUrl && (
          <button
            type="button"
            onClick={() => setShowImage(true)}
            className="shrink-0 w-9 h-9 rounded-md text-[var(--color-text-dim)] hover:text-[var(--color-text)] hover:bg-[var(--color-surface-2)] transition-colors flex items-center justify-center"
            title="Add image to this option"
            aria-label={`Add image to option ${letter}`}
          >
            <ImageIcon className="w-3.5 h-3.5" />
          </button>
        )}

        {canRemove && onRemove && (
          <button
            type="button"
            onClick={onRemove}
            className="shrink-0 w-9 h-9 rounded-md text-[var(--color-text-dim)] hover:text-[var(--color-danger)] hover:bg-[var(--color-surface-2)] transition-colors flex items-center justify-center"
            title="Remove option"
            aria-label={`Remove option ${letter}`}
          >
            <X className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      {(showImage || imageUrl) && (
        <div className="px-2 pb-2">
          <div className="ml-11 space-y-2">
            {imageUrl ? (
              <div className="flex items-start gap-2">
                <div className="relative w-16 h-16 rounded border border-[var(--color-border)] overflow-hidden bg-[var(--color-surface-2)] shrink-0">
                  <img
                    src={imageUrl}
                    alt={`Option ${letter}`}
                    className="w-full h-full object-contain"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => {
                    onChangeImage('');
                    setShowImage(false);
                  }}
                  className="text-xs text-[var(--color-text-muted)] hover:text-[var(--color-danger)] transition-colors mt-1"
                >
                  Remove image
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  placeholder="Image URL"
                  value={imageUrl || ''}
                  onChange={(e) => onChangeImage(e.target.value)}
                  className="flex-1 h-8 px-2 rounded bg-[var(--color-surface-2)] border border-[var(--color-border)] text-xs text-[var(--color-text)] placeholder:text-[var(--color-text-subtle)] focus:outline-none focus:border-[var(--color-border-strong)]"
                />
                <UploadButton
                  onUpload={onUpload}
                  onResult={onChangeImage}
                  size="sm"
                />
                <button
                  type="button"
                  onClick={() => setShowImage(false)}
                  className="text-xs text-[var(--color-text-dim)] hover:text-[var(--color-text)] transition-colors"
                >
                  Cancel
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
