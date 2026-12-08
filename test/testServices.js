const fs = require('fs');
const path = require('path');
const {
  convertPdfToWord,
  convertWordToPdf,
  convertImagesToPdf,
  convertPdfToText,
  convertPdfToImages
} = require('../services/conversionService');
const {
  mergePdfs,
  splitPdf,
  compressPdf,
  rotatePdf,
  watermarkPdf,
  addPageNumbers,
  organizePdf
} = require('../services/pdfToolsService');
const { validateMagicBytes } = require('../services/validator');

const SAMPLES_DIR = path.join(__dirname, '..', 'public', 'assets', 'samples');
const TEST_OUTPUT_DIR = path.join(__dirname, 'output');

if (!fs.existsSync(TEST_OUTPUT_DIR)) {
  fs.mkdirSync(TEST_OUTPUT_DIR, { recursive: true });
}

async function runTests() {
  console.log('--- Starting FILEORA Document Engine Verification Suite ---');
  let passed = 0;
  let failed = 0;

  async function test(name, fn) {
    try {
      process.stdout.write(`Testing: ${name}... `);
      await fn();
      console.log('PASS ✓');
      passed++;
    } catch (err) {
      console.log(`FAIL ✗ (${err.message})`);
      console.error(err);
      failed++;
    }
  }

  const samplePdf = path.join(SAMPLES_DIR, 'sample.pdf');
  const sampleDocx = path.join(SAMPLES_DIR, 'sample.docx');
  const sampleJpg = path.join(SAMPLES_DIR, 'sample.jpg');
  const samplePng = path.join(SAMPLES_DIR, 'sample.png');

  // 1. PDF to Word
  await test('PDF to Word (.docx)', async () => {
    const out = path.join(TEST_OUTPUT_DIR, 'test-pdf-to-word.docx');
    const res = await convertPdfToWord(samplePdf, out, 'sample.pdf');
    if (!fs.existsSync(out) || fs.statSync(out).size === 0) throw new Error('Output file missing or empty');
    if (!validateMagicBytes(out, 'docx')) throw new Error('Output is not a valid DOCX archive');
    if (res.pages < 1) throw new Error('Invalid page count returned');
  });

  // 2. Word to PDF
  await test('Word (.docx) to PDF', async () => {
    const out = path.join(TEST_OUTPUT_DIR, 'test-word-to-pdf.pdf');
    const res = await convertWordToPdf(sampleDocx, out, 'sample.docx');
    if (!fs.existsSync(out) || fs.statSync(out).size === 0) throw new Error('Output file missing or empty');
    if (!validateMagicBytes(out, 'pdf')) throw new Error('Output is not a valid PDF');
  });

  // 3. Images to PDF
  await test('Images (JPG & PNG) to PDF', async () => {
    const out = path.join(TEST_OUTPUT_DIR, 'test-images-to-pdf.pdf');
    const res = await convertImagesToPdf([sampleJpg, samplePng], out, { pageSize: 'a4', orientation: 'auto' });
    if (!fs.existsSync(out) || fs.statSync(out).size === 0) throw new Error('Output file missing or empty');
    if (!validateMagicBytes(out, 'pdf')) throw new Error('Output is not a valid PDF');
    if (res.pageCount !== 2) throw new Error(`Expected 2 pages, got ${res.pageCount}`);
  });

  // 4. PDF to Text
  await test('PDF to Text (.txt)', async () => {
    const out = path.join(TEST_OUTPUT_DIR, 'test-pdf-to-text.txt');
    const res = await convertPdfToText(samplePdf, out);
    if (!fs.existsSync(out) || fs.statSync(out).size === 0) throw new Error('Output file missing or empty');
    const content = fs.readFileSync(out, 'utf8');
    if (!content.includes('FILEORA')) throw new Error('Text extraction missed key content');
    if (res.words < 20) throw new Error('Too few words extracted');
  });

  // 5. PDF to Images (ZIP archive of JPGs)
  await test('PDF to Images (Multi-page JPG archive)', async () => {
    const out = path.join(TEST_OUTPUT_DIR, 'test-pdf-to-images.zip');
    const res = await convertPdfToImages(samplePdf, out, { format: 'jpg', scale: 1.0 });
    if (!fs.existsSync(out) || fs.statSync(out).size === 0) throw new Error('Output file missing or empty');
    if (res.pagesRendered !== 2) throw new Error(`Expected 2 rendered pages, got ${res.pagesRendered}`);
  });

  // 6. Merge PDF
  await test('Merge PDF (2 documents)', async () => {
    const out = path.join(TEST_OUTPUT_DIR, 'test-merged.pdf');
    const res = await mergePdfs([samplePdf, samplePdf], out);
    if (!fs.existsSync(out) || fs.statSync(out).size === 0) throw new Error('Output file missing or empty');
    if (!validateMagicBytes(out, 'pdf')) throw new Error('Output is not a valid PDF');
    if (res.pageCount !== 4) throw new Error(`Expected 4 merged pages, got ${res.pageCount}`);
  });

  // 7. Split PDF (Ranges)
  await test('Split PDF (Range "1")', async () => {
    const out = path.join(TEST_OUTPUT_DIR, 'test-split-range.pdf');
    const res = await splitPdf(samplePdf, out, { mode: 'ranges', rangeStr: '1' });
    if (!fs.existsSync(out) || fs.statSync(out).size === 0) throw new Error('Output file missing or empty');
    if (!validateMagicBytes(out, 'pdf')) throw new Error('Output is not a valid PDF');
    if (res.pageCount !== 1) throw new Error(`Expected 1 extracted page, got ${res.pageCount}`);
  });

  // 8. Split PDF (All pages into ZIP)
  await test('Split PDF (All pages to ZIP archive)', async () => {
    const out = path.join(TEST_OUTPUT_DIR, 'test-split-all.zip');
    const res = await splitPdf(samplePdf, out, { mode: 'all' });
    if (!fs.existsSync(out) || fs.statSync(out).size === 0) throw new Error('Output file missing or empty');
    if (res.splitCount !== 2) throw new Error(`Expected 2 split pages, got ${res.splitCount}`);
  });

  // 9. Compress PDF
  await test('Compress PDF', async () => {
    const out = path.join(TEST_OUTPUT_DIR, 'test-compressed.pdf');
    const res = await compressPdf(samplePdf, out);
    if (!fs.existsSync(out) || fs.statSync(out).size === 0) throw new Error('Output file missing or empty');
    if (!validateMagicBytes(out, 'pdf')) throw new Error('Output is not a valid PDF');
  });

  // 10. Rotate PDF
  await test('Rotate PDF (90 degrees)', async () => {
    const out = path.join(TEST_OUTPUT_DIR, 'test-rotated.pdf');
    const res = await rotatePdf(samplePdf, out, 90, 'all');
    if (!fs.existsSync(out) || fs.statSync(out).size === 0) throw new Error('Output file missing or empty');
    if (!validateMagicBytes(out, 'pdf')) throw new Error('Output is not a valid PDF');
    if (res.pagesRotated !== 2) throw new Error(`Expected 2 pages rotated, got ${res.pagesRotated}`);
  });

  // 11. Watermark PDF
  await test('Watermark PDF (Diagonal text stamp)', async () => {
    const out = path.join(TEST_OUTPUT_DIR, 'test-watermarked.pdf');
    const res = await watermarkPdf(samplePdf, out, { text: 'FILEORA VERIFIED', opacity: 0.2 });
    if (!fs.existsSync(out) || fs.statSync(out).size === 0) throw new Error('Output file missing or empty');
    if (!validateMagicBytes(out, 'pdf')) throw new Error('Output is not a valid PDF');
  });

  // 12. Add Page Numbers
  await test('Add Page Numbers to PDF', async () => {
    const out = path.join(TEST_OUTPUT_DIR, 'test-numbered.pdf');
    const res = await addPageNumbers(samplePdf, out, { format: 'Page {n} of {total}', position: 'bottom-center' });
    if (!fs.existsSync(out) || fs.statSync(out).size === 0) throw new Error('Output file missing or empty');
    if (!validateMagicBytes(out, 'pdf')) throw new Error('Output is not a valid PDF');
  });

  // 13. Organize / Reorder PDF Pages
  await test('Organize PDF Pages (Reverse order [2, 1])', async () => {
    const out = path.join(TEST_OUTPUT_DIR, 'test-organized.pdf');
    const res = await organizePdf(samplePdf, out, [2, 1]);
    if (!fs.existsSync(out) || fs.statSync(out).size === 0) throw new Error('Output file missing or empty');
    if (!validateMagicBytes(out, 'pdf')) throw new Error('Output is not a valid PDF');
    if (res.newPageCount !== 2) throw new Error(`Expected 2 pages, got ${res.newPageCount}`);
  });

  console.log('\n========================================');
  console.log(`Results: ${passed} Passed, ${failed} Failed`);
  console.log('========================================');

  if (failed > 0) {
    process.exit(1);
  }
}

runTests().catch((err) => {
  console.error('Unhandled test runner error:', err);
  process.exit(1);
});
