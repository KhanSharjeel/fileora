const fs = require('fs');
const path = require('path');

const UPLOADS_DIR = path.join(__dirname, '..', 'storage', 'uploads');
const OUTPUTS_DIR = path.join(__dirname, '..', 'storage', 'outputs');

// Retention duration: 30 minutes
const RETENTION_MS = 30 * 60 * 1000;

// Registry of output files: id -> { filePath, filename, mimeType, createdAt, size }
const fileRegistry = new Map();

function registerOutputFile(fileId, filePath, downloadName, mimeType) {
  try {
    const stats = fs.statSync(filePath);
    fileRegistry.set(fileId, {
      filePath,
      downloadName,
      mimeType,
      createdAt: Date.now(),
      size: stats.size
    });
  } catch (err) {
    console.error(`Failed to register file ${fileId}:`, err);
  }
}

function getOutputFile(fileId) {
  return fileRegistry.get(fileId);
}

function removeFile(filePath) {
  try {
    if (filePath && fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
    }
  } catch (err) {
    console.error(`Failed to unlink file ${filePath}:`, err.message);
  }
}

function sweepOldFiles(directory, maxAgeMs) {
  try {
    if (!fs.existsSync(directory)) return;
    const now = Date.now();
    const files = fs.readdirSync(directory);
    for (const file of files) {
      if (file === '.gitkeep') continue;
      const fullPath = path.join(directory, file);
      try {
        const stats = fs.statSync(fullPath);
        if (now - stats.mtimeMs > maxAgeMs) {
          fs.unlinkSync(fullPath);
        }
      } catch (e) {
        // file might have been unlinked already
      }
    }
  } catch (err) {
    console.error(`Error sweeping ${directory}:`, err.message);
  }
}

function cleanupExpired() {
  const now = Date.now();
  // Clean registry
  for (const [fileId, record] of fileRegistry.entries()) {
    if (now - record.createdAt > RETENTION_MS) {
      removeFile(record.filePath);
      fileRegistry.delete(fileId);
    }
  }
  // Sweep disk folders
  sweepOldFiles(UPLOADS_DIR, RETENTION_MS);
  sweepOldFiles(OUTPUTS_DIR, RETENTION_MS);
}

// Start periodic cleanup
function startCleanupSchedule(intervalMs = 5 * 60 * 1000) {
  setInterval(cleanupExpired, intervalMs);
}

module.exports = {
  registerOutputFile,
  getOutputFile,
  removeFile,
  cleanupExpired,
  startCleanupSchedule,
  UPLOADS_DIR,
  OUTPUTS_DIR
};
