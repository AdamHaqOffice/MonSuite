import { useEffect, useMemo, useState } from 'react';
import AppShell from '../components/AppShell.jsx';
import {
  downloads,
  downloadProducts,
  downloadTypes,
} from '../data/downloadsCatalog.js';
import {
  addAdminDownload,
  deleteAdminContentItem,
  subscribeAdminContent,
  updateAdminContentItem,
} from '../utils/adminContent.js';

// v48: document access is governed by the destination (e.g. Workspace Drive permissions).
// Never turn unknown or unsafe URLs into clickable document actions.
function getSafeUrl(value) {
  const raw = String(value || '').trim();
  if (!raw) return '';
  if (raw.startsWith('/') && !raw.startsWith('//') && !raw.includes('\\')) return raw;
  try {
    const url = new URL(raw);
    return url.protocol === 'https:' || url.protocol === 'http:' ? url.href : '';
  } catch {
    return '';
  }
}

function getLanguage(doc) {
  // The existing catalog has no language property, so older entries remain English.
  // Only explicitly tagged translations appear under French.
  const value = String(doc.language || '').trim();
  if (!value) return 'English';
  if (/^(fr|français|francais|french)(-|_|$)/i.test(value)) return 'French';
  if (/^(en|english)(-|_|$)/i.test(value)) return 'English';
  return value;
}

function getGoogleLinkInfo(rawUrl) {
  const safeUrl = getSafeUrl(rawUrl);
  if (!safeUrl || safeUrl.startsWith('/')) return null;
  const url = new URL(safeUrl);
  const host = url.hostname.toLowerCase();
  if (host === 'docs.google.com') {
    const match = url.pathname.match(/^\/(document|spreadsheets|presentation)\/d\/([^/]+)/);
    if (match) return { type: match[1], id: match[2], url: safeUrl };
  }
  if (host === 'drive.google.com') {
    const fileMatch = url.pathname.match(/^\/file\/d\/([^/]+)/);
    if (fileMatch) return { type: 'file', id: fileMatch[1], url: safeUrl };
    const folderMatch = url.pathname.match(/^\/drive\/folders\/([^/]+)/);
    if (folderMatch) return { type: 'folder', id: folderMatch[1], url: safeUrl };
    const id = url.searchParams.get('id');
    if (id && /^\/(?:open|uc|file\/d|drive\/u\/\d+\/folders)/.test(url.pathname)) {
      return { type: 'file', id, url: safeUrl };
    }
  }
  return { type: 'link', url: safeUrl };
}

function getOpenUrl(rawUrl) {
  const url = getSafeUrl(rawUrl);
  if (!url) return '';
  const info = getGoogleLinkInfo(url);
  // Retain the original Drive/Docs link, preserving account, sharing and any query params.
  return info?.url || url;
}

function getDownloadUrl(rawUrl) {
  const url = getSafeUrl(rawUrl);
  if (!url) return '';
  const info = getGoogleLinkInfo(url);
  if (!info) return url; // Hosted firmware/PDF/static files: use the original URL.
  if (info.type === 'folder') return ''; // Drive folders cannot be downloaded as a single file.
  const nativeFormats = { document: 'docx', spreadsheets: 'xlsx', presentation: 'pptx' };
  if (nativeFormats[info.type]) {
    const format = nativeFormats[info.type];
    const kind = info.type;
    return `https://docs.google.com/${kind}/d/${encodeURIComponent(info.id)}/export?format=${format}`;
  }
  if (info.type === 'file') return `https://drive.google.com/uc?export=download&id=${encodeURIComponent(info.id)}`;
  // Other links may be webpages, not actual downloads: open rather than mislabel as download.
  const pathname = new URL(info.url).pathname;
  return /\.(?:pdf|docx?|xlsx?|pptx?|zip|txt|csv|hex|bin|jpg|jpeg|png|svg)$/i.test(pathname) ? info.url : '';
}

const statusOrder = {
  Current: 0,
  Reference: 1,
  Archive: 2,
  Draft: 3,
};

function normalize(value) {
  return String(value || '').toLowerCase().trim();
}

function emptyDownloadForm() {
  return {
    title: '',
    product: 'PPM4',
    type: 'Manual',
    language: 'English',
    status: 'Current',
    published: true,
    updated: new Date().toISOString().slice(0, 10),
    size: 'DOCX',
    href: '',
    description: '',
    sourcePath: 'Admin added',
  };
}

export default function DownloadsPage({ user, onLogout, theme, onToggleTheme, adminMode, canUseAdminMode }) {
  const [query, setQuery] = useState('');
  const [activeType, setActiveType] = useState('All');
  const [activeProduct, setActiveProduct] = useState('All');
  const [activeLanguage, setActiveLanguage] = useState('All');
  const [adminDownloads, setAdminDownloads] = useState([]);
  const [adminSource, setAdminSource] = useState('Loading');
  const [form, setForm] = useState(emptyDownloadForm);
  const [saving, setSaving] = useState(false);

  useEffect(() => subscribeAdminContent('downloads', (items, meta) => {
    setAdminDownloads(items);
    setAdminSource(meta.source);
  }), []);

  const visibleAdminDownloads = useMemo(() => (
    adminMode ? adminDownloads : adminDownloads.filter((doc) => doc.published !== false)
  ), [adminDownloads, adminMode]);

  const allDownloads = useMemo(() => [...visibleAdminDownloads, ...downloads], [visibleAdminDownloads]);

  const dynamicTypes = useMemo(
    () => ['All', ...Array.from(new Set([...downloadTypes.filter((t) => t !== 'All'), ...allDownloads.map((doc) => doc.type)])).filter(Boolean)],
    [allDownloads],
  );

  const dynamicProducts = useMemo(
    () => ['All', ...Array.from(new Set([...downloadProducts.filter((p) => p !== 'All'), ...allDownloads.map((doc) => doc.product)])).filter(Boolean)],
    [allDownloads],
  );

  const dynamicLanguages = useMemo(
    () => ['All', ...Array.from(new Set(['English', 'French', ...allDownloads.map((doc) => getLanguage(doc))]))],
    [allDownloads],
  );

  function getTypeCount(type) {
    if (type === 'All') return allDownloads.length;
    return allDownloads.filter((doc) => doc.type === type).length;
  }

  function getLanguageCount(language) {
    if (language === 'All') return allDownloads.length;
    return allDownloads.filter((doc) => getLanguage(doc) === language).length;
  }

  const filteredDownloads = useMemo(() => {
    const q = normalize(query);
    return allDownloads
      .filter((doc) => activeType === 'All' || doc.type === activeType)
      .filter((doc) => activeProduct === 'All' || doc.product === activeProduct)
      .filter((doc) => activeLanguage === 'All' || getLanguage(doc) === activeLanguage)
      .filter((doc) => {
        if (!q) return true;
        return [doc.title, doc.product, doc.type, getLanguage(doc), doc.status, doc.description, doc.sourcePath]
          .join(' ')
          .toLowerCase()
          .includes(q);
      })
      .sort((a, b) => {
        const statusCompare = (statusOrder[a.status] ?? 9) - (statusOrder[b.status] ?? 9);
        if (statusCompare !== 0) return statusCompare;
        return String(a.product || '').localeCompare(String(b.product || '')) || String(a.title || '').localeCompare(String(b.title || ''));
      });
  }, [query, activeType, activeProduct, activeLanguage, allDownloads]);

  const currentCount = allDownloads.filter((doc) => doc.status === 'Current').length;
  const referenceCount = allDownloads.filter((doc) => doc.status !== 'Current').length;

  function updateField(field, value) {
    setForm((current) => ({ ...current, [field]: value }));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (!form.title.trim() || !getSafeUrl(form.href)) return;
    setSaving(true);
    try {
      await addAdminDownload({
        ...form,
        title: form.title.trim(),
        product: form.product.trim() || 'General',
        type: form.type.trim() || 'Manual',
        language: form.language.trim() || 'English',
        status: form.status.trim() || 'Current',
        published: form.published,
        href: form.href.trim(),
        description: form.description.trim() || 'Admin-added document link.',
        sourcePath: form.sourcePath.trim() || 'Admin added',
      });
      setForm(emptyDownloadForm());
    } finally {
      setSaving(false);
    }
  }

  async function togglePublished(item) {
    await updateAdminContentItem('downloads', item.id, { published: item.published === false });
  }

  async function removeItem(item) {
    const ok = window.confirm(`Delete admin download: ${item.title}?`);
    if (!ok) return;
    await deleteAdminContentItem('downloads', item.id);
  }

  return (
    <AppShell user={user} onLogout={onLogout} theme={theme} onToggleTheme={onToggleTheme} adminMode={adminMode} canUseAdminMode={canUseAdminMode}>
      <main className="page-wrap downloads-page">
        <section className="hero-card downloads-hero compact-human-hero">
          <div>
            <p className="eyebrow">Document library</p>
            <h1>Documents</h1>
            <p>Current manuals, quick guides, firmware notes, and setup references.</p>
          </div>
          <div className="download-stats-card subtle-panel">
            <strong>{allDownloads.length}</strong>
            <span>Total docs</span>
            <small>{currentCount} current · {referenceCount} reference/archive</small>
          </div>
        </section>

        {adminMode && (
          <section className="admin-editor-panel real-admin-panel">
            <div className="section-subhead compact-admin-head">
              <div>
                <p className="eyebrow">Admin</p>
                <h2>Add manual or download link</h2>
              </div>
              <p>{adminSource === 'Firestore' ? 'Publishing to Firestore. Published links appear for all users.' : 'Using local staging because Firestore is not available/configured.'}</p>
            </div>
            <form className="admin-form" onSubmit={handleSubmit}>
              <label><span>Title</span><input value={form.title} onChange={(e) => updateField('title', e.target.value)} placeholder="New sensor quick guide" /></label>
              <label><span>Product</span><input value={form.product} onChange={(e) => updateField('product', e.target.value)} placeholder="PPM4 / RPM / Scrubbers" /></label>
              <label><span>Type</span><input value={form.type} onChange={(e) => updateField('type', e.target.value)} placeholder="Manual / Quick Guide / Firmware" /></label>
              <label>
                <span>Language</span>
                <select value={form.language} onChange={(e) => updateField('language', e.target.value)}>
                  <option value="English">English</option>
                  <option value="French">French</option>
                </select>
              </label>
              <label><span>Status</span><input value={form.status} onChange={(e) => updateField('status', e.target.value)} placeholder="Current / Reference / Archive" /></label>
              <label><span>Updated</span><input type="date" value={form.updated} onChange={(e) => updateField('updated', e.target.value)} /></label>
              <label><span>Size</span><input value={form.size} onChange={(e) => updateField('size', e.target.value)} placeholder="2.3 MB / DOCX" /></label>
              <label className="admin-check-row"><input type="checkbox" checked={form.published} onChange={(e) => updateField('published', e.target.checked)} /><span>Publish to users</span></label>
              <label className="full-span"><span>Link</span><input value={form.href} onChange={(e) => updateField('href', e.target.value)} placeholder="Google Drive / Docs link or approved file URL" />{form.href && !getSafeUrl(form.href) && <small role="alert">Enter a valid https:// link or a relative file path starting with /.</small>}</label>
              <label className="full-span"><span>Description</span><textarea value={form.description} onChange={(e) => updateField('description', e.target.value)} placeholder="What this document is used for." /></label>
              <label className="full-span"><span>Source note</span><input value={form.sourcePath} onChange={(e) => updateField('sourcePath', e.target.value)} placeholder="Admin added / folder name" /></label>
              <button className="button primary" type="submit" disabled={saving}>{saving ? 'Saving...' : 'Add document'}</button>
            </form>

            {adminDownloads.length ? (
              <div className="admin-manage-list">
                {adminDownloads.map((doc) => (
                  <div className="admin-manage-row" key={doc.id}>
                    <div><strong>{doc.title}</strong><small>{doc.product} · {getLanguage(doc)} · {doc.status} · {doc.storageSource || adminSource} · {doc.published === false ? 'Hidden' : 'Published'}</small></div>
                    <button className="button secondary small" type="button" onClick={() => togglePublished(doc)}>{doc.published === false ? 'Publish' : 'Hide'}</button>
                    <button className="button secondary small danger" type="button" onClick={() => removeItem(doc)}>Delete</button>
                  </div>
                ))}
              </div>
            ) : null}
          </section>
        )}

        <section className="download-controls" aria-label="Download filters">
          <label className="download-search">
            <span>Search documents</span>
            <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search PPM4, RPM, cellular, firmware, Wi-Fi, français..." />
          </label>

          <div className="download-filter-row">
            <div>
              <span className="filter-label">Language</span>
              <div className="download-chip-row">
                {dynamicLanguages.map((language) => (
                  <button
                    className={`download-chip ${activeLanguage === language ? 'active' : ''}`}
                    key={language}
                    onClick={() => setActiveLanguage(language)}
                  >
                    {language} <small>{getLanguageCount(language)}</small>
                  </button>
                ))}
              </div>
            </div>

            <div>
              <span className="filter-label">Type</span>
              <div className="download-chip-row">
                {dynamicTypes.map((type) => (
                  <button className={`download-chip ${activeType === type ? 'active' : ''}`} key={type} onClick={() => setActiveType(type)}>
                    {type} <small>{getTypeCount(type)}</small>
                  </button>
                ))}
              </div>
            </div>

            <div>
              <span className="filter-label">Product</span>
              <div className="download-chip-row product-chips">
                {dynamicProducts.map((product) => (
                  <button className={`download-chip ${activeProduct === product ? 'active' : ''}`} key={product} onClick={() => setActiveProduct(product)}>
                    {product}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </section>

        <section className="download-results-head">
          <div><strong>{filteredDownloads.length}</strong><span>matching documents</span></div>
          <p>Old temp files and archive folders stay out of the live library.</p>
        </section>

        <section className="download-card-grid" aria-label="Documents">
          {filteredDownloads.map((doc) => (
            <article className={`download-card status-${String(doc.status || 'Reference').toLowerCase()}`} key={doc.id}>
              <div className="download-card-top">
                <span className={`download-type type-${String(doc.type || 'Reference').toLowerCase().replaceAll(' ', '-')}`}>{doc.type}</span>
                <span className={`download-status ${String(doc.status || 'Reference').toLowerCase()}`}>{doc.status}</span>
              </div>
              <h2>{doc.title}</h2>
              <p>{doc.description}</p>
              <dl className="download-meta">
                <div><dt>Product</dt><dd>{doc.product}</dd></div>
                <div><dt>Language</dt><dd>{getLanguage(doc)}</dd></div>
                <div><dt>Updated</dt><dd>{doc.updated}</dd></div>
                <div><dt>Source</dt><dd>{doc.sourcePath}</dd></div>
              </dl>
              <div className="download-actions">
                {getOpenUrl(doc.href) ? (
                  <>
                    {getDownloadUrl(doc.href) && (
                      <a className="button primary small" href={getDownloadUrl(doc.href)} target="_blank" rel="noopener noreferrer">Download</a>
                    )}
                    <a className="button secondary small" href={getOpenUrl(doc.href)} target="_blank" rel="noopener noreferrer">Open</a>
                  </>
                ) : <button className="button secondary small disabled" type="button" disabled>Valid document link needed</button>}
              </div>
            </article>
          ))}
        </section>

        {!filteredDownloads.length && (
          <section className="empty-downloads"><h2>No documents found</h2><p>Try clearing the search box or selecting a different product, language, or type filter.</p></section>
        )}
      </main>
    </AppShell>
  );
}