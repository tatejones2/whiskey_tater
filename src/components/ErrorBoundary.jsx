import { Component } from 'react';
import { LAST_QUERY_KEY } from '../config.js';
import { downloadFile } from '../utils/csv.js';
import { readCorruptCopies, readRaw } from '../utils/storage.js';

/**
 * Last resort when a page crashes: a way back, and a way to get the saved data out.
 * Works without the collection context (which may be what failed) and never
 * changes the saved collection.
 */
export default class ErrorBoundary extends Component {
  state = { failed: false, retried: false, note: '' };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  // The page drew successfully after "Back", so a later crash counts as a first one.
  componentDidUpdate() {
    if (this.state.retried && !this.state.failed) this.setState({ retried: false });
  }

  goBack = () => {
    // Drop the search/filter part of the address, in case that is what broke the page.
    try {
      sessionStorage.removeItem(LAST_QUERY_KEY);
    } catch {
      /* ignore */
    }
    window.location.hash = '#/';
    this.setState({ failed: false, retried: true, note: '' });
  };

  download = () => {
    const raw = readRaw() ?? readCorruptCopies()[0]?.raw;
    if (raw == null) {
      this.setState({ note: 'Nothing has been saved in this browser yet, so there is nothing to download.' });
      return;
    }
    downloadFile('whiskey-tater-saved-data.json', raw, 'application/json');
    this.setState({ note: 'Download started. Check that the file arrived before changing anything.' });
  };

  render() {
    if (!this.state.failed) return this.props.children;
    const { retried } = this.state;
    return (
      <main className="container main">
        <div className="page empty-state empty-state--big" role="alert">
          <p className="eyebrow">Something went wrong</p>
          <h1 className="page-title">{retried ? 'Spilled again.' : 'We spilled one.'}</h1>
          <p>
            {retried
              ? 'Going back didn’t help: the collection couldn’t be shown either. Your saved data is still in this browser. Download it to be safe, then reload the page.'
              : 'This page couldn’t be shown. Nothing was deleted: whatever you had saved is still in this browser.'}
          </p>
          <div className="empty-state__actions">
            <button type="button" className="btn btn-primary" onClick={this.goBack}>
              Back to the collection
            </button>
            <button type="button" className="btn btn-secondary" onClick={this.download}>
              Download saved data
            </button>
            {retried && (
              <button type="button" className="btn btn-secondary" onClick={() => window.location.reload()}>
                Reload the page
              </button>
            )}
          </div>
          {this.state.note && <p className="muted">{this.state.note}</p>}
        </div>
      </main>
    );
  }
}
