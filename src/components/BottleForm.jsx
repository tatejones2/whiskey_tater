import { useMemo, useRef, useState } from 'react';
import { COMMON_SUBTYPES, MASH_BILLS, STATUSES, WHISKEY_TYPES } from '../config.js';
import { useCollection } from '../hooks/useCollection.jsx';
import { formatAbv, isBlank, todayISO } from '../utils/format.js';
import { uniqueValues } from '../utils/filter.js';
import { getScoreBand } from '../utils/score.js';
import BottleImage from './BottleImage.jsx';
import ScoreBadge from './ScoreBadge.jsx';

const EMPTY = {
  name: '',
  distillery: '',
  brand: '',
  type: 'Bourbon',
  subtype: '',
  mashBill: 'Unknown',
  origin: '',
  proof: '',
  age: '',
  sizeMl: 750,
  price: '',
  purchaseDate: '',
  purchasedFrom: '',
  status: 'Sealed',
  fillLevel: 100,
  dateOpened: '',
  score: '',
  nose: '',
  palate: '',
  finish: '',
  notes: '',
  favorite: false,
  wouldRebuy: false,
  tags: [],
  imageUrl: '',
};

const toForm = (b) => {
  const f = { ...EMPTY, ...b };
  for (const k of ['proof', 'age', 'price', 'score']) f[k] = isBlank(f[k]) ? '' : String(f[k]);
  if (isBlank(f.fillLevel)) f.fillLevel = ''; // unknown level
  f.tags = (f.tags || []).filter((t) => t !== 'Sample');
  return f;
};

const num = (v) => (isBlank(v) ? null : Number(v));

/** Read an image file and shrink it to a reasonable data URL for localStorage. */
function resizeImage(file, maxSize = 720) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = reject;
    reader.onload = () => {
      const img = new Image();
      img.onerror = reject;
      img.onload = () => {
        // Always settle: saving is blocked until this promise finishes.
        try {
          const scale = Math.min(1, maxSize / Math.max(img.width, img.height));
          const canvas = document.createElement('canvas');
          canvas.width = Math.round(img.width * scale);
          canvas.height = Math.round(img.height * scale);
          canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
          resolve(canvas.toDataURL('image/jpeg', 0.82));
        } catch (err) {
          reject(err);
        }
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

function Field({ label, error, hint, children, className = '', htmlFor, required }) {
  return (
    <div className={`field ${error ? 'has-error' : ''} ${className}`}>
      <label htmlFor={htmlFor}>
        {label}
        {required && (
          <span className="req" aria-hidden="true">
            {' '}
            *
          </span>
        )}
      </label>
      {children}
      {hint && !error && <p className="field__hint">{hint}</p>}
      {error && (
        <p className="field__error" id={`${htmlFor}-error`} role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

function TagInput({ id, value, onChange, suggestions }) {
  const [text, setText] = useState('');
  const add = (raw) => {
    const t = raw.trim().replace(/,$/, '');
    if (t && !value.includes(t)) onChange([...value, t]);
    setText('');
  };
  return (
    <div className="tag-input">
      {value.map((t) => (
        <button type="button" key={t} className="chip chip--removable" onClick={() => onChange(value.filter((x) => x !== t))} aria-label={`Remove tag ${t}`}>
          {t} <span className="chip__x" aria-hidden="true">×</span>
        </button>
      ))}
      <input
        id={id}
        list={`${id}-list`}
        value={text}
        placeholder={value.length ? 'Add another…' : 'Type a tag and press Enter'}
        onChange={(e) => {
          if (e.target.value.endsWith(',')) add(e.target.value);
          else setText(e.target.value);
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            e.preventDefault();
            add(text);
          } else if (e.key === 'Backspace' && !text && value.length) onChange(value.slice(0, -1));
        }}
        onBlur={() => text && add(text)}
      />
      <datalist id={`${id}-list`}>
        {suggestions.filter((s) => !value.includes(s)).map((s) => (
          <option key={s} value={s} />
        ))}
      </datalist>
    </div>
  );
}

export default function BottleForm({ initial, onSubmit, onCancel, submitLabel = 'Save bottle' }) {
  const { bottles } = useCollection();
  const [form, setForm] = useState(() => toForm(initial || {}));
  const [errors, setErrors] = useState({});
  const [submitted, setSubmitted] = useState(false);
  const [photoBusy, setPhotoBusy] = useState(false);
  const photoRequest = useRef(0); // only the most recent photo choice may change the form
  const [saveError, setSaveError] = useState(null); // { message, attempt }

  const distilleries = useMemo(() => uniqueValues(bottles, (b) => b.distillery), [bottles]);
  const allTags = useMemo(() => uniqueValues(bottles, (b) => b.tags || []).filter((t) => t !== 'Sample'), [bottles]);
  const subtypes = useMemo(() => [...new Set([...COMMON_SUBTYPES, ...uniqueValues(bottles, (b) => b.subtype)])], [bottles]);

  const rated = form.score !== '';

  const validate = (f) => {
    const e = {};
    if (!f.name.trim()) e.name = 'Give the bottle a name.';
    if (!f.distillery.trim()) e.distillery = 'Who made it?';
    if (!WHISKEY_TYPES.includes(f.type)) e.type = 'Pick a type.';
    if (f.proof === '') e.proof = 'Proof is required.';
    else if (Number(f.proof) <= 0 || Number(f.proof) > 200) e.proof = 'Proof should be between 1 and 200.';
    if (f.age !== '' && (Number(f.age) < 0 || Number(f.age) > 100)) e.age = 'Age should be 0–100 years.';
    if (f.price !== '' && Number(f.price) < 0) e.price = 'Price can’t be negative.';
    if (f.score !== '' && (Number(f.score) < 0 || Number(f.score) > 100)) e.score = 'Score is 0–100.';
    if (!STATUSES.includes(f.status)) e.status = 'Pick a status.';
    return e;
  };

  const set = (k, v) => {
    setForm((f) => {
      const next = { ...f, [k]: v };
      if (k === 'status' && v === 'Open' && (f.fillLevel === 100 || f.fillLevel === 0)) next.fillLevel = f.status === 'Sealed' ? 95 : 50;
      if (k === 'status' && v !== 'Sealed' && !f.dateOpened) next.dateOpened = todayISO();
      if (submitted) setErrors(validate(next));
      return next;
    });
  };

  const onPhoto = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const request = ++photoRequest.current;
    const isLatest = () => request === photoRequest.current;
    setPhotoBusy(true);
    try {
      const dataUrl = await resizeImage(file);
      if (isLatest()) set('imageUrl', dataUrl);
    } catch {
      if (isLatest()) setErrors((er) => ({ ...er, imageUrl: 'That image couldn’t be read.' }));
    } finally {
      if (isLatest()) setPhotoBusy(false);
    }
  };

  /** Typing a path or removing the photo replaces any upload still being processed. */
  const setImageUrl = (v) => {
    photoRequest.current++;
    setPhotoBusy(false);
    set('imageUrl', v);
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (photoBusy) return;
    setSubmitted(true);
    const errs = validate(form);
    setErrors(errs);
    if (Object.keys(errs).length) {
      setSaveError(null);
      const first = document.getElementById(`f-${Object.keys(errs)[0]}`);
      first?.focus();
      first?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }
    const result = onSubmit({
      ...form,
      name: form.name.trim(),
      distillery: form.distillery.trim(),
      brand: form.brand.trim(),
      mashBill: form.type === 'Bourbon' ? form.mashBill || 'Unknown' : '',
      proof: num(form.proof),
      age: num(form.age) || null,
      sizeMl: num(form.sizeMl) ?? 750,
      price: num(form.price),
      score: isBlank(form.score) ? null : Math.round(Number(form.score)),
      fillLevel: form.status === 'Open' ? num(form.fillLevel) : form.status === 'Sealed' ? 100 : 0,
      dateOpened: form.status === 'Sealed' ? '' : form.dateOpened,
    });
    if (result?.ok === false) {
      // A new attempt number re-mounts the alert, so a repeated failure is announced again.
      setSaveError((prev) => ({ message: result.error || 'Could not save this bottle.', attempt: (prev?.attempt ?? 0) + 1 }));
    } else {
      setSaveError(null);
    }
  };

  const err = (k) => errors[k];
  const aria = (k) => (errors[k] ? { 'aria-invalid': true, 'aria-describedby': `f-${k}-error` } : {});
  const band = getScoreBand(rated ? Number(form.score) : null);

  return (
    <form className="bottle-form" onSubmit={handleSubmit} noValidate>
      {/* ───────── Basics ───────── */}
      <section className="form-section" style={{ '--i': 0 }}>
        <h2 className="form-section__title">
          <span className="form-section__num">01</span> Basics
        </h2>
        <div className="form-grid">
          <Field label="Name" htmlFor="f-name" error={err('name')} required className="span-2">
            <input id="f-name" value={form.name} onChange={(e) => set('name', e.target.value)} placeholder="e.g. Eagle Rare 10 Year" {...aria('name')} />
          </Field>
          <Field label="Distillery" htmlFor="f-distillery" error={err('distillery')} required>
            <input id="f-distillery" list="distillery-list" value={form.distillery} onChange={(e) => set('distillery', e.target.value)} autoComplete="off" {...aria('distillery')} />
            <datalist id="distillery-list">
              {distilleries.map((d) => (
                <option key={d} value={d} />
              ))}
            </datalist>
          </Field>
          <Field label="Brand" htmlFor="f-brand" hint="If different from the distillery">
            <input id="f-brand" value={form.brand} onChange={(e) => set('brand', e.target.value)} />
          </Field>
          <Field label="Type" htmlFor="f-type" error={err('type')} required>
            <div className="select-wrap">
              <select id="f-type" value={form.type} onChange={(e) => set('type', e.target.value)}>
                {WHISKEY_TYPES.map((t) => (
                  <option key={t}>{t}</option>
                ))}
              </select>
            </div>
          </Field>
          <Field label="Subtype" htmlFor="f-subtype" hint="Single Barrel, Bottled-in-Bond, Store Pick…">
            <input id="f-subtype" list="subtype-list" value={form.subtype} onChange={(e) => set('subtype', e.target.value)} autoComplete="off" />
            <datalist id="subtype-list">
              {subtypes.map((s) => (
                <option key={s} value={s} />
              ))}
            </datalist>
          </Field>
          {form.type === 'Bourbon' && (
            <Field label="Mash bill" htmlFor="f-mashBill" className="reveal">
              <div className="select-wrap">
                <select id="f-mashBill" value={form.mashBill || 'Unknown'} onChange={(e) => set('mashBill', e.target.value)}>
                  {MASH_BILLS.map((m) => (
                    <option key={m}>{m}</option>
                  ))}
                </select>
              </div>
            </Field>
          )}
          <Field label="Origin" htmlFor="f-origin" hint="State or country">
            <input id="f-origin" value={form.origin} onChange={(e) => set('origin', e.target.value)} placeholder="Kentucky, USA" />
          </Field>
        </div>
      </section>

      {/* ───────── Specs ───────── */}
      <section className="form-section" style={{ '--i': 1 }}>
        <h2 className="form-section__title">
          <span className="form-section__num">02</span> Specs
        </h2>
        <div className="form-grid form-grid--3">
          <Field label="Proof" htmlFor="f-proof" error={err('proof')} required hint={form.proof ? `${formatAbv(form.proof)} ABV` : 'ABV is proof ÷ 2'}>
            <input id="f-proof" type="number" inputMode="decimal" step="0.1" min="0" max="200" value={form.proof} onChange={(e) => set('proof', e.target.value)} {...aria('proof')} />
          </Field>
          <Field label="Age (years)" htmlFor="f-age" error={err('age')} hint="Leave blank for NAS">
            <input id="f-age" type="number" inputMode="numeric" min="0" value={form.age} onChange={(e) => set('age', e.target.value)} placeholder="NAS" {...aria('age')} />
          </Field>
          <Field label="Size (ml)" htmlFor="f-sizeMl">
            <div className="select-wrap">
              <select id="f-sizeMl" value={form.sizeMl} onChange={(e) => set('sizeMl', Number(e.target.value))}>
                {[50, 200, 375, 700, 750, 1000, 1750].map((s) => (
                  <option key={s} value={s}>
                    {s >= 1000 ? `${s / 1000} L` : `${s} ml`}
                  </option>
                ))}
              </select>
            </div>
          </Field>
        </div>
      </section>

      {/* ───────── Purchase ───────── */}
      <section className="form-section" style={{ '--i': 2 }}>
        <h2 className="form-section__title">
          <span className="form-section__num">03</span> Purchase
        </h2>
        <div className="form-grid form-grid--3">
          <Field label="Price paid ($)" htmlFor="f-price" error={err('price')}>
            <input id="f-price" type="number" inputMode="decimal" min="0" step="1" value={form.price} onChange={(e) => set('price', e.target.value)} {...aria('price')} />
          </Field>
          <Field label="Purchase date" htmlFor="f-purchaseDate">
            <input id="f-purchaseDate" type="date" value={form.purchaseDate} onChange={(e) => set('purchaseDate', e.target.value)} />
          </Field>
          <Field label="Purchased from" htmlFor="f-purchasedFrom">
            <input id="f-purchasedFrom" value={form.purchasedFrom} onChange={(e) => set('purchasedFrom', e.target.value)} placeholder="Store, gift, lottery…" />
          </Field>
        </div>
      </section>

      {/* ───────── Status ───────── */}
      <section className="form-section" style={{ '--i': 3 }}>
        <h2 className="form-section__title">
          <span className="form-section__num">04</span> Status
        </h2>
        <div className="status-editor">
          <div className="status-editor__preview" aria-hidden="true">
            <BottleImage bottle={{ ...form, id: form.name || 'new', imageUrl: '' }} />
          </div>
          <div className="status-editor__controls">
            <fieldset className="segmented" id="f-status">
              <legend className="sr-only">Status</legend>
              {STATUSES.map((s) => (
                <label key={s} className={`segmented__opt ${form.status === s ? 'is-on' : ''}`}>
                  <input type="radio" name="status" value={s} checked={form.status === s} onChange={() => set('status', s)} />
                  {s}
                </label>
              ))}
            </fieldset>
            {form.status === 'Open' && (
              <Field
                label={form.fillLevel === '' ? 'Fill level — Not set (drag to set)' : `Fill level — ${form.fillLevel}% left`}
                htmlFor="f-fillLevel"
                className="reveal"
              >
                <input
                  id="f-fillLevel"
                  type="range"
                  className={`slider ${form.fillLevel === '' ? 'slider--unset' : ''}`}
                  min="1"
                  max="100"
                  value={form.fillLevel === '' ? 50 : form.fillLevel}
                  onChange={(e) => set('fillLevel', Number(e.target.value))}
                  style={{ '--pct': `${form.fillLevel === '' ? 0 : form.fillLevel}%` }}
                />
                {form.fillLevel !== '' && (
                  <button type="button" className="link-btn" onClick={() => set('fillLevel', '')}>
                    Not sure — leave it unset
                  </button>
                )}
              </Field>
            )}
            {form.status !== 'Sealed' && (
              <Field label="Date opened" htmlFor="f-dateOpened" className="reveal">
                <input id="f-dateOpened" type="date" value={form.dateOpened} onChange={(e) => set('dateOpened', e.target.value)} />
              </Field>
            )}
            <div className="form-switches">
              <label className="switch">
                <input type="checkbox" role="switch" checked={form.favorite} onChange={(e) => set('favorite', e.target.checked)} />
                <span className="switch__track" aria-hidden="true">
                  <span className="switch__thumb" />
                </span>
                ★ Favorite
              </label>
              <label className="switch">
                <input type="checkbox" role="switch" checked={form.wouldRebuy} onChange={(e) => set('wouldRebuy', e.target.checked)} />
                <span className="switch__track" aria-hidden="true">
                  <span className="switch__thumb" />
                </span>
                Would rebuy
              </label>
            </div>
          </div>
        </div>
      </section>

      {/* ───────── Rating & Notes ───────── */}
      <section className="form-section" style={{ '--i': 4 }}>
        <h2 className="form-section__title">
          <span className="form-section__num">05</span> Rating &amp; Notes
        </h2>
        <div className="score-editor">
          <ScoreBadge score={rated ? Number(form.score) : null} size="lg" />
          <div className="score-editor__controls">
            <div className="score-editor__row">
              <label htmlFor="f-score-range" className="sr-only">
                Score slider
              </label>
              <input
                id="f-score-range"
                type="range"
                className="slider"
                min="0"
                max="100"
                value={rated ? form.score : 85}
                disabled={!rated}
                onChange={(e) => set('score', e.target.value)}
                style={{ '--pct': `${rated ? form.score : 85}%`, '--band': band.color }}
              />
              <label htmlFor="f-score" className="sr-only">
                Score (0–100)
              </label>
              <input
                id="f-score"
                type="number"
                className="score-num num"
                min="0"
                max="100"
                value={form.score}
                placeholder="—"
                onChange={(e) => set('score', e.target.value)}
                {...aria('score')}
              />
            </div>
            <p className="score-editor__band" style={{ color: rated ? band.color : undefined }}>
              {rated ? band.label : 'Not rated yet'}
            </p>
            <label className="check check--inline">
              <input type="checkbox" checked={!rated} onChange={(e) => set('score', e.target.checked ? '' : '85')} />
              <span className="check__box" aria-hidden="true" />
              <span className="check__text">Not rated yet</span>
            </label>
            {err('score') && (
              <p className="field__error" id="f-score-error" role="alert">
                {err('score')}
              </p>
            )}
          </div>
        </div>
        <div className="form-grid form-grid--3 tasting-grid">
          <Field label="Nose" htmlFor="f-nose">
            <textarea id="f-nose" rows="3" value={form.nose} onChange={(e) => set('nose', e.target.value)} placeholder="Caramel, orange peel…" />
          </Field>
          <Field label="Palate" htmlFor="f-palate">
            <textarea id="f-palate" rows="3" value={form.palate} onChange={(e) => set('palate', e.target.value)} placeholder="Honey, baking spice…" />
          </Field>
          <Field label="Finish" htmlFor="f-finish">
            <textarea id="f-finish" rows="3" value={form.finish} onChange={(e) => set('finish', e.target.value)} placeholder="Long, warm…" />
          </Field>
        </div>
        <div className="form-grid">
          <Field label="General notes" htmlFor="f-notes" className="span-2">
            <textarea id="f-notes" rows="3" value={form.notes} onChange={(e) => set('notes', e.target.value)} />
          </Field>
          <Field label="Tags" htmlFor="f-tags" className="span-2">
            <TagInput id="f-tags" value={form.tags} onChange={(v) => set('tags', v)} suggestions={allTags} />
          </Field>
        </div>
      </section>

      {/* ───────── Photo ───────── */}
      <section className="form-section" style={{ '--i': 5 }}>
        <h2 className="form-section__title">
          <span className="form-section__num">06</span> Photo
        </h2>
        <div className="photo-editor">
          <div className="photo-editor__preview">
            <BottleImage bottle={{ ...form, id: form.name || 'new' }} />
          </div>
          <div className="photo-editor__controls">
            <label className="btn btn-secondary file-btn">
              {photoBusy ? 'Processing…' : '📷 Upload photo'}
              <input type="file" accept="image/*" onChange={onPhoto} className="sr-only" />
            </label>
            <Field label="…or image URL / path" htmlFor="f-imageUrl" error={err('imageUrl')} hint="e.g. bottles/eagle-rare.jpg (from public/bottles) or https://…">
              <input
                id="f-imageUrl"
                value={form.imageUrl.startsWith('data:') ? '(uploaded photo)' : form.imageUrl}
                onChange={(e) => setImageUrl(e.target.value)}
                readOnly={form.imageUrl.startsWith('data:')}
              />
            </Field>
            {form.imageUrl && (
              <button type="button" className="link-btn" onClick={() => setImageUrl('')}>
                Remove photo
              </button>
            )}
          </div>
        </div>
      </section>

      <div className="form-actions">
        {submitted && Object.keys(errors).length > 0 && (
          <p className="form-error" role="alert">
            Please fix the {Object.keys(errors).length === 1 ? 'field' : `${Object.keys(errors).length} fields`} marked above.
          </p>
        )}
        {saveError && (
          <p className="form-error form-error--save" role="alert" key={saveError.attempt}>
            {saveError.message}
          </p>
        )}
        <button type="button" className="btn btn-secondary" onClick={onCancel}>
          Cancel
        </button>
        <button type="submit" className="btn btn-primary btn-lg" disabled={photoBusy}>
          {photoBusy ? 'Processing photo…' : submitLabel}
        </button>
      </div>
    </form>
  );
}
