import { useCallback } from 'react';
import { useToast } from '../components/Toast.jsx';
import { pourChange } from '../utils/pour.js';
import { useCollection } from './useCollection.jsx';

/**
 * Log one pour from `from` percent: lowers the fill level, adds a history entry,
 * and shows a toast whose Undo puts back the status and level and removes that entry.
 * Returns true if it was saved. The caller must ask for `from` when the level is unknown.
 */
export function usePour() {
  const { updateBottle, latestBottles } = useCollection();
  const toast = useToast();
  return useCallback(
    (bottle, from, note = '') => {
      const { entry, fields } = pourChange(bottle, from, note);
      const before = { status: bottle.status, fillLevel: bottle.fillLevel ?? null };
      const result = updateBottle(bottle.id, fields, { warn: true });
      if (!result.ok) {
        toast(result.error, { tone: 'error' });
        return false;
      }
      const undo = {
        label: 'Undo',
        onClick: () => {
          const now = latestBottles().find((b) => b.id === bottle.id);
          const pours = (now?.pours || []).filter((p) => p.id !== entry.id);
          const r = updateBottle(bottle.id, { ...before, pours }, { warn: true });
          toast(r.ok ? 'Undone' : r.error, { tone: r.ok ? 'info' : 'error' });
        },
      };
      toast(fields.status === 'Empty' ? `That was the last pour of ${bottle.name} — marked Empty.` : `Poured ${bottle.name}. ${fields.fillLevel}% left.`, {
        action: undo,
      });
      return true;
    },
    [updateBottle, latestBottles, toast]
  );
}
