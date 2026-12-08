const path = require('path');
const fs = require('fs');

// Magic number signatures for reliable file content validation
const FILE_SIGNATURES = {
  pdf: [0x25, 0x50, 0x44, 0x46], // %PDF
  docx: [0x50, 0x4B, 0x03, 0x04], // PK.. (ZIP archive)
  jpg: [0xFF, 0xD8, 0xFF],       // JPEG
  jpeg: [0xFF, 0xD8, 0xFF],
  png: [0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A], // PNG
  txt: null // Plain text validation is UTF-8/ASCII checking
};

const MAX_FILE_SIZE = 50 * 1024 * 1024; // 50MB limit per file

/**
 * Validate file content against expected magic bytes
 */
function validateMagicBytes(filePath, expectedType) {
  const expectedSig = FILE_SIGNATURES[expectedType.toLowerCase()];
  if (!expectedSig) return true; // Plain text or flexible format

  const buffer = Buffer.alloc(Math.max(expectedSig.length, 8));
  const fd = fs.openSync(filePath, 'r');
  fs.readSync(fd, buffer, 0, buffer.length, 0);
  fs.closeSync(fd);

  for (let i = 0; i < expectedSig.length; i++) {
    if (buffer[i] !== expectedSig[i]) {
      return false;
    }
  }
  return true;
}

/**
 * Sanitize filename to prevent directory traversal and illegal characters
 */
function sanitizeFilename(filename) {
  if (!filename) return 'document';
  // Strip paths, control characters, and unsafe symbols
  const base = path.basename(filename);
  return base.replace(/[^a-zA-Z0-9._\- ]/g, '_').substring(0, 150);
}

/**
 * Validate uploaded file for a specific tool requirement
 */
function validateUpload(file, allowedExtensions) {
  if (!file) {
    throw new Error('No file provided');
  }

  if (file.size > MAX_FILE_SIZE) {
    throw new Error(`File exceeds maximum size limit of ${MAX_FILE_SIZE / (1024 * 1024)}MB`);
  }

  const ext = path.extname(file.originalname).toLowerCase().replace('.', '');
  if (!allowedExtensions.includes(ext)) {
    throw new Error(`Invalid file type .${ext}. Allowed types: ${allowedExtensions.map(e => '.' + e).join(', ')}`);
  }

  if (!validateMagicBytes(file.path, ext)) {
    throw new Error(`File content does not match expected format (.${ext}). The file may be corrupt or misnamed.`);
  }

  return true;
}

module.exports = {
  validateUpload,
  validateMagicBytes,
  sanitizeFilename,
  MAX_FILE_SIZE
};
