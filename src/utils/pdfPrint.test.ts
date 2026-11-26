import test from 'node:test';
import assert from 'node:assert/strict';
import {
  dataUrlToBlob,
  isLikelyImageUrl,
  fetchResumeBytes,
  resolvePrintableResumeAsset,
} from './pdfPrint.ts';

test('isLikelyImageUrl distinguishes images from PDFs cleanly', () => {
  assert.equal(isLikelyImageUrl('data:image/png;base64,AAAA'), true);
  assert.equal(isLikelyImageUrl('/uploads/resume-scan.webp?v=1'), true);
  assert.equal(isLikelyImageUrl('/uploads/Avinash_Resume.pdf'), false);
  assert.equal(isLikelyImageUrl('data:application/pdf;base64,JVBERi0x'), false);
});

test('dataUrlToBlob decodes base64 PDF data URI accurately', async () => {
  const sampleText = '%PDF-1.4\n1 0 obj\n<<>>\nendobj\n';
  const base64 = Buffer.from(sampleText, 'utf-8').toString('base64');
  const dataUrl = `data:application/pdf;base64,${base64}`;

  const blob = dataUrlToBlob(dataUrl);
  assert.ok(blob, 'Expected Blob from valid data URI');
  assert.equal(blob.type, 'application/pdf');
  const decodedText = await blob.text();
  assert.equal(decodedText, sampleText);

  assert.equal(dataUrlToBlob('https://example.com/resume.pdf'), null);
  assert.equal(dataUrlToBlob('data:application/pdf;base64'), null);
});

test('fetchResumeBytes and resolvePrintableResumeAsset convert data URI PDFs accurately and guard empty inputs', async () => {
  await assert.rejects(() => resolvePrintableResumeAsset(''), /No resume PDF/);
  await assert.rejects(() => fetchResumeBytes(''), /No resume PDF/);

  const sampleText = '%PDF-1.4\n%Test';
  const base64 = Buffer.from(sampleText, 'utf-8').toString('base64');
  const dataUrl = `data:application/pdf;base64,${base64}`;

  const fetched = await fetchResumeBytes(dataUrl);
  assert.equal(fetched.kind, 'pdf');
  assert.equal(Buffer.from(fetched.bytes).toString('utf-8'), sampleText);

  const asset = await resolvePrintableResumeAsset(dataUrl);
  assert.equal(asset.kind, 'pdf');
  assert.ok(asset.url.startsWith('blob:'));
  asset.revoke();
});

test('fetchResumeBytes rejects HTML 404 fallback pages when fetching /uploads paths', async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = (async () =>
    new Response('<!doctype html><html><body>SPA</body></html>', {
      status: 200,
      headers: { 'content-type': 'text/html; charset=utf-8' },
    })) as typeof fetch;

  try {
    await assert.rejects(
      () => fetchResumeBytes('/uploads/missing-resume.pdf'),
      /could not be found on the server/i
    );
  } finally {
    globalThis.fetch = originalFetch;
  }
});
