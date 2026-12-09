import { useMemo, useState } from 'react';
import AppShell from '../components/AppShell.jsx';
import { powerReference, productCategories, products } from '../data/productCatalog.js';
import './productKnowledgeV48.css';

const PROFILE_TABS = [
  { id: 'overview', name: 'Overview' },
  { id: 'capabilities', name: 'Capabilities' },
  { id: 'questions', name: 'Common questions' },
  { id: 'limitations', name: 'Limitations & checks' },
  { id: 'resources', name: 'Resources' },
];

function normal(value) {
  return String(value ?? '').toLocaleLowerCase().trim();
}

function ProductPhoto({ product, className = '' }) {
  const [failedSource, setFailedSource] = useState('');
  const hasImage = Boolean(product.image && failedSource !== product.image);
  return (
    <div className={`pk48-photo ${className}`}>
      {hasImage ? (
        <img src={product.image} alt={product.name} loading="lazy" onError={() => setFailedSource(product.image)} />
      ) : (
        <div className="pk48-photo-fallback" aria-label={`Image pending for ${product.name}`} role="img">
          <span aria-hidden="true">▧</span>
          <small>IMAGE PENDING</small>
        </div>
      )}
    </div>
  );
}

function Field({ label, children }) {
  return <div className="pk48-field"><dt>{label}</dt><dd>{children}</dd></div>;
}

function ProfileContent({ product, tab }) {
  if (tab === 'capabilities') return (
    <div className="pk48-tab-content">
      <div className="pk48-section-intro"><h3>Capabilities & technical specifications</h3><p>Based on the product information currently recorded in MonSuite. Confirm model revisions and optional accessories against the latest manufacturer documents.</p></div>
      <div className="pk48-two-column">
        <section className="pk48-inset">
          <h4>Key capabilities</h4>
          {product.highlights?.length ? <ul className="pk48-check-list">{product.highlights.map((item, i) => <li key={`${i}-${item}`}>{item}</li>)}</ul> : <p className="pk48-muted">No capability notes have been entered for this product.</p>}
        </section>
        <section className="pk48-inset">
          <h4>Technical specification</h4>
          {product.specs?.length ? <dl className="pk48-spec-table">{product.specs.map(([label, value], i) => <Field key={`${label}-${i}`} label={label}>{value}</Field>)}</dl> : <p className="pk48-muted">No specification fields have been entered.</p>}
        </section>
      </div>
    </div>
  );

  if (tab === 'questions') {
    const specs = product.specs || [];
    const entries = [
      { q: `What is ${product.shortName || product.name} primarily used for?`, a: product.summary || product.tagline || 'See the product overview and linked documents.' },
      { q: 'Which technical details should I be ready to discuss?', a: specs.length ? `The catalog lists ${specs.slice(0, 4).map(([name, val]) => `${name}: ${val}`).join('; ')}. See Capabilities for the complete list.` : 'No detailed specifications are recorded; consult engineering or the manufacturer documents.' },
      { q: 'What should I check before recommending it?', a: product.setupNotes?.length ? product.setupNotes[0] : 'Confirm the application, exact model/SKU, power, accessories, and installation requirements.' },
      { q: 'Where can I find the supporting documentation?', a: product.relatedDocs?.some((doc) => doc.href) ? 'Open the Resources tab to access the linked manuals and guides.' : 'No direct document link has been assigned to this product yet. Check the Documents library.' },
    ];
    return <div className="pk48-tab-content"><div className="pk48-section-intro"><h3>Questions sales should be able to answer</h3><p>Quick answers assembled from the product profile—not a substitute for a current specification or engineering confirmation.</p></div><div className="pk48-faq">{entries.map(({ q, a }) => <details key={q} className="pk48-faq-item"><summary>{q}<span aria-hidden="true">+</span></summary><p>{a}</p></details>)}</div></div>;
  }

  if (tab === 'limitations') return (
    <div className="pk48-tab-content">
      <div className="pk48-section-intro"><h3>Installation considerations & limitations</h3><p>These are the setup notes recorded for this product, followed by general sales verification checks. Do not treat undocumented capabilities as confirmed.</p></div>
      <section className="pk48-inset"><h4>Product-specific setup notes</h4>{product.setupNotes?.length ? <ul className="pk48-note-list">{product.setupNotes.map((note, i) => <li key={`${i}-${note}`}>{note}</li>)}</ul> : <p className="pk48-muted">No product-specific limitations have been documented yet. Refer to the current manual.</p>}</section>
      <section className="pk48-verify"><h4>Confirm before committing to a customer</h4><ul><li>Exact model, revision, SKU, and available accessories.</li><li>Site conditions and compatibility with the proposed application.</li><li>Required power, installation, and connectivity provisions, where relevant.</li><li>Any capability not supported by the linked product documentation.</li></ul></section>
    </div>
  );

  if (tab === 'resources') {
    const docs = product.relatedDocs || [];
    return <div className="pk48-tab-content"><div className="pk48-section-intro"><h3>Documents & supporting resources</h3><p>Documents remain in their original source locations. Google Drive permissions continue to govern access.</p></div>
      {docs.length ? <div className="pk48-doc-grid">{docs.map((doc, i) => doc.href ? <a className="pk48-doc" href={doc.href} target="_blank" rel="noopener noreferrer" key={`${doc.title}-${i}`}><span className="pk48-doc-icon" aria-hidden="true">▤</span><span><small>{doc.type || 'Document'}</small><strong>{doc.title}</strong><em>Open source document ↗</em></span></a> : <div className="pk48-doc pk48-doc-inactive" key={`${doc.title}-${i}`}><span className="pk48-doc-icon" aria-hidden="true">▤</span><span><small>{doc.type || 'Document'}</small><strong>{doc.title}</strong><em>Link not assigned</em></span></div>)}</div> : <div className="pk48-empty">No documents are linked directly to this product profile yet.</div>}
      <a href="/downloads" className="pk48-text-link">Browse all Documents ↗</a>
    </div>;
  }

  return <div className="pk48-tab-content">
    <div className="pk48-section-intro"><h3>Product overview</h3><p>What this product does and where it fits in the Abatement Technologies lineup.</p></div>
    <div className="pk48-summary">{product.summary || product.tagline || 'No overview has been recorded.'}</div>
    <div className="pk48-two-column">
      <section className="pk48-inset"><h4>At a glance</h4><dl className="pk48-spec-table"><Field label="Product">{product.name}</Field><Field label="SKU / model">{product.sku || 'Not specified'}</Field><Field label="Family">{product.category}</Field>{(product.specs || []).slice(0, 3).map(([label, value], i) => <Field key={`${label}-${i}`} label={label}>{value}</Field>)}</dl></section>
      <section className="pk48-inset"><h4>What sales should know</h4>{product.highlights?.length ? <ul className="pk48-check-list">{product.highlights.slice(0, 5).map((item, i) => <li key={`${i}-${item}`}>{item}</li>)}</ul> : <p className="pk48-muted">No highlights recorded yet.</p>}</section>
    </div>
  </div>;
}

export default function ProductsPage({ user, onLogout, theme, onToggleTheme }) {
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('All');
  const [selectedId, setSelectedId] = useState(products[0]?.id || '');
  const [tab, setTab] = useState('overview');

  const filtered = useMemo(() => products.filter((product) => {
    if (category !== 'All' && product.category !== category) return false;
    const text = [product.name, product.shortName, product.sku, product.category, product.tagline, product.summary, ...(product.highlights || []), ...(product.setupNotes || []), ...(product.specs || []).flat()].join(' ');
    return normal(text).includes(normal(search));
  }), [category, search]);

  const selected = filtered.find((product) => product.id === selectedId) || filtered[0] || null;

  function selectProduct(id) {
    setSelectedId(id);
    setTab('overview');
    if (window.matchMedia?.('(max-width: 920px)').matches) {
      window.requestAnimationFrame(() => document.getElementById('pk48-product-profile')?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
    }
  }

  return (
    <AppShell user={user} onLogout={onLogout} theme={theme} onToggleTheme={onToggleTheme}>
      <main className="page-wrap pk48-page">
        <header className="pk48-hero">
          <div><p className="pk48-overline">MONSUITE / INTERNAL PRODUCT KNOWLEDGE</p><h1>Product Knowledge</h1><p>A technical reference for customer conversations. Find what a product does, what to verify, and the documents that support it.</p></div>
          <div className="pk48-hero-stat"><strong>{products.length}</strong><span>Product profiles</span><small>Information subject to current model documentation</small></div>
        </header>
        <div className="pk48-workspace">
          <aside className="pk48-library" aria-label="Product library">
            <div className="pk48-library-top"><h2>Product library</h2><span>{filtered.length} shown</span></div>
            <label className="pk48-search"><span className="sr-only">Search products</span><span aria-hidden="true">⌕</span><input type="search" placeholder="Search product, SKU, feature…" value={search} onChange={(event) => setSearch(event.target.value)} /></label>
            <div className="pk48-categories" aria-label="Filter product categories">{productCategories.map((cat) => <button key={cat} type="button" className={category === cat ? 'selected' : ''} onClick={() => { setCategory(cat); setTab('overview'); }}>{cat}</button>)}</div>
            <div className="pk48-list">{filtered.length ? filtered.map((product) => <button key={product.id} type="button" onClick={() => selectProduct(product.id)} className={`pk48-product-row ${selected?.id === product.id ? 'selected' : ''}`} aria-pressed={selected?.id === product.id}><ProductPhoto product={product} className="pk48-thumbnail" /><span className="pk48-product-row-text"><strong>{product.shortName || product.name}</strong><small>{product.name}</small><em>{product.sku}</em></span><span className="pk48-row-arrow" aria-hidden="true">›</span></button>) : <p className="pk48-empty">No matching products. Try clearing the search or category filter.</p>}</div>
          </aside>
          <section className="pk48-profile" id="pk48-product-profile" aria-label="Selected product profile">
            {selected ? <>
              <div className="pk48-profile-top"><div className="pk48-profile-intro"><span className="pk48-category-label">{selected.category} / {selected.eyebrow || 'Technical profile'}</span><h2>{selected.name}</h2><p>{selected.tagline}</p><div className="pk48-profile-chips"><span>SKU: {selected.sku || 'Not specified'}</span><span>Internal reference</span></div></div><ProductPhoto product={selected} className="pk48-feature-photo" /></div>
              <nav className="pk48-tabs" aria-label="Product information tabs">{PROFILE_TABS.map((item) => <button key={item.id} type="button" className={tab === item.id ? 'active' : ''} aria-current={tab === item.id ? 'page' : undefined} onClick={() => setTab(item.id)}>{item.name}</button>)}</nav>
              <ProfileContent product={selected} tab={tab} />
              <footer className="pk48-profile-footer"><span>Have a customer question that isn't answered here? Consult the linked product documentation or confirm with the technical team.</span><a href="/support">Technical support ↗</a></footer>
            </> : <div className="pk48-profile-empty"><h2>No product selected</h2><p>Choose a product from the library, or adjust the search and category filters.</p></div>}
          </section>
        </div>
        <details className="pk48-power-reference"><summary>Monitor and sensor power reference</summary><div className="pk48-power-grid">{powerReference.map((row) => <div key={row.label}><span>{row.label}</span><strong>{row.value}</strong></div>)}</div></details>
      </main>
    </AppShell>
  );
}