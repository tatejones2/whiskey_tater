import { useEffect, useRef, useState } from 'react';

/** Debounced search input. Press "/" anywhere to jump to it. */
export default function SearchBox({ value, onChange, delay = 200 }) {
  const [text, setText] = useState(value);
  const inputRef = useRef(null);
  const latest = useRef(value);

  // Sync when the URL changes from elsewhere (chip removed, Clear all, Back button…)
  useEffect(() => {
    if (value !== latest.current) {
      latest.current = value;
      setText(value);
    }
  }, [value]);

  useEffect(() => {
    if (text === latest.current) return undefined;
    const t = setTimeout(() => {
      latest.current = text;
      onChange(text);
    }, delay);
    return () => clearTimeout(t);
  }, [text, delay, onChange]);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key !== '/' || e.metaKey || e.ctrlKey) return;
      const tag = document.activeElement?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      e.preventDefault();
      inputRef.current?.focus();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  return (
    <div className="search-box">
      <svg className="search-box__icon" viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
        <circle cx="10.5" cy="10.5" r="6.5" fill="none" stroke="currentColor" strokeWidth="2.2" />
        <path d="M15.5 15.5L21 21" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
      </svg>
      <label htmlFor="collection-search" className="sr-only">
        Search bottles
      </label>
      <input
        ref={inputRef}
        id="collection-search"
        type="search"
        placeholder="Search name, distillery, tags, notes…"
        value={text}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Escape') {
            setText('');
            e.currentTarget.blur();
          }
        }}
        autoComplete="off"
      />
      {text ? (
        <button type="button" className="search-box__clear" onClick={() => setText('')} aria-label="Clear search">
          ×
        </button>
      ) : (
        <kbd className="search-box__kbd" aria-hidden="true">
          /
        </kbd>
      )}
    </div>
  );
}
