const fs = require('fs');
const path = require('path');

const BASE_URL = 'http://localhost:3000';
const SAMPLES_DIR = path.join(__dirname, '..', 'public', 'assets', 'samples');

async function runApiTests() {
  console.log('--- Starting FILEORA API Integration Tests ---');
  let passed = 0;
  let failed = 0;

  async function test(name, fn) {
    try {
      process.stdout.write(`API Test: ${name}... `);
      await fn();
      console.log('PASS ✓');
      passed++;
    } catch (err) {
      console.log(`FAIL ✗ (${err.message})`);
      console.error(err);
      failed++;
    }
  }

  // 1. Health check
  await test('GET /api/health', async () => {
    const res = await fetch(`${BASE_URL}/api/health`);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    if (data.status !== 'healthy' || data.product !== 'FILEORA') throw new Error('Invalid health payload');
  });

  // 2. Tools metadata
  await test('GET /api/tools', async () => {
    const res = await fetch(`${BASE_URL}/api/tools`);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    if (!data.success || !Array.isArray(data.tools) || data.tools.length < 10) throw new Error('Invalid tools payload');
  });

  // Helper for multipart uploads using native fetch FormData
  const samplePdfBuffer = fs.readFileSync(path.join(SAMPLES_DIR, 'sample.pdf'));
  const sampleDocxBuffer = fs.readFileSync(path.join(SAMPLES_DIR, 'sample.docx'));
  const sampleJpgBuffer = fs.readFileSync(path.join(SAMPLES_DIR, 'sample.jpg'));

  // 3. POST /api/convert/pdf-to-word
  let wordFileId = '';
  await test('POST /api/convert/pdf-to-word', async () => {
    const form = new FormData();
    form.append('file', new Blob([samplePdfBuffer], { type: 'application/pdf' }), 'sample.pdf');

    const res = await fetch(`${BASE_URL}/api/convert/pdf-to-word`, { method: 'POST', body: form });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    if (!data.success || !data.fileId || !data.filename.endsWith('.docx')) {
      throw new Error(`Unexpected payload: ${JSON.stringify(data)}`);
    }
    wordFileId = data.fileId;
  });

  // 4. Download converted DOCX
  await test('GET /api/download/:fileId (DOCX)', async () => {
    const res = await fetch(`${BASE_URL}/api/download/${wordFileId}`);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const buf = await res.arrayBuffer();
    const bytes = new Uint8Array(buf);
    // Check PK.. magic bytes
    if (bytes[0] !== 0x50 || bytes[1] !== 0x4B) throw new Error('Downloaded file is not a valid DOCX ZIP');
  });

  // 5. POST /api/convert/word-to-pdf
  let pdfFileId = '';
  await test('POST /api/convert/word-to-pdf', async () => {
    const form = new FormData();
    form.append('file', new Blob([sampleDocxBuffer], { type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' }), 'sample.docx');

    const res = await fetch(`${BASE_URL}/api/convert/word-to-pdf`, { method: 'POST', body: form });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    if (!data.success || !data.fileId || !data.filename.endsWith('.pdf')) {
      throw new Error(`Unexpected payload: ${JSON.stringify(data)}`);
    }
    pdfFileId = data.fileId;
  });

  // 6. Download converted PDF
  await test('GET /api/download/:fileId (PDF)', async () => {
    const res = await fetch(`${BASE_URL}/api/download/${pdfFileId}`);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const buf = await res.arrayBuffer();
    const bytes = new Uint8Array(buf);
    // Check %PDF magic bytes
    if (bytes[0] !== 0x25 || bytes[1] !== 0x50 || bytes[2] !== 0x44 || bytes[3] !== 0x46) {
      throw new Error('Downloaded file is not a valid PDF');
    }
  });

  // 7. POST /api/pdf/merge
  await test('POST /api/pdf/merge (2 files)', async () => {
    const form = new FormData();
    form.append('files', new Blob([samplePdfBuffer], { type: 'application/pdf' }), 'sample1.pdf');
    form.append('files', new Blob([samplePdfBuffer], { type: 'application/pdf' }), 'sample2.pdf');

    const res = await fetch(`${BASE_URL}/api/pdf/merge`, { method: 'POST', body: form });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    if (!data.success || data.pageCount !== 4) throw new Error(`Merge failed: ${JSON.stringify(data)}`);
  });

  // 8. POST /api/pdf/compress
  await test('POST /api/pdf/compress', async () => {
    const form = new FormData();
    form.append('file', new Blob([samplePdfBuffer], { type: 'application/pdf' }), 'sample.pdf');
    form.append('level', 'recommended');

    const res = await fetch(`${BASE_URL}/api/pdf/compress`, { method: 'POST', body: form });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    if (!data.success || !data.fileId) throw new Error(`Compression failed: ${JSON.stringify(data)}`);
  });

  // 9. POST /api/convert/jpg-to-pdf
  await test('POST /api/convert/jpg-to-pdf', async () => {
    const form = new FormData();
    form.append('files', new Blob([sampleJpgBuffer], { type: 'image/jpeg' }), 'sample.jpg');
    form.append('pageSize', 'a4');

    const res = await fetch(`${BASE_URL}/api/convert/jpg-to-pdf`, { method: 'POST', body: form });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    if (!data.success || !data.fileId) throw new Error(`JPG to PDF failed: ${JSON.stringify(data)}`);
  });

  // 10. Security: Path traversal rejection
  await test('Security: Path traversal rejection on /api/download/..', async () => {
    const res = await fetch(`${BASE_URL}/api/download/../../etc/passwd`);
    if (res.status !== 400 && res.status !== 404) throw new Error(`Expected 400/404, got ${res.status}`);
  });

  // 11. Security: Reject wrong file signature
  await test('Security: Reject file with fake extension', async () => {
    const form = new FormData();
    form.append('file', new Blob(['This is clearly not a pdf'], { type: 'application/pdf' }), 'fake.pdf');

    const res = await fetch(`${BASE_URL}/api/convert/pdf-to-word`, { method: 'POST', body: form });
    if (res.status === 200) throw new Error('Server accepted file with fake extension and invalid magic bytes!');
    const data = await res.json();
    if (data.success) throw new Error('Expected failure response');
  });

  console.log('\n========================================');
  console.log(`API Results: ${passed} Passed, ${failed} Failed`);
  console.log('========================================');

  if (failed > 0) process.exit(1);
}

runApiTests().catch((err) => {
  console.error('Unhandled API test error:', err);
  process.exit(1);
});
