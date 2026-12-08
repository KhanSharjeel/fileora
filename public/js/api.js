/**
 * FILEORA CLIENT API CLIENT
 */

const FileoraAPI = {
  /**
   * Upload file(s) with real-time upload progress tracking
   */
  uploadAndProcess(endpoint, formData, onProgress) {
    return new Promise((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      xhr.open('POST', endpoint, true);

      // Track genuine upload progress
      if (xhr.upload && onProgress) {
        xhr.upload.addEventListener('progress', (e) => {
          if (e.lengthComputable) {
            const percentComplete = Math.round((e.loaded / e.total) * 90); // 0-90% upload
            onProgress(percentComplete, 'Uploading file...');
          }
        });
      }

      xhr.onload = () => {
        if (onProgress) {
          onProgress(95, 'Processing and generating document...');
        }

        try {
          const response = JSON.parse(xhr.responseText);
          if (xhr.status >= 200 && xhr.status < 300 && response.success) {
            if (onProgress) onProgress(100, 'Complete!');
            resolve(response);
          } else {
            const errorMsg = response.error || `Server responded with status ${xhr.status}`;
            reject(new Error(errorMsg));
          }
        } catch (err) {
          reject(new Error(xhr.responseText || `Unexpected server error (${xhr.status})`));
        }
      };

      xhr.onerror = () => {
        reject(new Error('Network error occurred. Please check your connection and try again.'));
      };

      xhr.ontimeout = () => {
        reject(new Error('Processing request timed out. Please try with a smaller file.'));
      };

      xhr.timeout = 120000; // 2 minutes timeout
      xhr.send(formData);
    });
  },

  /**
   * Safe trigger of file download
   */
  downloadFile(fileId, filename) {
    const downloadUrl = `/api/download/${encodeURIComponent(fileId)}`;
    const link = document.createElement('a');
    link.href = downloadUrl;
    link.download = filename || 'document';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  },

  /**
   * Fetch sample file as a genuine File object for instant testing
   */
  async loadSampleFile(url, filename, mimeType) {
    const response = await fetch(url);
    if (!response.ok) throw new Error(`Could not load sample file: ${response.statusText}`);
    const blob = await response.blob();
    return new File([blob], filename, { type: mimeType });
  },

  /**
   * Format bytes to readable string (e.g. 1.25 MB)
   */
  formatBytes(bytes, decimals = 1) {
    if (!bytes || bytes === 0) return '0 B';
    const k = 1024;
    const dm = decimals < 0 ? 0 : decimals;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(dm)) + ' ' + sizes[i];
  }
};

window.FileoraAPI = FileoraAPI;
