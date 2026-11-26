export interface PrintablePdfAsset {
  url: string;
  revoke: () => void;
  kind: 'pdf' | 'image';
}

export function isLikelyImageUrl(url: string): boolean {
  const clean = url.trim().toLowerCase();
  if (clean.startsWith('data:image/')) return true;
  const withoutQuery = clean.split(/[?#]/)[0];
  return /\.(png|jpe?g|webp|gif|svg)$/i.test(withoutQuery);
}

/**
 * Converts a base64 or URL-encoded data URI into a Blob so it can be
 * served as a same-origin blob: URL inside a print iframe or viewer.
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
 * Resolves an uploaded resume PDF (data URI, /uploads/... path, blob URL, or HTTPS URL)
 * into a same-origin blob URL whenever possible so browser PDF print & preview work reliably.
 */
export async function resolvePrintableResumeAsset(sourceUrl: string): Promise<PrintablePdfAsset> {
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
    const objectUrl = URL.createObjectURL(blob);
    return {
      url: objectUrl,
      revoke: () => URL.revokeObjectURL(objectUrl),
      kind,
    };
  }

  if (trimmed.startsWith('blob:')) {
    return {
      url: trimmed,
      revoke: () => {},
      kind,
    };
  }

  try {
    const response = await fetch(trimmed, { credentials: 'same-origin' });
    if (!response.ok) {
      throw new Error(`Resume file request returned HTTP ${response.status}.`);
    }

    const contentType = (response.headers.get('content-type') || '').toLowerCase();
    // Guard against Vite/Express SPA fallback returning index.html for missing /uploads files
    if (contentType.includes('text/html')) {
      throw new Error('Uploaded resume PDF could not be found on the server.');
    }

    const buffer = await response.arrayBuffer();
    if (buffer.byteLength === 0) {
      throw new Error('Uploaded resume PDF file is empty.');
    }

    const resolvedMime =
      kind === 'image'
        ? contentType || 'image/png'
        : contentType.includes('pdf')
        ? 'application/pdf'
        : 'application/pdf';

    const blob = new Blob([buffer], { type: resolvedMime });
    const objectUrl = URL.createObjectURL(blob);
    return {
      url: objectUrl,
      revoke: () => URL.revokeObjectURL(objectUrl),
      kind,
    };
  } catch (err) {
    // Allow cross-origin https:// links that block fetch() CORS to load directly inside the viewer
    if (/^https?:\/\//i.test(trimmed) && err instanceof TypeError) {
      return {
        url: trimmed,
        revoke: () => {},
        kind,
      };
    }
    throw err instanceof Error ? err : new Error('Unable to load uploaded resume PDF for printing.');
  }
}

/**
 * Loads the resolved asset into a hidden 1x1 offscreen iframe and triggers the browser's
 * native print dialog for that document (without invoking window.open or printing the host page).
 */
export function printAssetInHiddenIframe(asset: PrintablePdfAsset): Promise<void> {
  return new Promise((resolve, reject) => {
    if (typeof document === 'undefined') {
      reject(new Error('Document environment is not available for printing.'));
      return;
    }

    const iframe = document.createElement('iframe');
    iframe.setAttribute('aria-hidden', 'true');
    iframe.tabIndex = -1;
    iframe.style.position = 'fixed';
    iframe.style.right = '0';
    iframe.style.bottom = '0';
    iframe.style.width = '1px';
    iframe.style.height = '1px';
    iframe.style.border = '0';
    iframe.style.opacity = '0';
    iframe.style.pointerEvents = 'none';
    iframe.style.zIndex = '-1';

    let settled = false;
    let printTriggered = false;
    let fallbackCleanupTimer: number | null = null;
    let loadTimeoutTimer: number | null = null;

    const cleanupNow = () => {
      if (fallbackCleanupTimer !== null) {
        window.clearTimeout(fallbackCleanupTimer);
        fallbackCleanupTimer = null;
      }
      if (loadTimeoutTimer !== null) {
        window.clearTimeout(loadTimeoutTimer);
        loadTimeoutTimer = null;
      }
      if (iframe.parentNode) {
        iframe.parentNode.removeChild(iframe);
      }
      asset.revoke();
    };

    const scheduleDelayedCleanup = () => {
      if (fallbackCleanupTimer !== null) {
        window.clearTimeout(fallbackCleanupTimer);
      }
      // Keep the blob URL alive long enough for Chromium/Firefox print preview to finish spooling
      fallbackCleanupTimer = window.setTimeout(cleanupNow, 90_000);
    };

    const fail = (err: unknown) => {
      if (settled) return;
      settled = true;
      cleanupNow();
      reject(err instanceof Error ? err : new Error('Failed to trigger PDF print dialog.'));
    };

    loadTimeoutTimer = window.setTimeout(() => {
      if (!printTriggered) {
        fail(new Error('Timed out preparing the uploaded PDF for printing.'));
      }
    }, 10_000);

    iframe.onload = () => {
      if (printTriggered) return;
      printTriggered = true;
      if (loadTimeoutTimer !== null) {
        window.clearTimeout(loadTimeoutTimer);
        loadTimeoutTimer = null;
      }

      // Brief delay allows Chromium's PDF viewer plugin to mount before calling print()
      window.setTimeout(() => {
        try {
          const win = iframe.contentWindow;
          if (!win) {
            fail(new Error('Unable to access PDF print frame.'));
            return;
          }

          try {
            win.addEventListener(
              'afterprint',
              () => {
                window.setTimeout(cleanupNow, 1500);
              },
              { once: true }
            );
          } catch {
            // Some browsers restrict listener attachment on PDF viewer windows; timeout cleanup still handles it.
          }

          win.focus();
          win.print();
          scheduleDelayedCleanup();

          if (!settled) {
            settled = true;
            resolve();
          }
        } catch (err) {
          fail(err);
        }
      }, 320);
    };

    iframe.onerror = () => {
      fail(new Error('Failed to load the uploaded PDF into the print frame.'));
    };

    document.body.appendChild(iframe);

    if (asset.kind === 'image') {
      const safeSrc = asset.url.replace(/"/g, '&quot;');
      iframe.srcdoc = `<!doctype html><html><head><style>@page{margin:10mm;}body{margin:0;display:flex;justify-content:center;align-items:flex-start;background:#fff;}img{max-width:100%;height:auto;}</style></head><body><img src="${safeSrc}" alt="Resume" /></body></html>`;
    } else {
      iframe.src = asset.url;
    }
  });
}
