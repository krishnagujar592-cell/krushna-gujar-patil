export const AG = window.AntiGem;

export const state = {
  activeTab: 'home',
  overlayStack: [],
  docs: [],
  favorites: new Set(AG.storage.get('fav_tools', ['merge-pdf', 'compress-pdf', 'images-to-pdf', 'smart-scanner', 'ai-summarizer', 'dark-mode-pdf', 'booklet-pdf'])),
  recentTools: AG.storage.get('recent_tools', []),
  googleUser: AG.storage.get('google_user', null),
  gemini: AG.storage.get('gemini_cfg', { apiKey: '', model: 'gemini-2.5-flash' }),
  oauthCfg: AG.storage.get('oauth_cfg', { clientId: '', accessToken: '' }),
  iosTheme: AG.storage.get('ios_theme', 'liquid-light'), // 'liquid-light' | 'liquid-dark' | 'frost-white'
  pinnedIds: new Set(AG.storage.get('pinned_docs', [])),
  readingProgress: AG.storage.get('reading_progress', {}), // { [docId]: { pct, idx, updatedAt } }
  selectedBatchIds: new Set(),
  batchMode: false,
  notifications: AG.storage.get('activity_log', [
    { id: 'welcome', title: 'DocuFlow AI • iOS Liquid Glass', body: '120 on-device PDF, Image, AI & Scanner tools ready.', ts: Date.now() }
  ]),
  signatures: AG.storage.get('saved_signatures', []),
  selectedCategory: 'All',
  toolsOnlyFav: false,
  toolsQuery: '',
  filesFilter: 'All',
  activeDoc: null,
  activeTool: null,
  aiDoc: null,
  aiHistory: []
};

export function saveFavorites() {
  AG.storage.set('fav_tools', Array.from(state.favorites));
}

export function togglePinnedDoc(docId) {
  if (state.pinnedIds.has(docId)) state.pinnedIds.delete(docId);
  else state.pinnedIds.add(docId);
  AG.storage.set('pinned_docs', Array.from(state.pinnedIds));
}

export function setReadingProgress(docId, idx, total) {
  if (!docId || !total) return;
  const pct = Math.min(100, Math.max(1, Math.round(((idx + 1) / total) * 100)));
  state.readingProgress[docId] = { idx, total, pct, updatedAt: Date.now() };
  AG.storage.set('reading_progress', state.readingProgress);
}

export function setIosTheme(theme) {
  state.iosTheme = theme;
  AG.storage.set('ios_theme', theme);
}

export function pushRecentTool(toolId) {
  state.recentTools = [toolId, ...state.recentTools.filter(id => id !== toolId)].slice(0, 12);
  AG.storage.set('recent_tools', state.recentTools);
}

export function setGoogleUser(user) {
  state.googleUser = user;
  if (user) AG.storage.set('google_user', user);
  else AG.storage.remove('google_user');
}

export function setGeminiCfg(cfg) {
  state.gemini = { ...state.gemini, ...cfg };
  AG.storage.set('gemini_cfg', state.gemini);
}

export function setOAuthCfg(cfg) {
  state.oauthCfg = { ...state.oauthCfg, ...cfg };
  AG.storage.set('oauth_cfg', state.oauthCfg);
}

export function addActivity(title, body) {
  const entry = { id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`, title, body, ts: Date.now() };
  state.notifications = [entry, ...state.notifications].slice(0, 30);
  AG.storage.set('activity_log', state.notifications);
}

export function saveSignatures(list) {
  state.signatures = list;
  AG.storage.set('saved_signatures', list);
}

export function formatBytes(bytes = 0) {
  if (!bytes || bytes < 1024) return `${bytes || 0} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function formatDate(ms) {
  const d = new Date(ms || Date.now());
  return d.toLocaleDateString(undefined, { day: '2-digit', month: 'short', year: 'numeric' });
}

export function escapeHtml(str = '') {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}
