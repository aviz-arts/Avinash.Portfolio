import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import { fetchResumeBytes } from './pdfPrint';

let workerConfigured = false;

function ensurePdfWorker(): void {
  if (!workerConfigured) {
    pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;
    workerConfigured = true;
  }
}

export interface RenderedPdfPage {
  pageNumber: number;
  url: string;
  width: number;
  height: number;
}

export interface RenderedPdfDocument {
  pages: RenderedPdfPage[];
  revokeAll: () => void;
}

/**
 * Renders every page of an uploaded PDF (or single-page image) into crisp white-backed
 * high-DPI PNG Blob URLs so browser Preview and window.print() output the exact uploaded
 * document reliably across all browsers and embedded iframes.
 */
export async function renderUploadedResumePages(sourceUrl: string): Promise<RenderedPdfDocument> {
  const fetched = await fetchResumeBytes(sourceUrl);

  if (fetched.kind === 'image') {
    const blob = new Blob([fetched.bytes], { type: fetched.mime });
    const objectUrl = URL.createObjectURL(blob);
    return {
      pages: [{ pageNumber: 1, url: objectUrl, width: 0, height: 0 }],
      revokeAll: () => URL.revokeObjectURL(objectUrl),
    };
  }

  ensurePdfWorker();

  const loadingTask = pdfjsLib.getDocument({ data: fetched.bytes });
  const pdfDoc = await loadingTask.promise;
  const pages: RenderedPdfPage[] = [];
  const objectUrls: string[] = [];

  try {
    for (let pageNumber = 1; pageNumber <= pdfDoc.numPages; pageNumber++) {
      const page = await pdfDoc.getPage(pageNumber);
      const baseViewport = page.getViewport({ scale: 1 });
      // Target ~1800px wide (~220-250 DPI for US Letter/A4) capped for crisp speed & safety
      const targetScale = Math.min(3.0, Math.max(2.0, 1800 / Math.max(1, baseViewport.width)));
      const viewport = page.getViewport({ scale: targetScale });

      const canvas = document.createElement('canvas');
      canvas.width = Math.ceil(viewport.width);
      canvas.height = Math.ceil(viewport.height);

      const context = canvas.getContext('2d');
      if (!context) {
        throw new Error('Could not acquire 2D canvas context for PDF rendering.');
      }

      // Solid white backing guarantees clean printing even for transparent PDFs
      context.fillStyle = '#ffffff';
      context.fillRect(0, 0, canvas.width, canvas.height);

      await page.render({
        canvasContext: context,
        canvas,
        viewport,
      }).promise;

      const blob = await new Promise<Blob>((resolve, reject) => {
        canvas.toBlob(
          (result) => {
            if (result) resolve(result);
            else reject(new Error(`Failed to encode PDF page ${pageNumber}.`));
          },
          'image/png'
        );
      });

      const pageUrl = URL.createObjectURL(blob);
      objectUrls.push(pageUrl);
      pages.push({
        pageNumber,
        url: pageUrl,
        width: viewport.width,
        height: viewport.height,
      });

      // Release GPU/canvas backing immediately
      canvas.width = 0;
      canvas.height = 0;
      page.cleanup();
    }
  } catch (err) {
    objectUrls.forEach((u) => URL.revokeObjectURL(u));
    await loadingTask.destroy().catch(() => {});
    throw err;
  }

  await loadingTask.destroy().catch(() => {});

  return {
    pages,
    revokeAll: () => {
      objectUrls.forEach((u) => URL.revokeObjectURL(u));
    },
  };
}
