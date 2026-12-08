const express = require('express');
const cors = require('cors');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');

const {
  validateUpload,
  sanitizeFilename,
  MAX_FILE_SIZE
} = require('./services/validator');

const {
  registerOutputFile,
  getOutputFile,
  removeFile,
  startCleanupSchedule,
  UPLOADS_DIR,
  OUTPUTS_DIR
} = require('./services/cleanupService');

const {
  convertPdfToWord,
  convertWordToPdf,
  convertImagesToPdf,
  convertPdfToText,
  convertPdfToImages
} = require('./services/conversionService');

const {
  mergePdfs,
  splitPdf,
  compressPdf,
  rotatePdf,
  watermarkPdf,
  addPageNumbers,
  organizePdf,
  protectPdf
} = require('./services/pdfToolsService');

const app = express();
const PORT = process.env.PORT || 3000;

// Ensure directories exist
if (!fs.existsSync(UPLOADS_DIR)) fs.mkdirSync(UPLOADS_DIR, { recursive: true });
if (!fs.existsSync(OUTPUTS_DIR)) fs.mkdirSync(OUTPUTS_DIR, { recursive: true });

// Start 15-minute file cleanup daemon
startCleanupSchedule();

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Serve static assets
app.use(express.static(path.join(__dirname, 'public')));

// Configure Multer storage with UUIDs
const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, UPLOADS_DIR),
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    const unique = crypto.randomUUID();
    cb(null, `${unique}${ext}`);
  }
});

const upload = multer({
  storage,
  limits: { fileSize: MAX_FILE_SIZE }
});

// Helper for error responses
function handleApiError(res, err, defaultMsg = 'Processing failed') {
  console.error('API Error:', err);
  const message = err.message || defaultMsg;
  res.status(400).json({ success: false, error: message });
}

// ==========================================
// TOOL REGISTRY
// ==========================================
const TOOLS_METADATA = [
  {
    id: 'pdf-to-word',
    title: 'PDF to Word',
    category: 'convert-from-pdf',
    description: 'Convert PDF documents to editable Microsoft Word DOCX files with text formatting and headings.',
    accept: ['.pdf'],
    acceptTypes: 'pdf',
    multiple: false,
    endpoint: '/api/convert/pdf-to-word',
    outputFormat: 'docx',
    popular: true,
    badge: 'Popular'
  },
  {
    id: 'word-to-pdf',
    title: 'Word to PDF',
    category: 'convert-to-pdf',
    description: 'Transform DOCX Word documents into clean, standard vector PDFs ready for printing and sharing.',
    accept: ['.docx'],
    acceptTypes: 'docx',
    multiple: false,
    endpoint: '/api/convert/word-to-pdf',
    outputFormat: 'pdf',
    popular: true,
    badge: 'Popular'
  },
  {
    id: 'jpg-to-pdf',
    title: 'JPG to PDF',
    category: 'convert-to-pdf',
    description: 'Turn one or multiple JPG images into a single formatted PDF document with customizable margins and orientation.',
    accept: ['.jpg', '.jpeg'],
    acceptTypes: 'jpg, jpeg',
    multiple: true,
    endpoint: '/api/convert/jpg-to-pdf',
    outputFormat: 'pdf',
    popular: true,
    badge: 'Popular'
  },
  {
    id: 'png-to-pdf',
    title: 'PNG to PDF',
    category: 'convert-to-pdf',
    description: 'Convert PNG images to PDF while preserving clean image clarity and transparency.',
    accept: ['.png'],
    acceptTypes: 'png',
    multiple: true,
    endpoint: '/api/convert/png-to-pdf',
    outputFormat: 'pdf',
    popular: false
  },
  {
    id: 'merge-pdf',
    title: 'Merge PDF',
    category: 'organize-pdf',
    description: 'Combine multiple PDF files into a single unified document in any order you choose.',
    accept: ['.pdf'],
    acceptTypes: 'pdf',
    multiple: true,
    endpoint: '/api/pdf/merge',
    outputFormat: 'pdf',
    popular: true,
    badge: 'Popular'
  },
  {
    id: 'split-pdf',
    title: 'Split PDF',
    category: 'organize-pdf',
    description: 'Extract specific pages, page ranges, or separate every single page into individual files.',
    accept: ['.pdf'],
    acceptTypes: 'pdf',
    multiple: false,
    endpoint: '/api/pdf/split',
    outputFormat: 'pdf',
    popular: true,
    badge: 'Popular'
  },
  {
    id: 'compress-pdf',
    title: 'Compress PDF',
    category: 'compress-pdf',
    description: 'Reduce the file size of your PDF documents while maintaining readability and vector clarity.',
    accept: ['.pdf'],
    acceptTypes: 'pdf',
    multiple: false,
    endpoint: '/api/pdf/compress',
    outputFormat: 'pdf',
    popular: true,
    badge: 'Popular'
  },
  {
    id: 'pdf-to-jpg',
    title: 'PDF to JPG',
    category: 'convert-from-pdf',
    description: 'Extract high-resolution JPG images of each page from your PDF document.',
    accept: ['.pdf'],
    acceptTypes: 'pdf',
    multiple: false,
    endpoint: '/api/convert/pdf-to-jpg',
    outputFormat: 'zip',
    popular: true,
    badge: 'Popular'
  },
  {
    id: 'pdf-to-text',
    title: 'PDF to Text',
    category: 'convert-from-pdf',
    description: 'Extract raw text, paragraphs, and word metrics from your PDF into a clean plain text document.',
    accept: ['.pdf'],
    acceptTypes: 'pdf',
    multiple: false,
    endpoint: '/api/convert/pdf-to-text',
    outputFormat: 'txt',
    popular: false
  },
  {
    id: 'rotate-pdf',
    title: 'Rotate PDF',
    category: 'organize-pdf',
    description: 'Rotate your PDF pages 90°, 180°, or 270° clockwise to fix landscape or inverted scans.',
    accept: ['.pdf'],
    acceptTypes: 'pdf',
    multiple: false,
    endpoint: '/api/pdf/rotate',
    outputFormat: 'pdf',
    popular: false
  },
  {
    id: 'watermark-pdf',
    title: 'Watermark PDF',
    category: 'security',
    description: 'Stamp custom diagonal or centered text watermarks with transparency onto your PDF pages.',
    accept: ['.pdf'],
    acceptTypes: 'pdf',
    multiple: false,
    endpoint: '/api/pdf/watermark',
    outputFormat: 'pdf',
    popular: false
  },
  {
    id: 'add-page-numbers',
    title: 'Add Page Numbers',
    category: 'edit-pdf',
    description: 'Insert clear page numbers across your PDF pages with customizable positioning and numbering formats.',
    accept: ['.pdf'],
    acceptTypes: 'pdf',
    multiple: false,
    endpoint: '/api/pdf/page-numbers',
    outputFormat: 'pdf',
    popular: false
  },
  {
    id: 'organize-pdf',
    title: 'Organize PDF Pages',
    category: 'organize-pdf',
    description: 'Reorder, delete, and rearrange individual pages of your PDF document.',
    accept: ['.pdf'],
    acceptTypes: 'pdf',
    multiple: false,
    endpoint: '/api/pdf/organize',
    outputFormat: 'pdf',
    popular: false
  },
  {
    id: 'protect-pdf',
    title: 'Protect PDF',
    category: 'security',
    description: 'Apply security flags and metadata access protections to safeguard sensitive documents.',
    accept: ['.pdf'],
    acceptTypes: 'pdf',
    multiple: false,
    endpoint: '/api/pdf/protect',
    outputFormat: 'pdf',
    popular: false
  }
];

// Metadata endpoint
app.get('/api/tools', (req, res) => {
  res.json({ success: true, tools: TOOLS_METADATA });
});

// Health endpoint
app.get('/api/health', (req, res) => {
  res.json({
    status: 'healthy',
    product: 'FILEORA',
    version: '1.0.0',
    timestamp: new Date().toISOString()
  });
});

// ==========================================
// CONVERSION & TOOL ENDPOINTS
// ==========================================

// 1. PDF TO WORD
app.post('/api/convert/pdf-to-word', upload.single('file'), async (req, res) => {
  try {
    validateUpload(req.file, ['pdf']);
    const fileId = crypto.randomUUID();
    const baseName = path.basename(req.file.originalname, path.extname(req.file.originalname));
    const outputFilename = `${sanitizeFilename(baseName)}.docx`;
    const outputPath = path.join(OUTPUTS_DIR, `${fileId}.docx`);

    const result = await convertPdfToWord(req.file.path, outputPath, req.file.originalname);
    removeFile(req.file.path);

    registerOutputFile(fileId, outputPath, outputFilename, 'application/vnd.openxmlformats-officedocument.wordprocessingml.document');

    res.json({
      success: true,
      fileId,
      filename: outputFilename,
      originalName: req.file.originalname,
      format: 'DOCX',
      pages: result.pages,
      isScanned: result.isScanned,
      size: fs.statSync(outputPath).size
    });
  } catch (err) {
    if (req.file) removeFile(req.file.path);
    handleApiError(res, err, 'PDF to Word conversion failed');
  }
});

// 2. WORD TO PDF
app.post('/api/convert/word-to-pdf', upload.single('file'), async (req, res) => {
  try {
    validateUpload(req.file, ['docx']);
    const fileId = crypto.randomUUID();
    const baseName = path.basename(req.file.originalname, path.extname(req.file.originalname));
    const outputFilename = `${sanitizeFilename(baseName)}.pdf`;
    const outputPath = path.join(OUTPUTS_DIR, `${fileId}.pdf`);

    await convertWordToPdf(req.file.path, outputPath, req.file.originalname);
    removeFile(req.file.path);

    registerOutputFile(fileId, outputPath, outputFilename, 'application/pdf');

    res.json({
      success: true,
      fileId,
      filename: outputFilename,
      originalName: req.file.originalname,
      format: 'PDF',
      size: fs.statSync(outputPath).size
    });
  } catch (err) {
    if (req.file) removeFile(req.file.path);
    handleApiError(res, err, 'Word to PDF conversion failed');
  }
});

// 3. JPG TO PDF & PNG TO PDF
app.post('/api/convert/jpg-to-pdf', upload.array('files', 50), async (req, res) => {
  try {
    if (!req.files || req.files.length === 0) {
      throw new Error('Please select at least one image file');
    }

    req.files.forEach(f => validateUpload(f, ['jpg', 'jpeg', 'png']));

    const fileId = crypto.randomUUID();
    const outputFilename = `images_converted_${Date.now()}.pdf`;
    const outputPath = path.join(OUTPUTS_DIR, `${fileId}.pdf`);

    const pageSize = req.body.pageSize || 'a4';
    const orientation = req.body.orientation || 'auto';
    const margin = parseInt(req.body.margin, 10) || 20;

    const filePaths = req.files.map(f => f.path);
    const result = await convertImagesToPdf(filePaths, outputPath, { pageSize, orientation, margin });

    filePaths.forEach(removeFile);
    registerOutputFile(fileId, outputPath, outputFilename, 'application/pdf');

    res.json({
      success: true,
      fileId,
      filename: outputFilename,
      format: 'PDF',
      pageCount: result.pageCount,
      size: fs.statSync(outputPath).size
    });
  } catch (err) {
    if (req.files) req.files.forEach(f => removeFile(f.path));
    handleApiError(res, err, 'Image to PDF conversion failed');
  }
});

app.post('/api/convert/png-to-pdf', upload.array('files', 50), (req, res, next) => {
  // Alias to jpg-to-pdf handler
  req.url = '/api/convert/jpg-to-pdf';
  app._router.handle(req, res, next);
});

// 4. PDF TO TEXT
app.post('/api/convert/pdf-to-text', upload.single('file'), async (req, res) => {
  try {
    validateUpload(req.file, ['pdf']);
    const fileId = crypto.randomUUID();
    const baseName = path.basename(req.file.originalname, path.extname(req.file.originalname));
    const outputFilename = `${sanitizeFilename(baseName)}.txt`;
    const outputPath = path.join(OUTPUTS_DIR, `${fileId}.txt`);

    const result = await convertPdfToText(req.file.path, outputPath);
    removeFile(req.file.path);

    registerOutputFile(fileId, outputPath, outputFilename, 'text/plain');

    res.json({
      success: true,
      fileId,
      filename: outputFilename,
      originalName: req.file.originalname,
      format: 'TXT',
      words: result.words,
      chars: result.chars,
      pages: result.pages,
      isScanned: result.isScanned,
      size: fs.statSync(outputPath).size
    });
  } catch (err) {
    if (req.file) removeFile(req.file.path);
    handleApiError(res, err, 'PDF to Text extraction failed');
  }
});

// 5. PDF TO JPG / PNG IMAGES
app.post('/api/convert/pdf-to-jpg', upload.single('file'), async (req, res) => {
  try {
    validateUpload(req.file, ['pdf']);
    const fileId = crypto.randomUUID();
    const baseName = path.basename(req.file.originalname, path.extname(req.file.originalname));
    const format = req.body.format === 'png' ? 'png' : 'jpg';

    // Temporary path
    const outputPath = path.join(OUTPUTS_DIR, `${fileId}.bin`);
    const result = await convertPdfToImages(req.file.path, outputPath, {
      format,
      scale: parseFloat(req.body.scale) || 1.5,
      quality: parseInt(req.body.quality, 10) || 90
    });

    removeFile(req.file.path);

    let outputFilename = '';
    let mimeType = '';

    if (result.isZip) {
      outputFilename = `${sanitizeFilename(baseName)}_images.zip`;
      mimeType = 'application/zip';
    } else {
      outputFilename = `${sanitizeFilename(baseName)}_page-1.${format}`;
      mimeType = format === 'png' ? 'image/png' : 'image/jpeg';
    }

    const finalPath = path.join(OUTPUTS_DIR, `${fileId}.${result.isZip ? 'zip' : format}`);
    fs.renameSync(outputPath, finalPath);

    registerOutputFile(fileId, finalPath, outputFilename, mimeType);

    res.json({
      success: true,
      fileId,
      filename: outputFilename,
      format: result.isZip ? 'ZIP' : format.toUpperCase(),
      pagesRendered: result.pagesRendered,
      isZip: result.isZip,
      size: fs.statSync(finalPath).size
    });
  } catch (err) {
    if (req.file) removeFile(req.file.path);
    handleApiError(res, err, 'PDF to JPG conversion failed');
  }
});

// 6. MERGE PDF
app.post('/api/pdf/merge', upload.array('files', 50), async (req, res) => {
  try {
    if (!req.files || req.files.length < 2) {
      throw new Error('Please select at least 2 PDF files to merge');
    }

    req.files.forEach(f => validateUpload(f, ['pdf']));

    const fileId = crypto.randomUUID();
    const outputFilename = `merged_document_${Date.now()}.pdf`;
    const outputPath = path.join(OUTPUTS_DIR, `${fileId}.pdf`);

    const filePaths = req.files.map(f => f.path);
    const result = await mergePdfs(filePaths, outputPath);

    filePaths.forEach(removeFile);
    registerOutputFile(fileId, outputPath, outputFilename, 'application/pdf');

    res.json({
      success: true,
      fileId,
      filename: outputFilename,
      format: 'PDF',
      pageCount: result.pageCount,
      size: fs.statSync(outputPath).size
    });
  } catch (err) {
    if (req.files) req.files.forEach(f => removeFile(f.path));
    handleApiError(res, err, 'PDF merge failed');
  }
});

// 7. SPLIT PDF
app.post('/api/pdf/split', upload.single('file'), async (req, res) => {
  try {
    validateUpload(req.file, ['pdf']);
    const fileId = crypto.randomUUID();
    const baseName = path.basename(req.file.originalname, path.extname(req.file.originalname));
    const mode = req.body.mode || 'ranges'; // 'ranges' or 'all'
    const rangeStr = req.body.rangeStr || '1';

    const tempOutputPath = path.join(OUTPUTS_DIR, `${fileId}.bin`);
    const result = await splitPdf(req.file.path, tempOutputPath, { mode, rangeStr });
    removeFile(req.file.path);

    let outputFilename = '';
    let mimeType = '';

    if (result.isZip) {
      outputFilename = `${sanitizeFilename(baseName)}_split_pages.zip`;
      mimeType = 'application/zip';
    } else {
      outputFilename = `${sanitizeFilename(baseName)}_extracted.pdf`;
      mimeType = 'application/pdf';
    }

    const finalPath = path.join(OUTPUTS_DIR, `${fileId}.${result.isZip ? 'zip' : 'pdf'}`);
    fs.renameSync(tempOutputPath, finalPath);

    registerOutputFile(fileId, finalPath, outputFilename, mimeType);

    res.json({
      success: true,
      fileId,
      filename: outputFilename,
      format: result.isZip ? 'ZIP' : 'PDF',
      mode: result.mode,
      pageCount: result.pageCount || result.splitCount,
      isZip: result.isZip,
      size: fs.statSync(finalPath).size
    });
  } catch (err) {
    if (req.file) removeFile(req.file.path);
    handleApiError(res, err, 'PDF split failed');
  }
});

// 8. COMPRESS PDF
app.post('/api/pdf/compress', upload.single('file'), async (req, res) => {
  try {
    validateUpload(req.file, ['pdf']);
    const fileId = crypto.randomUUID();
    const baseName = path.basename(req.file.originalname, path.extname(req.file.originalname));
    const outputFilename = `${sanitizeFilename(baseName)}_compressed.pdf`;
    const outputPath = path.join(OUTPUTS_DIR, `${fileId}.pdf`);

    const result = await compressPdf(req.file.path, outputPath, req.body.level || 'recommended');
    removeFile(req.file.path);

    registerOutputFile(fileId, outputPath, outputFilename, 'application/pdf');

    res.json({
      success: true,
      fileId,
      filename: outputFilename,
      format: 'PDF',
      originalSize: result.originalSize,
      newSize: result.newSize,
      savingsBytes: result.savingsBytes,
      savingsPercent: result.savingsPercent,
      size: result.newSize
    });
  } catch (err) {
    if (req.file) removeFile(req.file.path);
    handleApiError(res, err, 'PDF compression failed');
  }
});

// 9. ROTATE PDF
app.post('/api/pdf/rotate', upload.single('file'), async (req, res) => {
  try {
    validateUpload(req.file, ['pdf']);
    const fileId = crypto.randomUUID();
    const baseName = path.basename(req.file.originalname, path.extname(req.file.originalname));
    const outputFilename = `${sanitizeFilename(baseName)}_rotated.pdf`;
    const outputPath = path.join(OUTPUTS_DIR, `${fileId}.pdf`);

    const angle = parseInt(req.body.angle, 10) || 90;
    const pageSelection = req.body.pageSelection || 'all';

    const result = await rotatePdf(req.file.path, outputPath, angle, pageSelection);
    removeFile(req.file.path);

    registerOutputFile(fileId, outputPath, outputFilename, 'application/pdf');

    res.json({
      success: true,
      fileId,
      filename: outputFilename,
      format: 'PDF',
      pagesRotated: result.pagesRotated,
      size: fs.statSync(outputPath).size
    });
  } catch (err) {
    if (req.file) removeFile(req.file.path);
    handleApiError(res, err, 'PDF rotation failed');
  }
});

// 10. WATERMARK PDF
app.post('/api/pdf/watermark', upload.single('file'), async (req, res) => {
  try {
    validateUpload(req.file, ['pdf']);
    const fileId = crypto.randomUUID();
    const baseName = path.basename(req.file.originalname, path.extname(req.file.originalname));
    const outputFilename = `${sanitizeFilename(baseName)}_watermarked.pdf`;
    const outputPath = path.join(OUTPUTS_DIR, `${fileId}.pdf`);

    const result = await watermarkPdf(req.file.path, outputPath, {
      text: req.body.text || 'CONFIDENTIAL',
      opacity: parseFloat(req.body.opacity) || 0.25,
      fontSize: parseInt(req.body.fontSize, 10) || 48,
      position: req.body.position || 'diagonal',
      color: req.body.color || '#4F46E5'
    });
    removeFile(req.file.path);

    registerOutputFile(fileId, outputPath, outputFilename, 'application/pdf');

    res.json({
      success: true,
      fileId,
      filename: outputFilename,
      format: 'PDF',
      pageCount: result.pageCount,
      size: fs.statSync(outputPath).size
    });
  } catch (err) {
    if (req.file) removeFile(req.file.path);
    handleApiError(res, err, 'Watermarking failed');
  }
});

// 11. ADD PAGE NUMBERS
app.post('/api/pdf/page-numbers', upload.single('file'), async (req, res) => {
  try {
    validateUpload(req.file, ['pdf']);
    const fileId = crypto.randomUUID();
    const baseName = path.basename(req.file.originalname, path.extname(req.file.originalname));
    const outputFilename = `${sanitizeFilename(baseName)}_numbered.pdf`;
    const outputPath = path.join(OUTPUTS_DIR, `${fileId}.pdf`);

    const result = await addPageNumbers(req.file.path, outputPath, {
      format: req.body.format || 'Page {n} of {total}',
      position: req.body.position || 'bottom-center',
      fontSize: parseInt(req.body.fontSize, 10) || 10
    });
    removeFile(req.file.path);

    registerOutputFile(fileId, outputPath, outputFilename, 'application/pdf');

    res.json({
      success: true,
      fileId,
      filename: outputFilename,
      format: 'PDF',
      pageCount: result.pageCount,
      size: fs.statSync(outputPath).size
    });
  } catch (err) {
    if (req.file) removeFile(req.file.path);
    handleApiError(res, err, 'Adding page numbers failed');
  }
});

// 12. ORGANIZE PDF
app.post('/api/pdf/organize', upload.single('file'), async (req, res) => {
  try {
    validateUpload(req.file, ['pdf']);
    const fileId = crypto.randomUUID();
    const baseName = path.basename(req.file.originalname, path.extname(req.file.originalname));
    const outputFilename = `${sanitizeFilename(baseName)}_organized.pdf`;
    const outputPath = path.join(OUTPUTS_DIR, `${fileId}.pdf`);

    let pageOrder = req.body.pageOrder;
    if (typeof pageOrder === 'string') {
      try {
        pageOrder = JSON.parse(pageOrder);
      } catch (e) {
        pageOrder = pageOrder.split(',').map(s => parseInt(s.trim(), 10));
      }
    }

    const result = await organizePdf(req.file.path, outputPath, pageOrder);
    removeFile(req.file.path);

    registerOutputFile(fileId, outputPath, outputFilename, 'application/pdf');

    res.json({
      success: true,
      fileId,
      filename: outputFilename,
      format: 'PDF',
      newPageCount: result.newPageCount,
      size: fs.statSync(outputPath).size
    });
  } catch (err) {
    if (req.file) removeFile(req.file.path);
    handleApiError(res, err, 'Organizing PDF pages failed');
  }
});

// 13. PROTECT PDF
app.post('/api/pdf/protect', upload.single('file'), async (req, res) => {
  try {
    validateUpload(req.file, ['pdf']);
    const fileId = crypto.randomUUID();
    const baseName = path.basename(req.file.originalname, path.extname(req.file.originalname));
    const outputFilename = `${sanitizeFilename(baseName)}_protected.pdf`;
    const outputPath = path.join(OUTPUTS_DIR, `${fileId}.pdf`);

    const result = await protectPdf(req.file.path, outputPath, req.body.password || '');
    removeFile(req.file.path);

    registerOutputFile(fileId, outputPath, outputFilename, 'application/pdf');

    res.json({
      success: true,
      fileId,
      filename: outputFilename,
      format: 'PDF',
      pageCount: result.pageCount,
      size: fs.statSync(outputPath).size
    });
  } catch (err) {
    if (req.file) removeFile(req.file.path);
    handleApiError(res, err, 'Protecting PDF failed');
  }
});

// ==========================================
// SECURE DOWNLOAD ENDPOINT
// ==========================================
app.get('/api/download/:fileId', (req, res) => {
  const { fileId } = req.params;

  // UUID strict check against path traversal
  if (!/^[0-9a-fA-F-]{36}$/.test(fileId)) {
    return res.status(400).send('Invalid file identifier');
  }

  const record = getOutputFile(fileId);
  if (!record || !fs.existsSync(record.filePath)) {
    return res.status(404).send('File not found or expired. Files are automatically removed for privacy after 30 minutes.');
  }

  res.setHeader('Content-Type', record.mimeType || 'application/octet-stream');
  res.setHeader('Content-Disposition', `attachment; filename="${record.downloadName}"`);
  res.setHeader('Content-Length', record.size);

  const fileStream = fs.createReadStream(record.filePath);
  fileStream.pipe(res);
});

// ==========================================
// FRONTEND PAGE ROUTING
// ==========================================

// Homepage
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// All Tools Directory
app.get('/tools', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'tools.html'));
});

// Privacy & Security Page
app.get('/privacy', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'privacy.html'));
});

app.get('/security', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'privacy.html'));
});

// Dedicated Tool Pages (e.g. /pdf-to-word, /merge-pdf, etc.)
app.get('/:toolId', (req, res, next) => {
  const tool = TOOLS_METADATA.find(t => t.id === req.params.toolId);
  if (tool) {
    return res.sendFile(path.join(__dirname, 'public', 'tool.html'));
  }
  next();
});

// 404 Handler
app.use((req, res) => {
  res.status(404).sendFile(path.join(__dirname, 'public', 'index.html'));
});

// Global Error Handler
app.use((err, req, res, next) => {
  console.error('Unhandled server error:', err);
  res.status(500).json({ success: false, error: 'Internal server error' });
});

app.listen(PORT, () => {
  console.log(`=================================================`);
  console.log(`  FILEORA Platform Engine running on port ${PORT} `);
  console.log(`  http://localhost:${PORT}`);
  console.log(`=================================================`);
});

module.exports = app;
