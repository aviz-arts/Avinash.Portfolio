export interface PrintablePdfAsset {
  url: string;
  revoke: () => void;
  kind: 'pdf' | 'image';
}

export interface FetchedResumeBytes {
  bytes: Uint8Array<ArrayBuffer>;
  kind: 'pdf' | 'image';
  mime: string;
}

export function isLikelyImageUrl(url: string): boolean {
  const clean = url.trim().toLowerCase();
  if (clean.startsWith('data:image/')) return true;
  const withoutQuery = clean.split(/[?#]/)[0];
  return /\.(png|jpe?g|webp|gif|svg)$/i.test(withoutQuery);
}

/**
 * Converts a base64 or URL-encoded data URI into a Blob.
 */
export function dataUrlToBlob(dataUrl: string): Blob | null {
  if (typeof dataUrl !== 'string' || !dataUrl.startsWith('data:')) {
    return null;
  }

  const commaIdx = dataUrl.indexOf(',');
  if (commaIdx === -1) return null;

  const header = dataUrl.slice(5, commaIdx);
  const payload = dataUrl.slice(commaIdx + 1);
  const isBase64 = /;base64/i.test(header);
  const rawMime = header.split(';')[0].trim();
  const mime = rawMime || 'application/pdf';

  try {
    if (isBase64) {
      const cleaned = payload.replace(/\s+/g, '');
      const binary = atob(cleaned);
      const bytes = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i++) {
        bytes[i] = binary.charCodeAt(i);
      }
      return new Blob([bytes], { type: mime });
    }

    const decoded = decodeURIComponent(payload);
    return new Blob([decoded], { type: mime });
  } catch {
    return null;
  }
}

/**
 * Fetches raw bytes for an uploaded resume PDF (data URI, blob URL, /uploads path, or URL),
 * rejecting HTML 404 SPA fallbacks so corrupted/missing files fail explicitly.
 */
export async function fetchResumeBytes(sourceUrl: string): Promise<FetchedResumeBytes> {
  const trimmed = (sourceUrl || '').trim();
  if (!trimmed) {
    throw new Error('No resume PDF file URL is available.');
  }

  const kind: 'pdf' | 'image' = isLikelyImageUrl(trimmed) ? 'image' : 'pdf';

  if (trimmed.startsWith('data:')) {
    const blob = dataUrlToBlob(trimmed);
    if (!blob || blob.size === 0) {
      throw new Error('Uploaded resume data could not be decoded.');
    }
    const buffer = await blob.arrayBuffer();
    return {
      bytes: new Uint8Array(buffer),
      kind,
      mime: blob.type || (kind === 'image' ? 'image/png' : 'application/pdf'),
    };
  }

  const response = await fetch(trimmed, { credentials: 'same-origin' });
  if (!response.ok) {
    throw new Error(`Resume file request returned HTTP ${response.status}.`);
  }

  const contentType = (response.headers.get('content-type') || '').toLowerCase();
  if (contentType.includes('text/html')) {
    throw new Error('Uploaded resume PDF could not be found on the server.');
  }

  const buffer = await response.arrayBuffer();
  if (buffer.byteLength === 0) {
    throw new Error('Uploaded resume PDF file is empty.');
  }

  return {
    bytes: new Uint8Array(buffer),
    kind: contentType.startsWith('image/') ? 'image' : kind,
    mime:
      kind === 'image' || contentType.startsWith('image/')
        ? contentType || 'image/png'
        : 'application/pdf',
  };
}

/**
 * Downloads the exact uploaded resume file via a temporary same-origin Blob URL
 * when encoded as a data URI (avoiding Chrome's ~2MB data-URI download truncation).
 */
export async function downloadResumeFile(sourceUrl: string, filename: string): Promise<void> {
  const targetName = filename || 'Avinash_Game_Designer_Lighting_Artist_Resume.pdf';
  const trimmed = (sourceUrl || '').trim();
  if (!trimmed) {
    throw new Error('No resume file URL available to download.');
  }

  let href = trimmed;
  let shouldRevoke = false;

  if (trimmed.startsWith('data:')) {
    const blob = dataUrlToBlob(trimmed);
    if (blob && blob.size > 0) {
      href = URL.createObjectURL(blob);
      shouldRevoke = true;
    }
  } else if (trimmed.startsWith('/')) {
    try {
      const fetched = await fetchResumeBytes(trimmed);
      const blob = new Blob([fetched.bytes], { type: fetched.mime });
      href = URL.createObjectURL(blob);
      shouldRevoke = true;
    } catch {
      href = trimmed;
    }
  }

  const a = document.createElement('a');
  a.href = href;
  a.download = targetName;
  a.rel = 'noopener';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);

  if (shouldRevoke) {
    window.setTimeout(() => URL.revokeObjectURL(href), 15_000);
  }
}

export async function resolvePrintableResumeAsset(sourceUrl: string): Promise<PrintablePdfAsset> {
  const fetched = await fetchResumeBytes(sourceUrl);
  const blob = new Blob([fetched.bytes], { type: fetched.mime });
  const objectUrl = URL.createObjectURL(blob);
  return {
    url: objectUrl,
    revoke: () => URL.revokeObjectURL(objectUrl),
    kind: fetched.kind,
  };
}
