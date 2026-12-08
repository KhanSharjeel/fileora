/**
 * FILEORA TOOL WORKSPACE & UPLOAD ENGINE
 */

document.addEventListener('DOMContentLoaded', () => {
  const currentPath = window.location.pathname.replace(/^\/|\/$/g, '');
  const urlParams = new URLSearchParams(window.location.search);
  const toolId = urlParams.get('tool') || currentPath || 'pdf-to-word';

  const tool = window.TOOLS_CONFIG[toolId];
  if (!tool) {
    console.warn(`Tool "${toolId}" not found in registry. Defaulting to pdf-to-word.`);
    if (window.TOOLS_CONFIG['pdf-to-word']) {
      initWorkspace('pdf-to-word');
    }
    return;
  }

  initWorkspace(toolId);
});

function initWorkspace(toolId) {
  const tool = window.TOOLS_CONFIG[toolId];
  if (!tool) return;

  // Set document meta
  document.title = `${tool.title} — Online Document Converter | FILEORA`;
  const metaDesc = document.querySelector('meta[name="description"]');
  if (metaDesc) metaDesc.setAttribute('content', tool.description);

  // Update Breadcrumb & Header
  const breadcrumbCurrent = document.getElementById('breadcrumb-current');
  if (breadcrumbCurrent) breadcrumbCurrent.textContent = tool.title;

  const toolTitleEl = document.getElementById('tool-title');
  if (toolTitleEl) toolTitleEl.textContent = tool.title;

  const toolDescEl = document.getElementById('tool-desc');
  if (toolDescEl) toolDescEl.textContent = tool.description;

  const toolBadgeEl = document.getElementById('tool-badge');
  if (toolBadgeEl) toolBadgeEl.textContent = `${tool.acceptTypes.toUpperCase()} → ${tool.outputFormat}`;

  // Configure File Input
  const fileInput = document.getElementById('file-input');
  if (fileInput) {
    fileInput.accept = tool.accept.join(',');
    fileInput.multiple = Boolean(tool.multiple);
  }

  // Setup Sample File Pill
  const sampleBtn = document.getElementById('sample-test-btn');
  if (sampleBtn && tool.sampleFile) {
    sampleBtn.style.display = 'inline-flex';
    sampleBtn.addEventListener('click', async (e) => {
      e.preventDefault();
      e.stopPropagation();
      try {
        sampleBtn.disabled = true;
        sampleBtn.innerHTML = '<span class="spinner spinner-primary"></span> Loading sample...';
        const sample = await FileoraAPI.loadSampleFile(tool.sampleFile, tool.sampleName, tool.acceptMime);
        handleFilesAdded([sample]);
      } catch (err) {
        showError(`Could not load sample file: ${err.message}`);
      } finally {
        sampleBtn.disabled = false;
        sampleBtn.innerHTML = `
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/></svg>
          Try with Sample File
        `;
      }
    });
  }

  // Render Tool Settings
  renderSettings(tool);

  // Render Documentation & Specs
  renderDocumentation(tool);

  // State
  let selectedFiles = [];
  let isProcessing = false;
  let currentResult = null;

  // DOM Elements
  const dropzone = document.getElementById('dropzone');
  const fileQueue = document.getElementById('file-queue');
  const fileList = document.getElementById('file-list');
  const settingsCard = document.getElementById('settings-card');
  const actionBar = document.getElementById('action-bar');
  const btnProcess = document.getElementById('btn-process');
  const btnReset = document.getElementById('btn-reset');
  const btnAddMore = document.getElementById('btn-add-more');
  const progressCard = document.getElementById('progress-card');
  const progressStatus = document.getElementById('progress-status');
  const progressBarFill = document.getElementById('progress-bar-fill');
  const resultCard = document.getElementById('result-card');
  const resultFilename = document.getElementById('result-filename');
  const resultMetrics = document.getElementById('result-metrics');
  const btnDownload = document.getElementById('btn-download');
  const btnConvertAnother = document.getElementById('btn-convert-another');
  const alertError = document.getElementById('alert-error');
  const errorText = document.getElementById('error-text');

  // Trigger File Picker
  const btnBrowseTrigger = document.getElementById('btn-browse-trigger');
  if (btnBrowseTrigger) {
    btnBrowseTrigger.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      if (fileInput) fileInput.click();
    });
  }

  if (dropzone) {
    dropzone.addEventListener('click', (e) => {
      // Do not trigger file picker if clicked on sample button or action buttons
      if (e.target.closest('#sample-test-btn') || e.target.closest('#btn-browse-trigger')) {
        return;
      }
      if (fileInput) fileInput.click();
    });
  }

  if (btnAddMore) {
    btnAddMore.addEventListener('click', () => {
      if (fileInput) fileInput.click();
    });
  }

  // File Input Change
  if (fileInput) {
    fileInput.addEventListener('change', (e) => {
      if (e.target.files && e.target.files.length > 0) {
        handleFilesAdded(Array.from(e.target.files));
        fileInput.value = ''; // Reset input to allow re-selecting same file
      }
    });
  }

  // Drag and drop events
  if (dropzone) {
    let dragCounter = 0;

    ['dragenter', 'dragover'].forEach(eventName => {
      dropzone.addEventListener(eventName, (e) => {
        e.preventDefault();
        e.stopPropagation();
        dragCounter++;
        dropzone.classList.add('dragover');
      });
    });

    ['dragleave', 'drop'].forEach(eventName => {
      dropzone.addEventListener(eventName, (e) => {
        e.preventDefault();
        e.stopPropagation();
        dragCounter--;
        if (dragCounter <= 0) {
          dragCounter = 0;
          dropzone.classList.remove('dragover');
        }
      });
    });

    dropzone.addEventListener('drop', (e) => {
      const dt = e.dataTransfer;
      if (dt && dt.files && dt.files.length > 0) {
        handleFilesAdded(Array.from(dt.files));
      }
    });
  }

  // Handle Files Added
  function handleFilesAdded(newFiles) {
    hideError();

    // Validate each file
    const validFiles = [];
    for (const file of newFiles) {
      const ext = '.' + file.name.split('.').pop().toLowerCase();
      if (!tool.accept.includes(ext)) {
        showError(`Invalid file type "${file.name}". Accepted formats: ${tool.accept.join(', ')}`);
        continue;
      }
      if (file.size > 50 * 1024 * 1024) {
        showError(`File "${file.name}" exceeds 50MB limit.`);
        continue;
      }
      validFiles.push(file);
    }

    if (validFiles.length === 0) return;

    if (tool.multiple) {
      selectedFiles = [...selectedFiles, ...validFiles];
    } else {
      selectedFiles = [validFiles[0]]; // Single file only
    }

    updateUI();
  }

  // Update UI Elements based on selection
  function updateUI() {
    if (selectedFiles.length === 0) {
      if (dropzone) dropzone.style.display = 'block';
      if (fileQueue) fileQueue.classList.remove('active');
      if (settingsCard) settingsCard.classList.remove('active');
      if (actionBar) actionBar.classList.remove('active');
      return;
    }

    // Hide initial dropzone if single-file tool or if files selected
    if (dropzone && !tool.multiple) {
      dropzone.style.display = 'none';
    }

    // Populate file list
    if (fileList) {
      fileList.innerHTML = '';
      selectedFiles.forEach((file, index) => {
        const item = document.createElement('div');
        item.className = 'file-item animate-fade-in';
        item.innerHTML = `
          <div class="file-item-left">
            <div class="file-item-icon">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/></svg>
            </div>
            <div class="file-item-details">
              <div class="file-item-name" title="${escapeHtml(file.name)}">${escapeHtml(file.name)}</div>
              <div class="file-item-size">${FileoraAPI.formatBytes(file.size)}</div>
            </div>
          </div>
          <button class="file-item-remove" type="button" title="Remove file" data-index="${index}">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
          </button>
        `;
        fileList.appendChild(item);
      });

      // Hook remove buttons
      fileList.querySelectorAll('.file-item-remove').forEach(btn => {
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          const idx = parseInt(btn.dataset.index, 10);
          selectedFiles.splice(idx, 1);
          updateUI();
        });
      });
    }

    if (fileQueue) fileQueue.classList.add('active');
    if (tool.settings && tool.settings.length > 0 && settingsCard) {
      settingsCard.classList.add('active');
    }
    if (actionBar) actionBar.classList.add('active');

    // Update process button label
    if (btnProcess) {
      let actionLabel = `Convert to ${tool.outputFormat}`;
      if (tool.id === 'merge-pdf') actionLabel = `Merge ${selectedFiles.length} PDFs`;
      if (tool.id === 'split-pdf') actionLabel = 'Split PDF';
      if (tool.id === 'compress-pdf') actionLabel = 'Compress PDF';
      if (tool.id === 'rotate-pdf') actionLabel = 'Rotate PDF';
      if (tool.id === 'watermark-pdf') actionLabel = 'Apply Watermark';
      if (tool.id === 'add-page-numbers') actionLabel = 'Add Page Numbers';
      if (tool.id === 'organize-pdf') actionLabel = 'Reorganize Pages';
      if (tool.id === 'protect-pdf') actionLabel = 'Protect PDF';

      btnProcess.innerHTML = `
        <span>${actionLabel}</span>
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="9 18 15 12 9 6"/></svg>
      `;
    }
  }

  // Reset Workspace
  function resetWorkspace() {
    selectedFiles = [];
    isProcessing = false;
    currentResult = null;
    hideError();

    if (dropzone) dropzone.style.display = 'block';
    if (fileQueue) fileQueue.classList.remove('active');
    if (settingsCard) settingsCard.classList.remove('active');
    if (actionBar) actionBar.classList.remove('active');
    if (progressCard) progressCard.classList.remove('active');
    if (resultCard) resultCard.classList.remove('active');
    if (progressBarFill) progressBarFill.style.width = '0%';
  }

  if (btnReset) btnReset.addEventListener('click', resetWorkspace);
  if (btnConvertAnother) btnConvertAnother.addEventListener('click', resetWorkspace);

  // Process Conversion
  if (btnProcess) {
    btnProcess.addEventListener('click', async () => {
      if (selectedFiles.length === 0 || isProcessing) return;

      isProcessing = true;
      hideError();

      // Show Progress View
      if (fileQueue) fileQueue.classList.remove('active');
      if (settingsCard) settingsCard.classList.remove('active');
      if (actionBar) actionBar.classList.remove('active');
      if (progressCard) progressCard.classList.add('active');

      const formData = new FormData();

      if (tool.multiple) {
        selectedFiles.forEach(file => formData.append('files', file));
      } else {
        formData.append('file', selectedFiles[0]);
      }

      // Collect settings
      if (tool.settings) {
        tool.settings.forEach(setting => {
          const input = document.getElementById(`setting-${setting.id}`);
          if (input) {
            formData.append(setting.id, input.value);
          }
        });
      }

      try {
        const response = await FileoraAPI.uploadAndProcess(
          tool.endpoint,
          formData,
          (percent, statusMsg) => {
            if (progressBarFill) progressBarFill.style.width = `${percent}%`;
            if (progressStatus) progressStatus.textContent = statusMsg;
          }
        );

        currentResult = response;
        showResult(response);
      } catch (err) {
        console.error('Processing error:', err);
        showError(err.message || 'Conversion failed. Please verify file integrity and try again.');
        if (progressCard) progressCard.classList.remove('active');
        if (fileQueue) fileQueue.classList.add('active');
        if (actionBar) actionBar.classList.add('active');
      } finally {
        isProcessing = false;
      }
    });
  }

  // Display Result Card
  function showResult(result) {
    if (progressCard) progressCard.classList.remove('active');
    if (resultCard) resultCard.classList.add('active');

    if (resultFilename) {
      resultFilename.textContent = result.filename;
    }

    if (resultMetrics) {
      resultMetrics.innerHTML = '';

      // Format Pill
      const formatPill = document.createElement('div');
      formatPill.className = 'metric-pill';
      formatPill.innerHTML = `<strong>Format:</strong> ${result.format || tool.outputFormat}`;
      resultMetrics.appendChild(formatPill);

      // File Size Pill
      if (result.size) {
        const sizePill = document.createElement('div');
        sizePill.className = 'metric-pill';
        sizePill.innerHTML = `<strong>Output Size:</strong> ${FileoraAPI.formatBytes(result.size)}`;
        resultMetrics.appendChild(sizePill);
      }

      // Savings pill for compression
      if (result.savingsPercent !== undefined && result.savingsPercent > 0) {
        const savingsPill = document.createElement('div');
        savingsPill.className = 'metric-pill highlight';
        savingsPill.innerHTML = `<strong>Savings:</strong> -${result.savingsPercent}% (${FileoraAPI.formatBytes(result.savingsBytes)})`;
        resultMetrics.appendChild(savingsPill);
      }

      // Page Count Pill
      if (result.pages || result.pageCount || result.pagesRotated) {
        const pagePill = document.createElement('div');
        pagePill.className = 'metric-pill';
        const pCount = result.pages || result.pageCount || result.pagesRotated;
        pagePill.innerHTML = `<strong>Pages:</strong> ${pCount}`;
        resultMetrics.appendChild(pagePill);
      }

      // Scanned doc alert
      if (result.isScanned) {
        const ocrPill = document.createElement('div');
        ocrPill.className = 'metric-pill';
        ocrPill.style.color = '#B45309';
        ocrPill.style.background = '#FEF3C7';
        ocrPill.innerHTML = `<strong>Notice:</strong> Scanned PDF with minimal text. OCR advised.`;
        resultMetrics.appendChild(ocrPill);
      }
    }

    if (btnDownload) {
      btnDownload.onclick = () => {
        FileoraAPI.downloadFile(result.fileId, result.filename);
      };
    }
  }

  // Error Banner helpers
  function showError(msg) {
    if (alertError && errorText) {
      errorText.textContent = msg;
      alertError.classList.add('active');
    }
  }

  function hideError() {
    if (alertError) alertError.classList.remove('active');
  }
}

// Render dynamic settings form based on tool configuration
function renderSettings(tool) {
  const settingsGrid = document.getElementById('settings-grid');
  if (!settingsGrid || !tool.settings || tool.settings.length === 0) return;

  settingsGrid.innerHTML = '';

  tool.settings.forEach(setting => {
    const group = document.createElement('div');
    group.className = 'setting-group';
    group.id = `group-${setting.id}`;

    const label = document.createElement('label');
    label.className = 'setting-label';
    label.innerHTML = `<span>${setting.label}</span>`;

    if (setting.type === 'segmented') {
      const control = document.createElement('div');
      control.className = 'segmented-control';

      const hiddenInput = document.createElement('input');
      hiddenInput.type = 'hidden';
      hiddenInput.id = `setting-${setting.id}`;
      hiddenInput.value = setting.default;
      group.appendChild(hiddenInput);

      setting.options.forEach(opt => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = `segmented-btn ${opt.value === setting.default ? 'active' : ''}`;
        btn.textContent = opt.label;
        btn.addEventListener('click', () => {
          control.querySelectorAll('.segmented-btn').forEach(b => b.classList.remove('active'));
          btn.classList.add('active');
          hiddenInput.value = opt.value;

          // Check conditional fields (e.g. show/hide rangeStr in split-pdf)
          tool.settings.forEach(other => {
            if (other.showIf && other.showIf.field === setting.id) {
              const otherGroup = document.getElementById(`group-${other.id}`);
              if (otherGroup) {
                otherGroup.style.display = opt.value === other.showIf.value ? 'flex' : 'none';
              }
            }
          });
        });
        control.appendChild(btn);
      });

      group.appendChild(label);
      group.appendChild(control);
    } else if (setting.type === 'select') {
      const select = document.createElement('select');
      select.className = 'setting-select';
      select.id = `setting-${setting.id}`;

      setting.options.forEach(opt => {
        const option = document.createElement('option');
        option.value = opt.value;
        option.textContent = opt.label;
        if (opt.value === setting.default) option.selected = true;
        select.appendChild(option);
      });

      group.appendChild(label);
      group.appendChild(select);
    } else if (setting.type === 'text') {
      const input = document.createElement('input');
      input.type = 'text';
      input.className = 'setting-input';
      input.id = `setting-${setting.id}`;
      input.placeholder = setting.placeholder || '';
      input.value = setting.default || '';

      group.appendChild(label);
      group.appendChild(input);
    } else if (setting.type === 'range') {
      const badge = document.createElement('span');
      badge.className = 'setting-value-badge';
      badge.textContent = Math.round(parseFloat(setting.default) * 100) + '%';
      label.appendChild(badge);

      const range = document.createElement('input');
      range.type = 'range';
      range.className = 'setting-range';
      range.id = `setting-${setting.id}`;
      range.min = setting.min || '0';
      range.max = setting.max || '1';
      range.step = setting.step || '0.1';
      range.value = setting.default;

      range.addEventListener('input', () => {
        badge.textContent = Math.round(parseFloat(range.value) * 100) + '%';
      });

      group.appendChild(label);
      group.appendChild(range);
    }

    settingsGrid.appendChild(group);
  });
}

// Render instructions, specifications table, and related tools
function renderDocumentation(tool) {
  const stepsList = document.getElementById('doc-steps-list');
  if (stepsList && tool.instructions) {
    stepsList.innerHTML = '';
    tool.instructions.forEach(step => {
      const li = document.createElement('li');
      li.className = 'doc-step-item';
      li.textContent = step;
      stepsList.appendChild(li);
    });
  }

  const specsTable = document.getElementById('doc-specs-table');
  if (specsTable && tool.specs) {
    specsTable.innerHTML = '';
    Object.entries(tool.specs).forEach(([key, val]) => {
      const tr = document.createElement('tr');
      tr.innerHTML = `<th>${escapeHtml(key)}</th><td>${escapeHtml(val)}</td>`;
      specsTable.appendChild(tr);
    });
  }

  const relatedGrid = document.getElementById('related-tools-grid');
  if (relatedGrid) {
    relatedGrid.innerHTML = '';
    const allTools = Object.values(window.TOOLS_CONFIG);
    const related = allTools.filter(t => t.id !== tool.id).slice(0, 4);

    related.forEach(rel => {
      const a = document.createElement('a');
      a.className = 'related-tool-card';
      a.href = `/${rel.id}`;
      a.innerHTML = `
        <div class="related-tool-icon">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/></svg>
        </div>
        <span class="related-tool-title">${escapeHtml(rel.title)}</span>
      `;
      relatedGrid.appendChild(a);
    });
  }
}

function escapeHtml(str) {
  if (!str) return '';
  return str.toString()
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}
