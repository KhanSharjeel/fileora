/**
 * FILEORA GLOBAL NAVIGATION, SEARCH MODAL & INTERACTION CONTROLLER
 */

document.addEventListener('DOMContentLoaded', () => {
  initHeader();
  initGlobalSearch();
  initCategoryTabs();
});

// Header scroll & mobile menu
function initHeader() {
  const header = document.querySelector('.header');
  const mobileToggle = document.querySelector('.mobile-menu-btn');
  const navLinks = document.querySelector('.nav-links');

  if (header) {
    window.addEventListener('scroll', () => {
      if (window.scrollY > 20) {
        header.classList.add('scrolled');
      } else {
        header.classList.remove('scrolled');
      }
    }, { passive: true });
  }

  if (mobileToggle && navLinks) {
    mobileToggle.addEventListener('click', () => {
      navLinks.classList.toggle('mobile-open');
    });
  }

  // Highlight active nav link
  const currentPath = window.location.pathname;
  document.querySelectorAll('.nav-link').forEach(link => {
    const href = link.getAttribute('href');
    if (href === currentPath || (href !== '/' && currentPath.startsWith(href))) {
      link.classList.add('active');
    }
  });
}

// Global Search Overlay & Keyboard Shortcut (Cmd/Ctrl + K)
function initGlobalSearch() {
  const searchModalBackdrop = document.getElementById('search-modal-backdrop');
  const searchModalInput = document.getElementById('search-modal-input');
  const searchModalResults = document.getElementById('search-modal-results');
  const headerSearchBtn = document.getElementById('header-search-btn');

  if (!searchModalBackdrop) return;

  function openSearchModal() {
    searchModalBackdrop.classList.add('active');
    if (searchModalInput) {
      searchModalInput.value = '';
      searchModalInput.focus();
      renderSearchResults('');
    }
  }

  function closeSearchModal() {
    searchModalBackdrop.classList.remove('active');
  }

  if (headerSearchBtn) {
    headerSearchBtn.addEventListener('click', openSearchModal);
  }

  searchModalBackdrop.addEventListener('click', (e) => {
    if (e.target === searchModalBackdrop) {
      closeSearchModal();
    }
  });

  // Global Keyboard shortcuts: Ctrl/Cmd + K to open, Escape to close
  window.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      openSearchModal();
    }
    if (e.key === 'Escape' && searchModalBackdrop.classList.contains('active')) {
      closeSearchModal();
    }
  });

  if (searchModalInput) {
    searchModalInput.addEventListener('input', (e) => {
      renderSearchResults(e.target.value.trim());
    });
  }

  function renderSearchResults(query) {
    if (!searchModalResults || !window.TOOLS_CONFIG) return;

    const tools = Object.values(window.TOOLS_CONFIG);
    const q = query.toLowerCase();

    const matches = tools.filter(tool => {
      if (!q) return true;
      return (
        tool.title.toLowerCase().includes(q) ||
        tool.description.toLowerCase().includes(q) ||
        tool.acceptTypes.toLowerCase().includes(q) ||
        tool.outputFormat.toLowerCase().includes(q)
      );
    });

    if (matches.length === 0) {
      searchModalResults.innerHTML = `
        <div style="padding: 2rem; text-align: center; color: var(--color-text-muted);">
          No tools found matching "<strong>${escapeHtml(query)}</strong>"
        </div>
      `;
      return;
    }

    searchModalResults.innerHTML = '';
    matches.forEach(tool => {
      const item = document.createElement('a');
      item.className = 'search-result-item';
      item.href = `/${tool.id}`;
      item.innerHTML = `
        <div class="search-result-info">
          <div class="search-result-icon">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/></svg>
          </div>
          <div>
            <div class="search-result-title">${escapeHtml(tool.title)}</div>
            <div class="search-result-desc">${escapeHtml(tool.description)}</div>
          </div>
        </div>
        <span class="format-pill">${tool.acceptTypes.toUpperCase()} → ${tool.outputFormat}</span>
      `;
      searchModalResults.appendChild(item);
    });
  }
}

// Category Tabs & Homepage Live Filtering
function initCategoryTabs() {
  const tabs = document.querySelectorAll('.category-tab');
  const toolCards = document.querySelectorAll('.tool-card');
  const heroSearchInput = document.getElementById('hero-search-input');
  const heroSearchClear = document.getElementById('hero-search-clear');
  const toolsEmpty = document.getElementById('tools-empty');

  let activeCategory = 'all';
  let activeSearch = '';

  function filterCards() {
    let visibleCount = 0;

    toolCards.forEach(card => {
      const category = card.dataset.category || '';
      const title = card.querySelector('.tool-card-title')?.textContent?.toLowerCase() || '';
      const desc = card.querySelector('.tool-card-desc')?.textContent?.toLowerCase() || '';
      const isPopular = card.dataset.popular === 'true';

      const matchesCategory =
        activeCategory === 'all' ||
        (activeCategory === 'popular' && isPopular) ||
        category === activeCategory;

      const matchesSearch =
        !activeSearch ||
        title.includes(activeSearch) ||
        desc.includes(activeSearch);

      if (matchesCategory && matchesSearch) {
        card.style.display = 'flex';
        visibleCount++;
      } else {
        card.style.display = 'none';
      }
    });

    if (toolsEmpty) {
      if (visibleCount === 0) {
        toolsEmpty.classList.add('visible');
      } else {
        toolsEmpty.classList.remove('visible');
      }
    }
  }

  tabs.forEach(tab => {
    tab.addEventListener('click', () => {
      tabs.forEach(t => t.classList.remove('active'));
      tab.classList.add('active');
      activeCategory = tab.dataset.category || 'all';
      filterCards();
    });
  });

  if (heroSearchInput) {
    heroSearchInput.addEventListener('input', (e) => {
      activeSearch = e.target.value.trim().toLowerCase();
      if (heroSearchClear) {
        heroSearchClear.classList.toggle('visible', Boolean(activeSearch));
      }
      filterCards();
    });

    if (heroSearchClear) {
      heroSearchClear.addEventListener('click', () => {
        heroSearchInput.value = '';
        activeSearch = '';
        heroSearchClear.classList.remove('visible');
        filterCards();
        heroSearchInput.focus();
      });
    }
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
