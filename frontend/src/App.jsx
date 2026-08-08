import { useEffect, useMemo, useState } from 'react';

function useDebouncedValue(value, delay) {
  const [debouncedValue, setDebouncedValue] = useState(value);

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedValue(value), delay);
    return () => window.clearTimeout(timer);
  }, [value, delay]);

  return debouncedValue;
}

function SearchIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M10.5 4a6.5 6.5 0 1 1 0 13 6.5 6.5 0 0 1 0-13Zm0-2a8.5 8.5 0 1 0 5.32 15.1l4.04 4.03a1 1 0 0 0 1.41-1.41l-4.03-4.04A8.5 8.5 0 0 0 10.5 2Z" />
    </svg>
  );
}

function ResultCard({ item }) {
  return (
    <article className="result-card">
      <div className="result-card__top">
        <span className="pill">{item.category}</span>
        <span className="score">{item.relevanceLabel}</span>
      </div>
      <h3>{item.name}</h3>
      <p>{item.description}</p>
      <div className="tags">
        {item.tags.split(',').map((tag) => (
          <span key={tag.trim()}>{tag.trim()}</span>
        ))}
      </div>
    </article>
  );
}

export default function App() {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState([]);
  const [status, setStatus] = useState('idle');
  const [error, setError] = useState('');
  const [lastSearched, setLastSearched] = useState('');

  const debouncedQuery = useDebouncedValue(query, 300);
  const trimmedQuery = useMemo(() => debouncedQuery.trim(), [debouncedQuery]);

  useEffect(() => {
    const controller = new AbortController();

    async function runSearch() {
      if (!trimmedQuery) {
        setResults([]);
        setError('');
        setStatus('idle');
        setLastSearched('');
        return;
      }

      try {
        setStatus('loading');
        setError('');

        const response = await fetch(`/api/search?query=${encodeURIComponent(trimmedQuery)}`, {
          signal: controller.signal,
        });

        if (!response.ok) {
          throw new Error('Unable to fetch search results right now.');
        }

        const payload = await response.json();
        setResults(payload.results ?? []);
        setLastSearched(trimmedQuery);
        setStatus((payload.results ?? []).length > 0 ? 'success' : 'empty');
      } catch (searchError) {
        if (searchError.name === 'AbortError') {
          return;
        }

        setResults([]);
        setStatus('error');
        setError(searchError.message || 'Something went wrong.');
      }
    }

    runSearch();
    return () => controller.abort();
  }, [trimmedQuery]);

  return (
    <main className="page-shell">
      <section className="hero-panel">
        <div className="hero-copy">
          <span className="eyebrow">Smart Search</span>
          <h1>Search data quickly with a polished live experience.</h1>
          <p>
            A responsive React search UI with 300ms debounce, an Express API, and MySQL-backed
            results for clean, low-noise filtering.
          </p>
        </div>

        <div className="search-panel">
          <label className="search-box" htmlFor="search-input">
            <SearchIcon />
            <input
              id="search-input"
              type="text"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search products, docs, teams, or categories"
              autoComplete="off"
            />
          </label>

          <div className="search-meta">
            <span>Debounced at 300ms</span>
            <span>MySQL powered</span>
            <span>Express API</span>
          </div>
        </div>
      </section>

      <section className="results-panel">
        {status === 'idle' && (
          <div className="state-card">
            <h2>Start typing to search</h2>
            <p>Enter at least one character to fetch matching rows from MySQL.</p>
          </div>
        )}

        {status === 'loading' && (
          <div className="state-card">
            <div className="spinner" />
            <h2>Searching</h2>
            <p>Looking through the catalog for “{trimmedQuery}”.</p>
          </div>
        )}

        {status === 'error' && (
          <div className="state-card error-state">
            <h2>Search error</h2>
            <p>{error}</p>
          </div>
        )}

        {status === 'empty' && (
          <div className="state-card">
            <h2>No results</h2>
            <p>
              Nothing matched “{lastSearched}”. Try a different keyword or a broader category.
            </p>
          </div>
        )}

        {status === 'success' && (
          <>
            <div className="results-header">
              <h2>
                {results.length} match{results.length === 1 ? '' : 'es'} for “{lastSearched}”
              </h2>
              <p>Results come directly from the Express API and MySQL.</p>
            </div>

            <div className="results-grid">
              {results.map((item) => (
                <ResultCard key={item.id} item={item} />
              ))}
            </div>
          </>
        )}
      </section>
    </main>
  );
}