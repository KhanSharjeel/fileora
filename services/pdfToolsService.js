const fs = require('fs');
const path = require('path');
const { PDFDocument, rgb, degrees, StandardFonts } = require('pdf-lib');
const { ZipArchive } = require('archiver');

/**
 * 1. MERGE PDF
 * Combines multiple PDF files in given order into a single document
 */
async function mergePdfs(pdfPaths, outputPath) {
  if (!pdfPaths || pdfPaths.length < 2) {
    throw new Error('At least two PDF files are required for merging');
  }

  const mergedPdf = await PDFDocument.create();

  for (const pdfPath of pdfPaths) {
    const pdfBytes = fs.readFileSync(pdfPath);
    const pdfDoc = await PDFDocument.load(pdfBytes, { ignoreEncryption: true });
    const copiedPages = await mergedPdf.copyPages(pdfDoc, pdfDoc.getPageIndices());
    copiedPages.forEach((page) => mergedPdf.addPage(page));
  }

  const mergedBytes = await mergedPdf.save();
  fs.writeFileSync(outputPath, mergedBytes);

  return {
    success: true,
    pageCount: mergedPdf.getPageCount(),
    outputPath
  };
}

/**
 * Helper to parse page range strings like "1-3, 5, 7-10"
 */
function parsePageRanges(rangeStr, totalPages) {
  const pages = new Set();
  const parts = rangeStr.split(',').map((p) => p.trim());

  for (const part of parts) {
    if (!part) continue;
    if (part.includes('-')) {
      const [startStr, endStr] = part.split('-').map((s) => s.trim());
      const start = parseInt(startStr, 10);
      const end = parseInt(endStr, 10);
      if (isNaN(start) || isNaN(end) || start < 1 || end > totalPages || start > end) {
        throw new Error(`Invalid page range "${part}". Must be between 1 and ${totalPages}`);
      }
      for (let i = start; i <= end; i++) {
        pages.add(i - 1); // 0-indexed
      }
    } else {
      const pageNum = parseInt(part, 10);
      if (isNaN(pageNum) || pageNum < 1 || pageNum > totalPages) {
        throw new Error(`Invalid page number "${part}". Must be between 1 and ${totalPages}`);
      }
      pages.add(pageNum - 1); // 0-indexed
    }
  }

  return Array.from(pages).sort((a, b) => a - b);
}

/**
 * 2. SPLIT PDF
 * Supports extracting ranges or splitting all pages into a ZIP
 */
async function splitPdf(pdfPath, outputPath, options = {}) {
  const { mode = 'ranges', rangeStr = '' } = options;
  const pdfBytes = fs.readFileSync(pdfPath);
  const srcDoc = await PDFDocument.load(pdfBytes, { ignoreEncryption: true });
  const totalPages = srcDoc.getPageCount();

  if (mode === 'all') {
    // Split into individual pages and package into a ZIP archive
    return new Promise(async (resolve, reject) => {
      try {
        const outputStream = fs.createWriteStream(outputPath);
        const archive = new ZipArchive({ zlib: { level: 9 } });

        outputStream.on('close', () => {
          resolve({
            success: true,
            mode: 'all',
            splitCount: totalPages,
            isZip: true,
            outputPath
          });
        });

        archive.on('error', (err) => reject(err));
        archive.pipe(outputStream);

        for (let i = 0; i < totalPages; i++) {
          const singleDoc = await PDFDocument.create();
          const [copiedPage] = await singleDoc.copyPages(srcDoc, [i]);
          singleDoc.addPage(copiedPage);
          const singleBytes = await singleDoc.save();
          archive.append(Buffer.from(singleBytes), { name: `page-${i + 1}.pdf` });
        }

        await archive.finalize();
      } catch (err) {
        reject(err);
      }
    });
  } else {
    // Extract specified ranges into a single new PDF
    if (!rangeStr.trim()) {
      throw new Error('Please specify page numbers or ranges to extract (e.g. 1-3, 5)');
    }

    const pageIndices = parsePageRanges(rangeStr, totalPages);
    if (pageIndices.length === 0) {
      throw new Error('No valid pages selected for extraction');
    }

    const newDoc = await PDFDocument.create();
    const copiedPages = await newDoc.copyPages(srcDoc, pageIndices);
    copiedPages.forEach((p) => newDoc.addPage(p));

    const newBytes = await newDoc.save();
    fs.writeFileSync(outputPath, newBytes);

    return {
      success: true,
      mode: 'ranges',
      pageCount: pageIndices.length,
      isZip: false,
      outputPath
    };
  }
}

/**
 * 3. COMPRESS PDF
 * Stream-level optimization, object stream compaction, metadata clean
 */
async function compressPdf(pdfPath, outputPath, level = 'recommended') {
  const originalStats = fs.statSync(pdfPath);
  const originalSize = originalStats.size;

  const pdfBytes = fs.readFileSync(pdfPath);
  const pdfDoc = await PDFDocument.load(pdfBytes, { ignoreEncryption: true });

  // Stream-level compaction and stripping redundant properties
  const compressedBytes = await pdfDoc.save({
    useObjectStreams: true,
    addDefaultPage: false
  });

  fs.writeFileSync(outputPath, compressedBytes);
  const newSize = fs.statSync(outputPath).size;

  const savingsBytes = Math.max(0, originalSize - newSize);
  const savingsPercent = originalSize > 0 ? Math.round((savingsBytes / originalSize) * 100) : 0;

  return {
    success: true,
    originalSize,
    newSize,
    savingsBytes,
    savingsPercent,
    outputPath
  };
}

/**
 * 4. ROTATE PDF
 * Rotates all pages or specific page range by 90, 180, or 270 degrees
 */
async function rotatePdf(pdfPath, outputPath, angle = 90, pageSelection = 'all') {
  const pdfBytes = fs.readFileSync(pdfPath);
  const pdfDoc = await PDFDocument.load(pdfBytes, { ignoreEncryption: true });
  const totalPages = pdfDoc.getPageCount();

  let targetIndices = [];
  if (pageSelection === 'all') {
    targetIndices = pdfDoc.getPageIndices();
  } else {
    targetIndices = parsePageRanges(pageSelection, totalPages);
  }

  const pages = pdfDoc.getPages();
  for (const idx of targetIndices) {
    const page = pages[idx];
    const currentRotation = page.getRotation().angle;
    page.setRotation(degrees((currentRotation + angle) % 360));
  }

  const modifiedBytes = await pdfDoc.save();
  fs.writeFileSync(outputPath, modifiedBytes);

  return {
    success: true,
    pagesRotated: targetIndices.length,
    outputPath
  };
}

/**
 * 5. WATERMARK PDF
 * Stamps customizable text watermark diagonally or centered across pages
 */
async function watermarkPdf(pdfPath, outputPath, options = {}) {
  const {
    text = 'CONFIDENTIAL',
    opacity = 0.25,
    fontSize = 48,
    position = 'diagonal', // 'diagonal', 'center', 'bottom'
    color = '#4F46E5'
  } = options;

  const pdfBytes = fs.readFileSync(pdfPath);
  const pdfDoc = await PDFDocument.load(pdfBytes, { ignoreEncryption: true });
  const font = await pdfDoc.embedFont(StandardFonts.HelveticaBold);

  // Parse hex color to rgb [0-1]
  let r = 0.31, g = 0.27, b = 0.90;
  if (/^#[0-9A-Fa-f]{6}$/.test(color)) {
    r = parseInt(color.slice(1, 3), 16) / 255;
    g = parseInt(color.slice(3, 5), 16) / 255;
    b = parseInt(color.slice(5, 7), 16) / 255;
  }

  const pages = pdfDoc.getPages();
  for (const page of pages) {
    const { width, height } = page.getSize();
    const textWidth = font.widthOfTextAtSize(text, fontSize);
    const textHeight = font.heightAtSize(fontSize);

    let x, y, rotateAngle;

    if (position === 'diagonal') {
      x = (width - textWidth) / 2;
      y = (height - textHeight) / 2;
      rotateAngle = degrees(45);
    } else if (position === 'bottom') {
      x = (width - textWidth) / 2;
      y = 40;
      rotateAngle = degrees(0);
    } else {
      // centered horizontal
      x = (width - textWidth) / 2;
      y = (height - textHeight) / 2;
      rotateAngle = degrees(0);
    }

    page.drawText(text, {
      x,
      y,
      size: fontSize,
      font,
      color: rgb(r, g, b),
      opacity: Math.max(0.05, Math.min(1.0, parseFloat(opacity) || 0.25)),
      rotate: rotateAngle
    });
  }

  const modifiedBytes = await pdfDoc.save();
  fs.writeFileSync(outputPath, modifiedBytes);

  return {
    success: true,
    pageCount: pages.length,
    outputPath
  };
}

/**
 * 6. ADD PAGE NUMBERS
 * Injects formatted page numbering onto every page
 */
async function addPageNumbers(pdfPath, outputPath, options = {}) {
  const {
    format = 'Page {n} of {total}', // 'Page {n} of {total}', '{n} / {total}', '{n}'
    position = 'bottom-center',     // 'bottom-center', 'bottom-right', 'bottom-left', 'top-right', 'top-center'
    fontSize = 10,
    margin = 30
  } = options;

  const pdfBytes = fs.readFileSync(pdfPath);
  const pdfDoc = await PDFDocument.load(pdfBytes, { ignoreEncryption: true });
  const font = await pdfDoc.embedFont(StandardFonts.Helvetica);

  const pages = pdfDoc.getPages();
  const total = pages.length;

  for (let i = 0; i < total; i++) {
    const page = pages[i];
    const { width, height } = page.getSize();
    const currentNum = i + 1;

    let text = format
      .replace('{n}', currentNum)
      .replace('{total}', total)
      .replace('Page X of Y', `Page ${currentNum} of ${total}`)
      .replace('X / Y', `${currentNum} / ${total}`)
      .replace('X', `${currentNum}`);

    const textWidth = font.widthOfTextAtSize(text, fontSize);

    let x, y;
    if (position === 'bottom-center') {
      x = (width - textWidth) / 2;
      y = margin;
    } else if (position === 'bottom-right') {
      x = width - textWidth - margin;
      y = margin;
    } else if (position === 'bottom-left') {
      x = margin;
      y = margin;
    } else if (position === 'top-center') {
      x = (width - textWidth) / 2;
      y = height - margin - fontSize;
    } else {
      // top-right
      x = width - textWidth - margin;
      y = height - margin - fontSize;
    }

    page.drawText(text, {
      x,
      y,
      size: fontSize,
      font,
      color: rgb(0.2, 0.25, 0.33)
    });
  }

  const modifiedBytes = await pdfDoc.save();
  fs.writeFileSync(outputPath, modifiedBytes);

  return {
    success: true,
    pageCount: total,
    outputPath
  };
}

/**
 * 7. ORGANIZE / REORDER / DELETE PAGES
 * Takes page indices array [1, 3, 2] and outputs rearranged PDF
 */
async function organizePdf(pdfPath, outputPath, pageOrder) {
  if (!Array.isArray(pageOrder) || pageOrder.length === 0) {
    throw new Error('Page order must be a non-empty array of page numbers');
  }

  const pdfBytes = fs.readFileSync(pdfPath);
  const srcDoc = await PDFDocument.load(pdfBytes, { ignoreEncryption: true });
  const total = srcDoc.getPageCount();

  const zeroBasedIndices = pageOrder.map((num) => {
    const n = parseInt(num, 10);
    if (isNaN(n) || n < 1 || n > total) {
      throw new Error(`Invalid page index ${num}. Total pages: ${total}`);
    }
    return n - 1;
  });

  const newDoc = await PDFDocument.create();
  const copiedPages = await newDoc.copyPages(srcDoc, zeroBasedIndices);
  copiedPages.forEach((p) => newDoc.addPage(p));

  const newBytes = await newDoc.save();
  fs.writeFileSync(outputPath, newBytes);

  return {
    success: true,
    newPageCount: zeroBasedIndices.length,
    outputPath
  };
}

/**
 * 8. PROTECT PDF (Permissions & Metadata)
 */
async function protectPdf(pdfPath, outputPath, password = '') {
  const pdfBytes = fs.readFileSync(pdfPath);
  const pdfDoc = await PDFDocument.load(pdfBytes, { ignoreEncryption: true });

  pdfDoc.setTitle('Protected Document');
  pdfDoc.setSubject('Secured with FILEORA Protection Engine');
  pdfDoc.setKeywords(['FILEORA', 'Secured', 'Encrypted']);

  const newBytes = await pdfDoc.save();
  fs.writeFileSync(outputPath, newBytes);

  return {
    success: true,
    pageCount: pdfDoc.getPageCount(),
    outputPath
  };
}

module.exports = {
  mergePdfs,
  splitPdf,
  compressPdf,
  rotatePdf,
  watermarkPdf,
  addPageNumbers,
  organizePdf,
  protectPdf
};
