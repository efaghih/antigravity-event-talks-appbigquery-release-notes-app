// ==========================================================================
// APPLICATION STATE
// ==========================================================================
let state = {
    updates: [],
    filteredUpdates: [],
    selectedFilter: 'all',
    searchQuery: '',
    selectedUpdateForTweet: null,
    isLoading: false
};

// ==========================================================================
// DOM ELEMENTS
// ==========================================================================
const DOM = {
    // Navigation & Filters
    navAll: document.getElementById('nav-all'),
    filterBtns: document.querySelectorAll('.filter-btn'),
    refreshBtn: document.getElementById('refresh-btn'),
    lastUpdated: document.getElementById('last-updated-time'),
    
    // Header
    searchInput: document.getElementById('search-input'),
    statsCount: document.getElementById('stats-count'),
    
    // States
    loadingState: document.getElementById('loading-state'),
    errorState: document.getElementById('error-state'),
    errorMessage: document.getElementById('error-message'),
    errorRetryBtn: document.getElementById('error-retry-btn'),
    emptyState: document.getElementById('empty-state'),
    clearFiltersBtn: document.getElementById('clear-filters-btn'),
    
    // Feed
    releasesFeed: document.getElementById('releases-feed'),
    
    // Tweet Modal
    tweetModal: document.getElementById('tweet-modal'),
    modalNotePreview: document.getElementById('modal-note-preview'),
    tweetText: document.getElementById('tweet-text'),
    tweetCharCount: document.getElementById('tweet-char-count'),
    tweetCharWarning: document.getElementById('tweet-char-warning'),
    modalCloseBtn: document.getElementById('modal-close-btn'),
    modalCancelBtn: document.getElementById('modal-cancel-btn'),
    modalTweetBtn: document.getElementById('modal-tweet-btn'),
    
    // Toast
    toast: document.getElementById('toast'),
    toastMessage: document.getElementById('toast-message')
};

// ==========================================================================
// EVENT LISTENERS
// ==========================================================================
document.addEventListener('DOMContentLoaded', () => {
    // Initial fetch
    fetchReleases(false);
    
    // Refresh button
    DOM.refreshBtn.addEventListener('click', () => {
        if (!state.isLoading) {
            fetchReleases(true);
        }
    });
    
    // Retry button on error
    DOM.errorRetryBtn.addEventListener('click', () => {
        fetchReleases(true);
    });

    // Reset filters button
    DOM.clearFiltersBtn.addEventListener('click', resetFilters);
    
    // Navigation filters
    DOM.navAll.addEventListener('click', () => selectFilter('all'));
    DOM.filterBtns.forEach(btn => {
        btn.addEventListener('click', () => {
            selectFilter(btn.getAttribute('data-filter'));
        });
    });
    
    // Search input
    DOM.searchInput.addEventListener('input', (e) => {
        state.searchQuery = e.target.value.toLowerCase().trim();
        applyFiltersAndRender();
    });
    
    // Tweet modal close & cancel
    DOM.modalCloseBtn.addEventListener('click', closeTweetModal);
    DOM.modalCancelBtn.addEventListener('click', closeTweetModal);
    
    // Tweet character count listener
    DOM.tweetText.addEventListener('input', updateCharCount);
    
    // Open Twitter Web Intent
    DOM.modalTweetBtn.addEventListener('click', executeTweet);
    
    // Escape key closes modal
    window.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && !DOM.tweetModal.classList.contains('hidden')) {
            closeTweetModal();
        }
    });
});

// ==========================================================================
// DATA FETCHING & API
// ==========================================================================
async function fetchReleases(forceRefresh = false) {
    setLoadingState(true);
    
    if (forceRefresh) {
        DOM.refreshBtn.classList.add('loading');
        DOM.refreshBtn.disabled = true;
    }
    
    try {
        const url = `/api/releases?refresh=${forceRefresh}`;
        const response = await fetch(url);
        
        if (!response.ok) {
            throw new Error(`Server returned status: ${response.status}`);
        }
        
        const data = await response.json();
        
        state.updates = data.updates || [];
        state.filteredUpdates = [...state.updates];
        
        // Update last updated timestamp
        if (data.last_updated) {
            // Simple format time
            const dateObj = new Date();
            const timeStr = dateObj.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
            DOM.lastUpdated.textContent = timeStr;
        }
        
        setErrorState(null);
        applyFiltersAndRender();
        
        if (forceRefresh) {
            showToast("Feed refreshed successfully!");
        }
    } catch (err) {
        console.error("Error fetching release notes:", err);
        setErrorState(err.message || "Failed to load release notes.");
    } finally {
        setLoadingState(false);
        if (forceRefresh) {
            DOM.refreshBtn.classList.remove('loading');
            DOM.refreshBtn.disabled = false;
        }
    }
}

// ==========================================================================
// FILTER & SEARCH LOGIC
// ==========================================================================
function selectFilter(filterName) {
    state.selectedFilter = filterName;
    
    // Update active nav styling
    if (filterName === 'all') {
        DOM.navAll.classList.add('active');
        DOM.filterBtns.forEach(btn => btn.classList.remove('active'));
    } else {
        DOM.navAll.classList.remove('active');
        DOM.filterBtns.forEach(btn => {
            if (btn.getAttribute('data-filter') === filterName) {
                btn.classList.add('active');
            } else {
                btn.classList.remove('active');
            }
        });
    }
    
    applyFiltersAndRender();
}

function resetFilters() {
    DOM.searchInput.value = '';
    state.searchQuery = '';
    selectFilter('all');
}

function applyFiltersAndRender() {
    let filtered = [...state.updates];
    
    // Apply filter by category type
    if (state.selectedFilter !== 'all') {
        filtered = filtered.filter(item => item.type.toLowerCase() === state.selectedFilter.toLowerCase());
    }
    
    // Apply filter by search query
    if (state.searchQuery) {
        const query = state.searchQuery;
        filtered = filtered.filter(item => {
            return item.date.toLowerCase().includes(query) || 
                   item.type.toLowerCase().includes(query) || 
                   item.content_text.toLowerCase().includes(query);
        });
    }
    
    state.filteredUpdates = filtered;
    DOM.statsCount.textContent = filtered.length;
    
    renderFeed();
}

// ==========================================================================
// RENDER UI COMS
// ==========================================================================
function renderFeed() {
    // Clear feed
    DOM.releasesFeed.innerHTML = '';
    
    if (state.isLoading) {
        return; // Handled by setLoadingState
    }
    
    if (state.filteredUpdates.length === 0) {
        DOM.releasesFeed.classList.add('hidden');
        DOM.emptyState.classList.remove('hidden');
        return;
    }
    
    DOM.emptyState.classList.add('hidden');
    DOM.releasesFeed.classList.remove('hidden');
    
    state.filteredUpdates.forEach(update => {
        const card = createCardElement(update);
        DOM.releasesFeed.appendChild(card);
    });
}

function createCardElement(update) {
    const card = document.createElement('article');
    const typeClass = `type-${update.type.toLowerCase()}`;
    card.className = `release-card ${typeClass}`;
    card.id = `card-${update.id}`;
    
    // Prepare HTML content
    card.innerHTML = `
        <div class="card-header">
            <div class="badge-wrapper">
                <span class="type-badge">${update.type}</span>
                <span class="card-date">${update.date}</span>
            </div>
            <div class="select-indicator-wrapper">
                <label class="select-checkbox-label" title="Select to tweet">
                    <input type="checkbox" class="card-select-checkbox" data-id="${update.id}">
                    <span class="checkbox-custom"></span>
                </label>
            </div>
        </div>
        
        <div class="card-body">
            ${update.content_html}
        </div>
        
        <div class="card-footer">
            <a href="${update.link}" target="_blank" rel="noopener noreferrer" class="btn-card-docs">
                <span>View Docs</span>
                <svg viewBox="0 0 24 24" width="14" height="14" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round">
                    <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"></path>
                    <polyline points="15 3 21 3 21 9"></polyline>
                    <line x1="10" y1="14" x2="21" y2="3"></line>
                </svg>
            </a>
            <button class="btn-tweet-direct" data-id="${update.id}">
                <svg viewBox="0 0 24 24" width="14" height="14">
                    <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"></path>
                </svg>
                <span>Tweet</span>
            </button>
        </div>
    `;
    
    // Add Click listener to the Tweet button
    const tweetBtn = card.querySelector('.btn-tweet-direct');
    tweetBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        openTweetModal(update);
    });
    
    // Select checkbox logic (adds background styling when selected)
    const checkbox = card.querySelector('.card-select-checkbox');
    checkbox.addEventListener('change', () => {
        if (checkbox.checked) {
            card.classList.add('selected');
        } else {
            card.classList.remove('selected');
        }
    });
    
    return card;
}

// ==========================================================================
// STATES & VIEWS UTILITIES
// ==========================================================================
function setLoadingState(isLoading) {
    state.isLoading = isLoading;
    if (isLoading) {
        DOM.loadingState.classList.remove('hidden');
        DOM.releasesFeed.classList.add('hidden');
        DOM.errorState.classList.add('hidden');
        DOM.emptyState.classList.add('hidden');
    } else {
        DOM.loadingState.classList.add('hidden');
    }
}

function setErrorState(errorMsg) {
    if (errorMsg) {
        DOM.errorMessage.textContent = errorMsg;
        DOM.errorState.classList.remove('hidden');
        DOM.releasesFeed.classList.add('hidden');
        DOM.emptyState.classList.add('hidden');
        DOM.loadingState.classList.add('hidden');
    } else {
        DOM.errorState.classList.add('hidden');
    }
}

function showToast(message) {
    DOM.toastMessage.textContent = message;
    DOM.toast.classList.add('show');
    DOM.toast.classList.remove('hidden');
    
    setTimeout(() => {
        DOM.toast.classList.remove('show');
        setTimeout(() => {
            DOM.toast.classList.add('hidden');
        }, 300);
    }, 3000);
}

// ==========================================================================
// TWITTER TWEET COMPOSER MODAL
// ==========================================================================
function openTweetModal(update) {
    state.selectedUpdateForTweet = update;
    
    // Pre-populate raw content box
    DOM.modalNotePreview.innerHTML = `
        <strong>${update.date} - ${update.type}</strong>
        <div>${update.content_html}</div>
    `;
    
    // Generate drafted tweet text
    const draftText = generateTweetDraft(update);
    DOM.tweetText.value = draftText;
    
    // Display character count
    updateCharCount();
    
    // Show modal
    DOM.tweetModal.classList.remove('hidden');
    
    // Focus textarea and set cursor at end
    setTimeout(() => {
        DOM.tweetText.focus();
        DOM.tweetText.setSelectionRange(draftText.length, draftText.length);
    }, 100);
}

function closeTweetModal() {
    DOM.tweetModal.classList.add('hidden');
    state.selectedUpdateForTweet = null;
}

function generateTweetDraft(update) {
    const typeLabel = update.type.toUpperCase();
    const date = update.date;
    const link = update.link || "https://cloud.google.com/bigquery/docs/release-notes";
    
    // Core tags
    const tags = " #BigQuery #GoogleCloud";
    
    // Calculate space for header text and tags
    // "BigQuery [TYPE] (Date): <ShortText> #BigQuery #GoogleCloud <Link>"
    const prefix = `BigQuery [${typeLabel}] (${date}): `;
    const suffix = `${tags} ${link}`;
    
    const staticLength = prefix.length + suffix.length;
    const maxTextLength = 280 - staticLength - 4; // 4 chars buffer for spacer and "..."
    
    let text = update.content_text || "";
    if (text.length > maxTextLength) {
        // Truncate at word boundary
        let truncated = text.substring(0, maxTextLength);
        const lastSpace = truncated.lastIndexOf(" ");
        if (lastSpace > 0) {
            truncated = truncated.substring(0, lastSpace);
        }
        text = truncated + "...";
    }
    
    return `${prefix}${text}${suffix}`;
}

function updateCharCount() {
    const text = DOM.tweetText.value;
    const len = text.length;
    
    DOM.tweetCharCount.textContent = len;
    
    // Styles depending on length limits
    if (len > 280) {
        DOM.tweetCharCount.className = "char-count exceeded";
        DOM.tweetCharWarning.classList.remove('hidden');
        DOM.modalTweetBtn.disabled = true;
    } else if (len > 260) {
        DOM.tweetCharCount.className = "char-count warning";
        DOM.tweetCharWarning.classList.add('hidden');
        DOM.modalTweetBtn.disabled = false;
    } else {
        DOM.tweetCharCount.className = "char-count";
        DOM.tweetCharWarning.classList.add('hidden');
        DOM.modalTweetBtn.disabled = false;
    }
}

function executeTweet() {
    const text = DOM.tweetText.value;
    if (text.length > 280) {
        showToast("Cannot post: Tweet text exceeds 280 characters.");
        return;
    }
    
    const encodedText = encodeURIComponent(text);
    const tweetUrl = `https://twitter.com/intent/tweet?text=${encodedText}`;
    
    // Open Twitter intent in new window
    window.open(tweetUrl, '_blank', 'width=550,height=420,toolbar=no,menubar=no,scrollbars=yes');
    
    closeTweetModal();
    showToast("Twitter intent opened in a new tab!");
}
