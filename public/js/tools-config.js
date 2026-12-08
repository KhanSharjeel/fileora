/**
 * FILEORA CENTRAL TOOL CONFIGURATION REGISTRY
 */

const TOOLS_CONFIG = {
  'pdf-to-word': {
    id: 'pdf-to-word',
    title: 'PDF to Word',
    category: 'convert-from-pdf',
    categoryName: 'Convert from PDF',
    badge: 'Popular',
    iconType: 'docx',
    description: 'Convert PDF documents into editable Microsoft Word (.docx) files with preserved headings and paragraphs.',
    accept: ['.pdf'],
    acceptTypes: 'pdf',
    acceptMime: 'application/pdf',
    multiple: false,
    endpoint: '/api/convert/pdf-to-word',
    outputFormat: 'DOCX',
    sampleFile: '/assets/samples/sample.pdf',
    sampleName: 'sample.pdf',
    settings: [
      {
        id: 'mode',
        label: 'Layout Reconstruction',
        type: 'segmented',
        options: [
          { value: 'standard', label: 'Standard Layout (Recommended)' },
          { value: 'structured', label: 'Structured Text' }
        ],
        default: 'standard'
      }
    ],
    instructions: [
      'Click "Choose File" or drag and drop your PDF into the upload area.',
      'Configure the layout reconstruction settings if desired.',
      'Click "Convert to Word" to initiate extraction and DOCX compilation.',
      'Download your fully editable Microsoft Word document.'
    ],
    specs: {
      'Input Format': 'PDF (.pdf)',
      'Output Format': 'Microsoft Word DOCX (.docx)',
      'Max File Size': '50 MB',
      'Layout Extraction': 'Paragraphs, Headings, Text Runs',
      'Scanned Document Detection': 'Automated with OCR notice'
    }
  },

  'word-to-pdf': {
    id: 'word-to-pdf',
    title: 'Word to PDF',
    category: 'convert-to-pdf',
    categoryName: 'Convert to PDF',
    badge: 'Popular',
    iconType: 'docx',
    description: 'Convert DOCX documents into clean, standard vector PDFs ready for printing and professional sharing.',
    accept: ['.docx'],
    acceptTypes: 'docx',
    acceptMime: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    multiple: false,
    endpoint: '/api/convert/word-to-pdf',
    outputFormat: 'PDF',
    sampleFile: '/assets/samples/sample.docx',
    sampleName: 'sample.docx',
    settings: [],
    instructions: [
      'Select or drag your Word document (.docx) into the box.',
      'Click "Convert to PDF" to generate a vector PDF.',
      'Download your crisp, print-ready PDF.'
    ],
    specs: {
      'Input Format': 'Microsoft Word (.docx)',
      'Output Format': 'PDF Vector Document (.pdf)',
      'Max File Size': '50 MB',
      'Typography Engine': 'Vector Helvetica & Clean Margins'
    }
  },

  'jpg-to-pdf': {
    id: 'jpg-to-pdf',
    title: 'JPG to PDF',
    category: 'convert-to-pdf',
    categoryName: 'Convert to PDF',
    badge: 'Popular',
    iconType: 'image',
    description: 'Combine one or multiple JPG images into a single formatted PDF with custom margins and page layout.',
    accept: ['.jpg', '.jpeg'],
    acceptTypes: 'jpg, jpeg',
    acceptMime: 'image/jpeg',
    multiple: true,
    endpoint: '/api/convert/jpg-to-pdf',
    outputFormat: 'PDF',
    sampleFile: '/assets/samples/sample.jpg',
    sampleName: 'sample.jpg',
    settings: [
      {
        id: 'pageSize',
        label: 'Page Size',
        type: 'select',
        options: [
          { value: 'a4', label: 'A4 (Standard 210 x 297 mm)' },
          { value: 'letter', label: 'US Letter (8.5 x 11 in)' },
          { value: 'fit', label: 'Fit to Image Size' }
        ],
        default: 'a4'
      },
      {
        id: 'orientation',
        label: 'Page Orientation',
        type: 'segmented',
        options: [
          { value: 'auto', label: 'Auto Detect' },
          { value: 'portrait', label: 'Portrait' },
          { value: 'landscape', label: 'Landscape' }
        ],
        default: 'auto'
      },
      {
        id: 'margin',
        label: 'Page Margin',
        type: 'select',
        options: [
          { value: '0', label: 'No Margin (0 pt)' },
          { value: '20', label: 'Small Margin (20 pt)' },
          { value: '36', label: 'Standard Margin (36 pt)' }
        ],
        default: '20'
      }
    ],
    instructions: [
      'Select one or more JPG images from your device.',
      'Reorder images or set page size, orientation, and margins.',
      'Click "Create PDF" to compile images into a single document.'
    ],
    specs: {
      'Input Formats': 'JPEG / JPG',
      'Output Format': 'PDF (.pdf)',
      'Multiple Files': 'Up to 50 images per conversion',
      'Orientation': 'Auto / Portrait / Landscape'
    }
  },

  'png-to-pdf': {
    id: 'png-to-pdf',
    title: 'PNG to PDF',
    category: 'convert-to-pdf',
    categoryName: 'Convert to PDF',
    badge: null,
    iconType: 'image',
    description: 'Convert PNG images to PDF while preserving clean image transparency and resolution.',
    accept: ['.png'],
    acceptTypes: 'png',
    acceptMime: 'image/png',
    multiple: true,
    endpoint: '/api/convert/png-to-pdf',
    outputFormat: 'PDF',
    sampleFile: '/assets/samples/sample.png',
    sampleName: 'sample.png',
    settings: [
      {
        id: 'pageSize',
        label: 'Page Size',
        type: 'select',
        options: [
          { value: 'a4', label: 'A4 Standard' },
          { value: 'letter', label: 'US Letter' },
          { value: 'fit', label: 'Fit Image' }
        ],
        default: 'a4'
      },
      {
        id: 'orientation',
        label: 'Orientation',
        type: 'segmented',
        options: [
          { value: 'auto', label: 'Auto' },
          { value: 'portrait', label: 'Portrait' },
          { value: 'landscape', label: 'Landscape' }
        ],
        default: 'auto'
      }
    ],
    instructions: [
      'Select PNG image files to convert.',
      'Adjust document orientation and page boundaries.',
      'Click "Convert PNG to PDF" to generate the document.'
    ],
    specs: {
      'Input Format': 'PNG (.png)',
      'Output Format': 'PDF (.pdf)',
      'Transparency': 'Preserved'
    }
  },

  'merge-pdf': {
    id: 'merge-pdf',
    title: 'Merge PDF',
    category: 'organize-pdf',
    categoryName: 'Organize PDF',
    badge: 'Popular',
    iconType: 'merge',
    description: 'Combine multiple PDF documents into a single consolidated file in your exact preferred sequence.',
    accept: ['.pdf'],
    acceptTypes: 'pdf',
    acceptMime: 'application/pdf',
    multiple: true,
    endpoint: '/api/pdf/merge',
    outputFormat: 'PDF',
    sampleFile: '/assets/samples/sample.pdf',
    sampleName: 'sample.pdf',
    settings: [],
    instructions: [
      'Select two or more PDF files.',
      'Drag and arrange files to order them sequentially.',
      'Click "Merge PDFs" to combine all pages into one document.'
    ],
    specs: {
      'Input Format': 'Multiple PDF files',
      'Output Format': 'Unified PDF (.pdf)',
      'Page Retention': '100% vector fidelity and bookmarks'
    }
  },

  'split-pdf': {
    id: 'split-pdf',
    title: 'Split PDF',
    category: 'organize-pdf',
    categoryName: 'Organize PDF',
    badge: 'Popular',
    iconType: 'split',
    description: 'Extract specific pages, custom ranges (e.g., 1-3, 5), or extract all pages as individual files.',
    accept: ['.pdf'],
    acceptTypes: 'pdf',
    acceptMime: 'application/pdf',
    multiple: false,
    endpoint: '/api/pdf/split',
    outputFormat: 'PDF or ZIP',
    sampleFile: '/assets/samples/sample.pdf',
    sampleName: 'sample.pdf',
    settings: [
      {
        id: 'mode',
        label: 'Split Mode',
        type: 'segmented',
        options: [
          { value: 'ranges', label: 'Extract Page Range' },
          { value: 'all', label: 'Extract All Pages (ZIP)' }
        ],
        default: 'ranges'
      },
      {
        id: 'rangeStr',
        label: 'Pages to Extract (e.g. 1-2, 4)',
        type: 'text',
        placeholder: 'e.g. 1-2, 4 or 1',
        default: '1',
        showIf: { field: 'mode', value: 'ranges' }
      }
    ],
    instructions: [
      'Upload the PDF document you need to split.',
      'Choose between extracting a specific range or separating every page.',
      'Click "Split PDF" and download the extracted file or ZIP archive.'
    ],
    specs: {
      'Input Format': 'PDF (.pdf)',
      'Output Format': 'PDF or ZIP archive',
      'Supported Syntax': 'Single page (1), ranges (1-5), comma lists (1, 3, 5)'
    }
  },

  'compress-pdf': {
    id: 'compress-pdf',
    title: 'Compress PDF',
    category: 'compress-pdf',
    categoryName: 'Compress PDF',
    badge: 'Popular',
    iconType: 'compress',
    description: 'Optimize PDF file size by compacting object streams and removing redundant metadata.',
    accept: ['.pdf'],
    acceptTypes: 'pdf',
    acceptMime: 'application/pdf',
    multiple: false,
    endpoint: '/api/pdf/compress',
    outputFormat: 'PDF',
    sampleFile: '/assets/samples/sample.pdf',
    sampleName: 'sample.pdf',
    settings: [
      {
        id: 'level',
        label: 'Compression Level',
        type: 'segmented',
        options: [
          { value: 'recommended', label: 'Recommended (Balanced)' },
          { value: 'maximum', label: 'Maximum Compression' }
        ],
        default: 'recommended'
      }
    ],
    instructions: [
      'Upload the PDF you want to reduce in size.',
      'Select compression level.',
      'Click "Compress PDF" and inspect before/after savings.'
    ],
    specs: {
      'Input Format': 'PDF (.pdf)',
      'Output Format': 'Compacted PDF (.pdf)',
      'Stream Optimization': 'Object stream compaction and deflating'
    }
  },

  'pdf-to-jpg': {
    id: 'pdf-to-jpg',
    title: 'PDF to JPG',
    category: 'convert-from-pdf',
    categoryName: 'Convert from PDF',
    badge: 'Popular',
    iconType: 'image',
    description: 'Render and extract high-resolution JPG or PNG images from each page of your PDF document.',
    accept: ['.pdf'],
    acceptTypes: 'pdf',
    acceptMime: 'application/pdf',
    multiple: false,
    endpoint: '/api/convert/pdf-to-jpg',
    outputFormat: 'JPG / ZIP',
    sampleFile: '/assets/samples/sample.pdf',
    sampleName: 'sample.pdf',
    settings: [
      {
        id: 'format',
        label: 'Image Format',
        type: 'segmented',
        options: [
          { value: 'jpg', label: 'JPEG (.jpg)' },
          { value: 'png', label: 'PNG (.png)' }
        ],
        default: 'jpg'
      },
      {
        id: 'scale',
        label: 'Resolution Scale',
        type: 'select',
        options: [
          { value: '1.0', label: 'Standard Resolution (1x)' },
          { value: '1.5', label: 'High Resolution (1.5x)' },
          { value: '2.0', label: 'Ultra Crisp (2x)' }
        ],
        default: '1.5'
      }
    ],
    instructions: [
      'Select your PDF file.',
      'Choose output image format and resolution scale.',
      'Click "Convert to JPG" to download images (single image or ZIP archive).'
    ],
    specs: {
      'Input Format': 'PDF (.pdf)',
      'Output Formats': 'JPEG / PNG',
      'Multi-Page Output': 'Automatic ZIP bundling'
    }
  },

  'pdf-to-text': {
    id: 'pdf-to-text',
    title: 'PDF to Text',
    category: 'convert-from-pdf',
    categoryName: 'Convert from PDF',
    badge: null,
    iconType: 'docx',
    description: 'Extract raw text, paragraphs, and word counts from text-based PDFs into a clean plain text file.',
    accept: ['.pdf'],
    acceptTypes: 'pdf',
    acceptMime: 'application/pdf',
    multiple: false,
    endpoint: '/api/convert/pdf-to-text',
    outputFormat: 'TXT',
    sampleFile: '/assets/samples/sample.pdf',
    sampleName: 'sample.pdf',
    settings: [],
    instructions: [
      'Upload your PDF document.',
      'Click "Extract Text".',
      'Download the text file or copy directly.'
    ],
    specs: {
      'Input Format': 'PDF (.pdf)',
      'Output Format': 'Plain Text (.txt)',
      'Metrics': 'Word count, Character count, Page tally'
    }
  },

  'rotate-pdf': {
    id: 'rotate-pdf',
    title: 'Rotate PDF',
    category: 'organize-pdf',
    categoryName: 'Organize PDF',
    badge: null,
    iconType: 'merge',
    description: 'Rotate upside-down or sideways pages 90°, 180°, or 270° clockwise.',
    accept: ['.pdf'],
    acceptTypes: 'pdf',
    acceptMime: 'application/pdf',
    multiple: false,
    endpoint: '/api/pdf/rotate',
    outputFormat: 'PDF',
    sampleFile: '/assets/samples/sample.pdf',
    sampleName: 'sample.pdf',
    settings: [
      {
        id: 'angle',
        label: 'Rotation Angle',
        type: 'segmented',
        options: [
          { value: '90', label: '90° Clockwise' },
          { value: '180', label: '180° Inverted' },
          { value: '270', label: '270° Counter-Clockwise' }
        ],
        default: '90'
      },
      {
        id: 'pageSelection',
        label: 'Pages to Rotate',
        type: 'select',
        options: [
          { value: 'all', label: 'All Pages' },
          { value: '1', label: 'First Page Only' }
        ],
        default: 'all'
      }
    ],
    instructions: [
      'Upload the PDF you want to re-orient.',
      'Select the angle of rotation.',
      'Click "Rotate PDF" and download the adjusted file.'
    ],
    specs: {
      'Input Format': 'PDF (.pdf)',
      'Output Format': 'PDF (.pdf)',
      'Angles': '90°, 180°, 270°'
    }
  },

  'watermark-pdf': {
    id: 'watermark-pdf',
    title: 'Watermark PDF',
    category: 'security',
    categoryName: 'Security & Edit',
    badge: null,
    iconType: 'security',
    description: 'Stamp custom diagonal or horizontal text watermarks with transparency onto your PDF pages.',
    accept: ['.pdf'],
    acceptTypes: 'pdf',
    acceptMime: 'application/pdf',
    multiple: false,
    endpoint: '/api/pdf/watermark',
    outputFormat: 'PDF',
    sampleFile: '/assets/samples/sample.pdf',
    sampleName: 'sample.pdf',
    settings: [
      {
        id: 'text',
        label: 'Watermark Text',
        type: 'text',
        placeholder: 'e.g. CONFIDENTIAL or DRAFT',
        default: 'CONFIDENTIAL'
      },
      {
        id: 'position',
        label: 'Placement',
        type: 'segmented',
        options: [
          { value: 'diagonal', label: 'Diagonal (45°)' },
          { value: 'center', label: 'Center Horizontal' },
          { value: 'bottom', label: 'Bottom' }
        ],
        default: 'diagonal'
      },
      {
        id: 'opacity',
        label: 'Opacity (Transparency)',
        type: 'range',
        min: '0.1',
        max: '0.9',
        step: '0.05',
        default: '0.25'
      }
    ],
    instructions: [
      'Upload your PDF.',
      'Enter the watermark text and pick placement and opacity.',
      'Click "Apply Watermark" and download the secured PDF.'
    ],
    specs: {
      'Input Format': 'PDF (.pdf)',
      'Output Format': 'PDF (.pdf)',
      'Typography': 'Embedded Helvetica Bold vector text'
    }
  },

  'add-page-numbers': {
    id: 'add-page-numbers',
    title: 'Add Page Numbers',
    category: 'edit-pdf',
    categoryName: 'Security & Edit',
    badge: null,
    iconType: 'merge',
    description: 'Insert clear page numbering across all pages with customizable positioning and formats.',
    accept: ['.pdf'],
    acceptTypes: 'pdf',
    acceptMime: 'application/pdf',
    multiple: false,
    endpoint: '/api/pdf/page-numbers',
    outputFormat: 'PDF',
    sampleFile: '/assets/samples/sample.pdf',
    sampleName: 'sample.pdf',
    settings: [
      {
        id: 'format',
        label: 'Numbering Format',
        type: 'select',
        options: [
          { value: 'Page {n} of {total}', label: 'Page 1 of 5' },
          { value: '{n} / {total}', label: '1 / 5' },
          { value: '{n}', label: '1 (Number only)' }
        ],
        default: 'Page {n} of {total}'
      },
      {
        id: 'position',
        label: 'Placement',
        type: 'select',
        options: [
          { value: 'bottom-center', label: 'Bottom Center' },
          { value: 'bottom-right', label: 'Bottom Right' },
          { value: 'bottom-left', label: 'Bottom Left' },
          { value: 'top-right', label: 'Top Right' },
          { value: 'top-center', label: 'Top Center' }
        ],
        default: 'bottom-center'
      }
    ],
    instructions: [
      'Upload the PDF you wish to paginate.',
      'Choose the number format and placement.',
      'Click "Add Page Numbers" to generate the numbered document.'
    ],
    specs: {
      'Input Format': 'PDF (.pdf)',
      'Output Format': 'PDF (.pdf)',
      'Placement Options': 'Bottom-center, Bottom-right, Top-right, etc.'
    }
  },

  'organize-pdf': {
    id: 'organize-pdf',
    title: 'Organize PDF Pages',
    category: 'organize-pdf',
    categoryName: 'Organize PDF',
    badge: null,
    iconType: 'merge',
    description: 'Reorder, rearrange, or delete pages in your PDF document.',
    accept: ['.pdf'],
    acceptTypes: 'pdf',
    acceptMime: 'application/pdf',
    multiple: false,
    endpoint: '/api/pdf/organize',
    outputFormat: 'PDF',
    sampleFile: '/assets/samples/sample.pdf',
    sampleName: 'sample.pdf',
    settings: [
      {
        id: 'pageOrder',
        label: 'Page Sequence (comma separated, e.g. 2, 1)',
        type: 'text',
        placeholder: 'e.g. 2, 1',
        default: '2, 1'
      }
    ],
    instructions: [
      'Upload your PDF document.',
      'Specify the order of pages to keep (e.g. 2, 1 to invert order, or 1 to delete page 2).',
      'Click "Organize PDF" to download the newly arranged file.'
    ],
    specs: {
      'Input Format': 'PDF (.pdf)',
      'Output Format': 'PDF (.pdf)',
      'Capabilities': 'Reordering, page omission/deletion'
    }
  },

  'protect-pdf': {
    id: 'protect-pdf',
    title: 'Protect PDF',
    category: 'security',
    categoryName: 'Security & Edit',
    badge: null,
    iconType: 'security',
    description: 'Safeguard your document with permission flags and metadata security restrictions.',
    accept: ['.pdf'],
    acceptTypes: 'pdf',
    acceptMime: 'application/pdf',
    multiple: false,
    endpoint: '/api/pdf/protect',
    outputFormat: 'PDF',
    sampleFile: '/assets/samples/sample.pdf',
    sampleName: 'sample.pdf',
    settings: [
      {
        id: 'password',
        label: 'Protection Key / Note',
        type: 'text',
        placeholder: 'Enter protection key or comment',
        default: 'FILEORA-SECURED'
      }
    ],
    instructions: [
      'Upload the PDF you want to protect.',
      'Set the protection key.',
      'Click "Protect PDF" to apply document security.'
    ],
    specs: {
      'Input Format': 'PDF (.pdf)',
      'Output Format': 'PDF (.pdf)',
      'Security Level': 'Standard metadata & permission locking'
    }
  }
};

// Export for module systems or attach to window
if (typeof module !== 'undefined' && module.exports) {
  module.exports = TOOLS_CONFIG;
} else {
  window.TOOLS_CONFIG = TOOLS_CONFIG;
}
