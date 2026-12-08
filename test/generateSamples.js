const fs = require('fs');
const path = require('path');
const PDFDocumentKit = require('pdfkit');
const { Document, Packer, Paragraph, TextRun, HeadingLevel } = require('docx');
const sharp = require('sharp');

const SAMPLES_DIR = path.join(__dirname, '..', 'public', 'assets', 'samples');

async function generateSamplePdf(filePath) {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocumentKit({ size: 'A4', margin: 50 });
    const stream = fs.createWriteStream(filePath);
    doc.pipe(stream);

    // Page 1
    doc.fontSize(24).font('Helvetica-Bold').fillColor('#0F172A').text('FILEORA Document Processing Sample');
    doc.moveDown(0.5);
    doc.fontSize(12).font('Helvetica').fillColor('#64748B').text('A benchmark document for format conversion and PDF manipulation.');
    doc.moveDown(1);

    doc.strokeColor('#4F46E5').lineWidth(2).moveTo(50, doc.y).lineTo(545, doc.y).stroke();
    doc.moveDown(1.5);

    doc.fontSize(16).font('Helvetica-Bold').fillColor('#1E293B').text('1. Overview & Capabilities');
    doc.moveDown(0.5);
    doc.fontSize(11).font('Helvetica').fillColor('#334155').text(
      'FILEORA is designed to convert, compress, organize, and manage documents seamlessly. Every conversion preserves structure, headings, paragraphs, and content integrity without relying on deceptive file extension renaming.',
      { align: 'justify', lineGap: 4 }
    );
    doc.moveDown(1);

    doc.fontSize(16).font('Helvetica-Bold').fillColor('#1E293B').text('2. Technical Specifications');
    doc.moveDown(0.5);
    doc.fontSize(11).font('Helvetica').fillColor('#334155').text(
      'Document parsing analyzes text runs, glyph coordinates, and page boundaries to reconstruct editable Word documents, vector PDF exports, and structured plain text data.',
      { align: 'justify', lineGap: 4 }
    );

    // Page 2
    doc.addPage();
    doc.fontSize(20).font('Helvetica-Bold').fillColor('#0F172A').text('Page 2: Tabular and Structured Data');
    doc.moveDown(1);
    doc.fontSize(11).font('Helvetica').fillColor('#334155').text(
      'This second page verifies multi-page handling, page splitting, rotation, watermark placement, and pagination stamps across page boundaries.',
      { lineGap: 4 }
    );
    doc.moveDown(1);

    doc.fontSize(14).font('Helvetica-Bold').fillColor('#4F46E5').text('Summary of Test Scenarios:');
    doc.moveDown(0.5);
    doc.fontSize(11).font('Helvetica').fillColor('#334155').text('• PDF to Word (.docx) layout preservation');
    doc.fontSize(11).font('Helvetica').fillColor('#334155').text('• Word to PDF vector synthesis');
    doc.fontSize(11).font('Helvetica').fillColor('#334155').text('• Split PDF by page ranges (e.g. Page 1 or 2)');
    doc.fontSize(11).font('Helvetica').fillColor('#334155').text('• Watermark injection and custom rotation');

    doc.end();
    stream.on('finish', () => resolve(filePath));
    stream.on('error', reject);
  });
}

async function generateSampleDocx(filePath) {
  const doc = new Document({
    creator: 'FILEORA Test Suite',
    title: 'Word to PDF Conversion Benchmark',
    sections: [
      {
        properties: {},
        children: [
          new Paragraph({
            text: 'Quarterly Executive Summary',
            heading: HeadingLevel.HEADING_1,
            spacing: { after: 200 }
          }),
          new Paragraph({
            children: [
              new TextRun({
                text: 'This document is used to verify ',
                color: '334155'
              }),
              new TextRun({
                text: 'Word to PDF conversion fidelity',
                bold: true,
                color: '4F46E5'
              }),
              new TextRun({
                text: ' within the FILEORA document engine. The converter extracts headings, paragraph structures, and text runs into a clean, searchable vector PDF.',
                color: '334155'
              })
            ],
            spacing: { after: 200, line: 280 }
          }),
          new Paragraph({
            text: 'Key Performance Indicators',
            heading: HeadingLevel.HEADING_2,
            spacing: { before: 200, after: 120 }
          }),
          new Paragraph({
            children: [
              new TextRun('1. Conversion Latency: Sub-second processing for standard business documents.\n'),
              new TextRun('2. Format Integrity: 100% valid PDF/A specification conformity.\n'),
              new TextRun('3. Privacy Guarantee: Zero persistent storage with automatic memory sweeps.')
            ],
            spacing: { after: 200, line: 260 }
          })
        ]
      }
    ]
  });

  const buffer = await Packer.toBuffer(doc);
  fs.writeFileSync(filePath, buffer);
  return filePath;
}

async function generateSampleImages(jpgPath, pngPath) {
  // Generate sample JPG (1200x800)
  const svgJpg = `
    <svg width="1200" height="800" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="grad1" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" style="stop-color:#4F46E5;stop-opacity:1" />
          <stop offset="100%" style="stop-color:#06B6D4;stop-opacity:1" />
        </linearGradient>
      </defs>
      <rect width="1200" height="800" fill="url(#grad1)" />
      <text x="600" y="380" font-family="Arial, sans-serif" font-size="52" font-weight="bold" fill="#ffffff" text-anchor="middle">FILEORA Document Engine</text>
      <text x="600" y="440" font-family="Arial, sans-serif" font-size="28" fill="#E0E7FF" text-anchor="middle">High Resolution Image Sample (JPG to PDF)</text>
    </svg>
  `;
  await sharp(Buffer.from(svgJpg)).jpeg({ quality: 90 }).toFile(jpgPath);

  // Generate sample PNG with transparency (800x800)
  const svgPng = `
    <svg width="800" height="800" xmlns="http://www.w3.org/2000/svg">
      <circle cx="400" cy="400" r="320" fill="#4338CA" />
      <circle cx="400" cy="400" r="240" fill="#6366F1" />
      <text x="400" y="420" font-family="Arial, sans-serif" font-size="44" font-weight="bold" fill="#ffffff" text-anchor="middle">FILEORA PNG</text>
    </svg>
  `;
  await sharp(Buffer.from(svgPng)).png().toFile(pngPath);
}

async function generateAllSamples() {
  if (!fs.existsSync(SAMPLES_DIR)) {
    fs.mkdirSync(SAMPLES_DIR, { recursive: true });
  }

  const pdfPath = path.join(SAMPLES_DIR, 'sample.pdf');
  const docxPath = path.join(SAMPLES_DIR, 'sample.docx');
  const jpgPath = path.join(SAMPLES_DIR, 'sample.jpg');
  const pngPath = path.join(SAMPLES_DIR, 'sample.png');

  console.log('Generating test sample files in:', SAMPLES_DIR);
  await generateSamplePdf(pdfPath);
  console.log('✓ Generated sample.pdf');

  await generateSampleDocx(docxPath);
  console.log('✓ Generated sample.docx');

  await generateSampleImages(jpgPath, pngPath);
  console.log('✓ Generated sample.jpg and sample.png');

  return { pdfPath, docxPath, jpgPath, pngPath };
}

if (require.main === module) {
  generateAllSamples()
    .then(() => console.log('All samples successfully generated!'))
    .catch((err) => {
      console.error('Error generating samples:', err);
      process.exit(1);
    });
}

module.exports = { generateAllSamples };
