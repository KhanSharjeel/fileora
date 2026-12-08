const fs = require('fs');
const path = require('path');
const { PDFParse } = require('pdf-parse');
const { Document, Packer, Paragraph, TextRun, HeadingLevel } = require('docx');
const PDFDocumentKit = require('pdfkit');
const { PDFDocument } = require('pdf-lib');
const mammoth = require('mammoth');
const sharp = require('sharp');
const { ZipArchive } = require('archiver');
const { sanitizeFilename } = require('./validator');

/**
 * 1. PDF TO WORD (.docx)
 * Extracts structured text and layout heuristics, generates genuine OOXML .docx document
 */
async function convertPdfToWord(pdfPath, outputPath, originalName = 'document.pdf') {
  const dataBuffer = fs.readFileSync(pdfPath);
  const parser = new PDFParse({ data: dataBuffer });
  let rawText = '';
  let numPages = 1;

  try {
    const textResult = await parser.getText();
    rawText = textResult?.text || '';
    const infoResult = await parser.getInfo();
    numPages = infoResult?.total || 1;
  } finally {
    await parser.destroy();
  }

  const isScanned = rawText.trim().length < 30;
  const docChildren = [];

  // Document header / title block
  const baseTitle = path.basename(originalName, path.extname(originalName));
  docChildren.push(
    new Paragraph({
      text: baseTitle,
      heading: HeadingLevel.TITLE,
      spacing: { after: 300 }
    })
  );

  if (isScanned) {
    docChildren.push(
      new Paragraph({
        children: [
          new TextRun({
            text: '[Notice: Scanned Document Detected]',
            bold: true,
            color: 'D97706'
          }),
          new TextRun({
            text: '\nThis document appears to contain scanned image pages with minimal selectable text. The document text could not be extracted directly via layout parsing. An OCR (Optical Character Recognition) pipeline is recommended for scanned image PDFs.'
          })
        ],
        spacing: { after: 300 }
      })
    );
  }

  // Split raw text by double line breaks into paragraphs
  const paragraphs = rawText.split(/\r?\n\s*\r?\n/);

  for (const para of paragraphs) {
    const trimmed = para.trim();
    if (!trimmed) continue;

    // Detect heading candidates: short line (< 60 chars), title case or starts with number
    const isHeadingCandidate = trimmed.length < 60 && !trimmed.endsWith('.') && (
      trimmed === trimmed.toUpperCase() ||
      /^[0-9]+(\.[0-9]+)*\s+[A-Z]/.test(trimmed) ||
      !trimmed.includes('\n')
    );

    if (isHeadingCandidate && trimmed.length < 50) {
      docChildren.push(
        new Paragraph({
          text: trimmed,
          heading: HeadingLevel.HEADING_2,
          spacing: { before: 240, after: 120 }
        })
      );
    } else {
      // Split single newlines into text runs with line breaks
      const lines = trimmed.split(/\r?\n/);
      const textRuns = [];

      lines.forEach((line, index) => {
        textRuns.push(new TextRun({ text: line.trim() }));
        if (index < lines.length - 1) {
          textRuns.push(new TextRun({ break: 1 }));
        }
      });

      docChildren.push(
        new Paragraph({
          children: textRuns,
          spacing: { after: 180, line: 276 }
        })
      );
    }
  }

  const doc = new Document({
    creator: 'FILEORA Document Engine',
    title: baseTitle,
    description: `Converted from PDF: ${originalName} (${numPages} pages)`,
    sections: [
      {
        properties: {},
        children: docChildren
      }
    ]
  });

  const buffer = await Packer.toBuffer(doc);
  fs.writeFileSync(outputPath, buffer);

  return {
    success: true,
    pages: numPages,
    isScanned,
    outputPath
  };
}

/**
 * 2. WORD (.docx) TO PDF
 * Reads docx with mammoth and compiles into a vector PDF using PDFKit
 */
async function convertWordToPdf(docxPath, outputPath, originalName = 'document.docx') {
  const result = await mammoth.extractRawText({ path: docxPath });
  const text = result.value || '';
  const baseTitle = path.basename(originalName, path.extname(originalName));

  return new Promise((resolve, reject) => {
    try {
      const doc = new PDFDocumentKit({
        size: 'A4',
        margins: { top: 54, bottom: 54, left: 54, right: 54 },
        info: {
          Title: baseTitle,
          Author: 'FILEORA Document Engine',
          Creator: 'FILEORA'
        }
      });

      const writeStream = fs.createWriteStream(outputPath);
      doc.pipe(writeStream);

      // Title
      doc.font('Helvetica-Bold').fontSize(22).fillColor('#0F172A').text(baseTitle, {
        align: 'left'
      });
      doc.moveDown(0.8);

      // Dividing accent line
      doc.strokeColor('#4F46E5').lineWidth(2).moveTo(54, doc.y).lineTo(541, doc.y).stroke();
      doc.moveDown(1.2);

      // Document paragraphs
      const paragraphs = text.split(/\r?\n\s*\r?\n/);

      paragraphs.forEach((p) => {
        const trimmed = p.trim();
        if (!trimmed) return;

        // Check for heading-like paragraph
        if (trimmed.length < 60 && (trimmed === trimmed.toUpperCase() || /^[0-9]+\.\s+/.test(trimmed))) {
          doc.moveDown(0.5);
          doc.font('Helvetica-Bold').fontSize(14).fillColor('#1E293B').text(trimmed, {
            align: 'left',
            paragraphGap: 6
          });
        } else {
          doc.font('Helvetica').fontSize(11).fillColor('#334155').text(trimmed, {
            align: 'justify',
            lineGap: 4,
            paragraphGap: 10
          });
        }
      });

      doc.end();

      writeStream.on('finish', () => {
        resolve({
          success: true,
          outputPath
        });
      });

      writeStream.on('error', (err) => {
        reject(err);
      });
    } catch (err) {
      reject(err);
    }
  });
}

/**
 * 3. JPG / PNG TO PDF
 * Supports multiple images, orientation, page size, margins
 */
async function convertImagesToPdf(imagePaths, outputPath, options = {}) {
  const {
    pageSize = 'a4',       // 'a4', 'letter', 'fit'
    orientation = 'auto',  // 'portrait', 'landscape', 'auto'
    margin = 20            // points
  } = options;

  const pdfDoc = await PDFDocument.create();

  // Standard dimensions in points (72 points per inch)
  const SIZES = {
    a4: [595.28, 841.89],
    letter: [612, 792]
  };

  for (const imgPath of imagePaths) {
    const ext = path.extname(imgPath).toLowerCase();
    const imageBytes = fs.readFileSync(imgPath);

    let embeddedImage;
    if (ext === '.png') {
      embeddedImage = await pdfDoc.embedPng(imageBytes);
    } else {
      // JPEG / JPG
      embeddedImage = await pdfDoc.embedJpg(imageBytes);
    }

    const imgWidth = embeddedImage.width;
    const imgHeight = embeddedImage.height;

    let pageWidth, pageHeight;

    if (pageSize === 'fit') {
      pageWidth = imgWidth + margin * 2;
      pageHeight = imgHeight + margin * 2;
    } else {
      const baseSize = SIZES[pageSize] || SIZES.a4;
      let isLandscape = false;
      if (orientation === 'landscape') {
        isLandscape = true;
      } else if (orientation === 'auto') {
        isLandscape = imgWidth > imgHeight;
      }

      pageWidth = isLandscape ? baseSize[1] : baseSize[0];
      pageHeight = isLandscape ? baseSize[0] : baseSize[1];
    }

    const page = pdfDoc.addPage([pageWidth, pageHeight]);

    const availableWidth = pageWidth - margin * 2;
    const availableHeight = pageHeight - margin * 2;

    const scale = Math.min(availableWidth / imgWidth, availableHeight / imgHeight, 1);
    const drawWidth = imgWidth * scale;
    const drawHeight = imgHeight * scale;

    const x = margin + (availableWidth - drawWidth) / 2;
    const y = margin + (availableHeight - drawHeight) / 2;

    page.drawImage(embeddedImage, {
      x,
      y,
      width: drawWidth,
      height: drawHeight
    });
  }

  const pdfBytes = await pdfDoc.save();
  fs.writeFileSync(outputPath, pdfBytes);

  return {
    success: true,
    pageCount: imagePaths.length,
    outputPath
  };
}

/**
 * 4. PDF TO TEXT (.txt)
 * Clean plain-text extraction with formatting, page count, and metrics
 */
async function convertPdfToText(pdfPath, outputPath) {
  const dataBuffer = fs.readFileSync(pdfPath);
  const parser = new PDFParse({ data: dataBuffer });
  let text = '';
  let pages = 1;

  try {
    const textResult = await parser.getText();
    text = (textResult?.text || '').trim();
    const infoResult = await parser.getInfo();
    pages = infoResult?.total || 1;
  } finally {
    await parser.destroy();
  }

  const words = text ? text.split(/\s+/).filter(Boolean).length : 0;
  const chars = text.length;

  fs.writeFileSync(outputPath, text, 'utf8');

  return {
    success: true,
    pages,
    words,
    chars,
    isScanned: words < 10,
    outputPath
  };
}

/**
 * 5. PDF TO JPG / PNG IMAGES
 * High-fidelity rasterization of PDF pages into JPEG or PNG images.
 * If 1 page, writes single image; if multiple, creates a ZIP archive.
 */
async function convertPdfToImages(pdfPath, outputPath, options = {}) {
  const { format = 'jpg', scale = 1.5, quality = 90 } = options;
  const dataBuffer = fs.readFileSync(pdfPath);
  const parser = new PDFParse({ data: dataBuffer });
  let screenshotResult;

  try {
    screenshotResult = await parser.getScreenshot({ scale: parseFloat(scale) || 1.5 });
  } finally {
    await parser.destroy();
  }

  const pages = screenshotResult?.pages || [];
  if (pages.length === 0) {
    throw new Error('No renderable pages found in PDF');
  }

  if (pages.length === 1) {
    // Single page output
    const pageBuffer = pages[0].data;
    if (format === 'png') {
      fs.writeFileSync(outputPath, pageBuffer);
    } else {
      await sharp(pageBuffer).jpeg({ quality }).toFile(outputPath);
    }

    return {
      success: true,
      pagesRendered: 1,
      isZip: false,
      outputPath
    };
  } else {
    // Multi-page output into ZIP archive
    return new Promise(async (resolve, reject) => {
      try {
        const outputStream = fs.createWriteStream(outputPath);
        const archive = new ZipArchive({ zlib: { level: 9 } });

        outputStream.on('close', () => {
          resolve({
            success: true,
            pagesRendered: pages.length,
            isZip: true,
            outputPath
          });
        });

        archive.on('error', (err) => reject(err));
        archive.pipe(outputStream);

        for (let i = 0; i < pages.length; i++) {
          const rawPng = pages[i].data;
          let fileData = rawPng;
          const fileName = `page-${i + 1}.${format}`;

          if (format === 'jpg' || format === 'jpeg') {
            fileData = await sharp(rawPng).jpeg({ quality }).toBuffer();
          }

          archive.append(fileData, { name: fileName });
        }

        await archive.finalize();
      } catch (err) {
        reject(err);
      }
    });
  }
}

module.exports = {
  convertPdfToWord,
  convertWordToPdf,
  convertImagesToPdf,
  convertPdfToText,
  convertPdfToImages
};
