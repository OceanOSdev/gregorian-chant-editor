import { LyricAlignmentControls } from './LyricAlignmentControls';
import type { LyricAlignmentSegment } from '../domain/chant-document';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { ChantDocument } from '../domain/chant-document';
import { isValidLyricText } from '../domain/lyrics';
import {
  isPressGivenFocus,
  type PointerActivationHold,
} from '../interaction/pointer-activation-hold';
import { nextSyllableId } from '../interaction/syllable-navigation';
import type { ChantLayout, ChantSystemLayout } from '../layout/layout-chant';
import { lyricFontSize } from '../layout/lyric-text-metrics';
import {
  focusAndReveal,
  getVisibilityAdjustment,
} from '../rendering/focus-visibility';
import type {
  EditorFocusRequest,
  EditorSession,
  LyricMoveAction,
} from '../state/editor-session';
import {
  isDirtyLyricEntry,
  lyricTargetId,
  type LyricAction,
  type LyricEntry,
} from '../state/lyric-entry';

interface SyllableControlsProps {
  onAlignment: (
    syllableId: string,
    range: LyricAlignmentSegment | undefined,
  ) => void;
  document: ChantDocument;
  lyricMove: EditorSession['lyricMove'];
  onMove: (action: LyricMoveAction) => void;
  layout: ChantLayout;
  entry: LyricEntry | null;
  noteEntryReturn?: { lost: boolean; onSave: () => void };
  selectedSyllableId: string | null;
  focusedSyllableId: string | null;
  /** Press-given focus is not revealed while its click is pending (#121). */
  pointerHold: PointerActivationHold;
  selectedNeumeId: string | null;
  focusRequest: EditorFocusRequest | null;
  pendingHistory: boolean;
  /** Block unrelated interactions without showing a history-resolution dialog. */
  interactionBlocked: boolean;
  onAction: (action: LyricAction) => void;
  onHistoryChoice: (choice: 'save' | 'discard' | 'cancel') => void;
  onFocusHandled: (request: EditorFocusRequest) => void;
}

/** Score units from the canvas top to the floating lyric entry. */
function lyricEntryTop(system: ChantSystemLayout, canvasTop: number) {
  return system.lyricBaselineY - lyricFontSize - 4 - canvasTop;
}

export function SyllableControls({
  onAlignment,
  document,
  lyricMove,
  onMove,
  layout,
  entry,
  noteEntryReturn,
  selectedSyllableId,
  focusedSyllableId,
  pointerHold,
  selectedNeumeId,
  focusRequest,
  pendingHistory,
  interactionBlocked,
  onAction,
  onHistoryChoice,
  onFocusHandled,
}: SyllableControlsProps) {
  const input = useRef<HTMLInputElement>(null);
  const controls = useRef<HTMLElement>(null);
  const strip = useRef<HTMLDivElement>(null);
  const buttons = useRef(new Map<string, HTMLButtonElement>());
  const composing = useRef(false);
  const [rovingId, setRovingId] = useState<string | null>(null);
  const tabStop = document.syllables.some((s) => s.id === rovingId)
    ? rovingId
    : (selectedSyllableId ?? document.syllables[0]?.id);
  const focusedSyllable = document.syllables.find(
    (s) => s.id === focusedSyllableId,
  );
  // Keep the last focus caption's space when focus leaves engraved lyrics.
  // Removing it on pointer-down would move the button before pointer-up/click.
  const [lastFocusedId, setLastFocusedId] = useState<string | null>(null);
  useEffect(() => {
    if (focusedSyllable) setLastFocusedId(focusedSyllable.id);
  }, [focusedSyllable]);
  const focusCaptionSyllable =
    focusedSyllable ?? document.syllables.find((s) => s.id === lastFocusedId);
  const selectedSyllable = document.syllables.find(
    (s) => s.id === selectedSyllableId,
  );
  const draft = entry?.kind === 'draft' ? entry : null;
  const neumeId = lyricTargetId(document, entry);
  const system = layout.systems.find((s) =>
    s.neumes.some((n) => n.neumeId === neumeId),
  );
  const neume = system?.neumes.find((n) => n.neumeId === neumeId);
  const syllable =
    entry?.kind === 'occupied' || entry?.kind === 'selected'
      ? document.syllables.find((s) => s.id === entry.syllableId)
      : draft?.original;
  const movableSyllableId =
    selectedSyllableId ?? draft?.original?.id ?? syllable?.id;
  const first = draft
    ? !document.syllables.some(
        (s) =>
          s.id !== draft.original?.id &&
          document.neumes.findIndex((n) => n.id === s.startsAtNeumeId) <
            document.neumes.findIndex((n) => n.id === draft.neumeId),
      )
    : syllable?.id === document.syllables[0]?.id;
  const boundary =
    draft?.boundaryBefore ??
    (entry?.kind === 'end'
      ? entry.boundaryBefore
      : (syllable?.boundaryBefore ?? 'word'));

  function reveal(id: string) {
    const container = strip.current,
      button = buttons.current.get(id);
    if (!container || !button) return;
    const viewport = container.getBoundingClientRect(),
      bounds = button.getBoundingClientRect();
    const { x } = getVisibilityAdjustment(
      bounds,
      {
        left: viewport.left + 4,
        right: viewport.right - 4,
        top: bounds.top,
        bottom: bounds.bottom,
      },
      {
        left: bounds.left,
        right: bounds.left,
        top: bounds.top,
        bottom: bounds.bottom,
      },
    );
    if (x) container.scrollBy({ left: x, behavior: 'instant' });
  }
  useLayoutEffect(() => {
    if (selectedSyllableId) reveal(selectedSyllableId);
  }, [selectedSyllableId, document.syllables]);
  useLayoutEffect(() => {
    if (focusRequest?.kind !== 'lyrics' || pendingHistory) return;
    if (input.current) {
      const alreadyFocused =
        globalThis.document.activeElement === input.current;
      focusAndReveal(input.current);
      if (!alreadyFocused)
        input.current.setSelectionRange(
          input.current.value.length,
          input.current.value.length,
        );
    } else {
      const control =
        controls.current?.querySelector<HTMLButtonElement>(
          '[data-lyric-primary]:not(:disabled)',
        ) ??
        controls.current?.querySelector<HTMLButtonElement>(
          'button:not(:disabled)',
        );
      if (control) focusAndReveal(control);
    }
    onFocusHandled(focusRequest);
  }, [focusRequest, pendingHistory, draft, onFocusHandled]);
  const historySave = useRef<HTMLButtonElement>(null);
  useLayoutEffect(() => {
    if (pendingHistory) historySave.current?.focus({ preventScroll: true });
  }, [pendingHistory]);

  if (lyricMove) {
    const moving = document.syllables.find(
      (s) => s.id === lyricMove.syllableId,
    );
    const ordinal = (id: string) =>
      document.neumes.findIndex((n) => n.id === id) + 1;
    return (
      <section
        className="syllable-controls"
        aria-label="Move syllable"
        inert={interactionBlocked}
      >
        <p id="lyric-move-help">
          Moving <strong>{moving?.text}</strong> from neume{' '}
          {ordinal(moving?.startsAtNeumeId ?? '')}. Highlighted neumes are legal
          destinations. Click one to move immediately. Previous/Next or
          Left/Right previews; Enter on the score confirms. Escape cancels. Tab
          visits controls without changing selection.
        </p>
        <p>
          Preview: neume {ordinal(lyricMove.candidateId)}
          {lyricMove.candidateId === moving?.startsAtNeumeId
            ? ' (current anchor)'
            : ' (legal destination)'}
        </p>
        <button
          type="button"
          onClick={() => onMove({ type: 'browse', direction: -1 })}
        >
          Previous destination
        </button>
        <button
          type="button"
          onClick={() => onMove({ type: 'browse', direction: 1 })}
        >
          Next destination
        </button>
        <button type="button" onClick={() => onMove({ type: 'commit' })}>
          Move here
        </button>
        <button type="button" onClick={() => onMove({ type: 'cancel' })}>
          Cancel move
        </button>
      </section>
    );
  }

  return (
    <section
      className="syllable-controls"
      aria-label="Lyric syllables"
      inert={interactionBlocked}
      ref={controls}
      onKeyDown={(event) => {
        if (pendingHistory && event.key === 'Escape') {
          event.preventDefault();
          event.stopPropagation();
          onHistoryChoice('cancel');
          return;
        }
        if (
          !entry ||
          event.nativeEvent.isComposing ||
          event.ctrlKey ||
          event.metaKey ||
          event.altKey ||
          event.target instanceof HTMLInputElement ||
          event.target instanceof HTMLSelectElement
        )
          return;
        if (event.key === '_') {
          event.preventDefault();
          event.stopPropagation();
          if (!event.repeat) onAction({ type: 'advance', key: '_' });
        } else if (
          entry.kind === 'occupied' &&
          event.key.length === 1 &&
          event.key !== ' '
        )
          onAction({
            type: 'error',
            message:
              'Choose Edit syllable or Skip neume. Existing lyrics were preserved.',
          });
      }}
    >
      {movableSyllableId ? (
        <button
          type="button"
          disabled={pendingHistory}
          onClick={() =>
            onMove({
              type: 'start',
              syllableId: movableSyllableId,
              newId: crypto.randomUUID(),
            })
          }
        >
          Move syllable:{' '}
          {document.syllables.find((s) => s.id === movableSyllableId)?.text}
        </button>
      ) : null}
      <p id="lyric-focus-help">
        Tab moves keyboard focus without changing selection. The blue marker
        shows where engraved-lyric keys act; the purple cue marks selection.
        Delete/Backspace deletes the focused engraved syllable. Selection
        buttons act on the selected syllable.
      </p>
      {focusCaptionSyllable ? (
        <p
          className="lyric-keyboard-target"
          data-lyric-keyboard-target={focusedSyllable ? true : undefined}
          aria-hidden={!focusedSyllable}
          style={{ visibility: focusedSyllable ? undefined : 'hidden' }}
        >
          <strong>Keyboard focus: {focusCaptionSyllable.text}.</strong>{' '}
          Delete/Backspace deletes {focusCaptionSyllable.text}; Enter edits it.{' '}
          {focusCaptionSyllable.id === selectedSyllableId
            ? 'Typing replaces it; minus continues its word; Space starts a word.'
            : 'Space selects it.'}
        </p>
      ) : null}
      <p id="lyric-entry-help">
        Lyrics: - continues a word · Space starts a word · _ skips a neume.
        Enter saves; Escape cancels and exits. Tab moves focus. Changing text
        resets manual alignment to automatic; undo restores it.
      </p>
      {noteEntryReturn ? (
        <p id="note-entry-return-help">
          Ctrl/Cmd+Enter in the lyric input saves and returns to Note entry.
          {noteEntryReturn.lost
            ? ' The music return group is gone. Note entry will use the current selection.'
            : ''}
        </p>
      ) : null}
      {pendingHistory ? (
        <div
          role="dialog"
          aria-modal="false"
          aria-label="Resolve lyric draft before history"
          className="lyric-history-choice"
        >
          <p>
            Save or discard the current draft before navigating score history?
          </p>
          <button
            ref={historySave}
            type="button"
            onClick={() => onHistoryChoice('save')}
          >
            Save draft
          </button>
          <button type="button" onClick={() => onHistoryChoice('discard')}>
            Discard draft
          </button>
          <button type="button" onClick={() => onHistoryChoice('cancel')}>
            Cancel history
          </button>
        </div>
      ) : null}
      {draft && neume && system ? (
        <form
          className="syllable-form lyric-floating-entry"
          aria-label={draft.original ? 'Edit syllable' : 'Insert syllable'}
          style={{
            left:
              layout.width > 720
                ? '0.5rem'
                : `clamp(0.5rem, ${((neume.lyricAnchorX - 80) / layout.width) * 100}%, calc(100% - min(13rem, 65%) - 0.5rem))`,
            // Just above this system's shared lyric baseline (Stage 11B).
            top:
              layout.width > 720
                ? `${lyricEntryTop(system, layout.y)}px`
                : `${(lyricEntryTop(system, layout.y) / layout.width) * 100}cqw`,
          }}
          onSubmit={(event) => {
            event.preventDefault();
            if (!composing.current) onAction({ type: 'save' });
          }}
        >
          <label className="editor-sr-only" htmlFor="lyric-input">
            {draft.original ? 'Edit syllable' : 'New syllable'}
          </label>
          <input
            id="lyric-input"
            data-target-neume-id={draft.neumeId}
            data-entry-intent={draft.original ? 'edit' : 'insert'}
            ref={input}
            value={draft.text}
            aria-describedby={
              noteEntryReturn
                ? 'lyric-entry-help note-entry-return-help'
                : 'lyric-entry-help'
            }
            disabled={pendingHistory}
            onChange={(event) =>
              onAction({ type: 'text', text: event.currentTarget.value })
            }
            onCompositionStart={() => {
              composing.current = true;
            }}
            onCompositionEnd={() => {
              composing.current = false;
            }}
            onPaste={(event) => {
              const text = event.clipboardData.getData('text');
              if (text && !isValidLyricText(text)) {
                event.preventDefault();
                onAction({
                  type: 'error',
                  message:
                    'Paste one syllable without whitespace, hyphens, or underscores.',
                });
              }
            }}
            onKeyDown={(event) => {
              if (event.defaultPrevented) return;
              if (event.nativeEvent.isComposing || composing.current) {
                if (event.key === 'Enter') event.preventDefault();
                return;
              }
              if (event.key === 'Enter') {
                event.preventDefault();
                event.stopPropagation();
                if (event.repeat) return;
                if (
                  noteEntryReturn &&
                  (event.ctrlKey || event.metaKey) &&
                  !(event.ctrlKey && event.metaKey) &&
                  !event.altKey &&
                  !event.shiftKey
                )
                  noteEntryReturn.onSave();
                else if (
                  !noteEntryReturn ||
                  (!event.ctrlKey && !event.metaKey && !event.altKey)
                )
                  onAction({ type: 'save' });
                return;
              }
              if (event.key === 'Escape') {
                event.preventDefault();
                event.stopPropagation();
                onAction({ type: 'cancel' });
                return;
              }
              if (
                !event.ctrlKey &&
                !event.metaKey &&
                !event.altKey &&
                ['-', ' ', '_'].includes(event.key)
              ) {
                event.preventDefault();
                event.stopPropagation();
                if (!event.repeat)
                  onAction({
                    type: 'advance',
                    key: event.key as '-' | ' ' | '_',
                  });
              }
            }}
          />
        </form>
      ) : null}
      {entry ? (
        <div className="lyric-actions">
          {noteEntryReturn ? (
            <button
              type="button"
              aria-describedby="note-entry-return-help"
              disabled={pendingHistory}
              onClick={() => {
                if (!composing.current) noteEntryReturn.onSave();
              }}
            >
              Save and return to Note entry
            </button>
          ) : null}
          {entry.kind === 'occupied' ? (
            <>
              <p>
                Already anchored: <strong>{syllable?.text}</strong>. Choose Edit
                or Skip; typing will not replace it.
              </p>
              <button
                data-lyric-primary
                type="button"
                onClick={() =>
                  onAction({ type: 'edit', syllableId: entry.syllableId })
                }
              >
                Edit syllable
              </button>
            </>
          ) : null}
          {entry.kind === 'selected' ? (
            <>
              <p>
                Lyrics target: <strong>{syllable?.text}</strong>
              </p>
              {selectedSyllable ? (
                <>
                  <p>
                    Selection (purple cue):{' '}
                    <strong>{selectedSyllable.text}</strong>
                  </p>
                  <button
                    data-lyric-primary
                    type="button"
                    onClick={() =>
                      onAction({
                        type: 'edit',
                        syllableId: selectedSyllable.id,
                      })
                    }
                  >
                    Edit selected syllable
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onAction({
                        type: 'delete',
                        syllableId: selectedSyllable.id,
                      })
                    }
                  >
                    Delete selected syllable
                  </button>
                </>
              ) : (
                <button
                  data-lyric-primary
                  type="button"
                  onClick={() =>
                    onAction({ type: 'edit', syllableId: entry.syllableId })
                  }
                >
                  Edit syllable
                </button>
              )}
            </>
          ) : null}
          {entry.kind === 'ready' ? (
            <>
              <p>Neume selected. Lyrics mode remains active.</p>
              <button
                data-lyric-primary
                type="button"
                onClick={() =>
                  onAction({ type: 'start', neumeId: entry.neumeId })
                }
              >
                Enter syllable
              </button>
            </>
          ) : null}
          {entry.kind === 'end' ? (
            <p>End of music. Add a neume or select music to continue.</p>
          ) : null}
          {entry.kind === 'recovery' ? (
            <>
              <p>
                Draft target changed. Your text is preserved:{' '}
                <strong>{entry.draft.text || '(empty)'}</strong>
              </p>
              <button
                data-lyric-primary
                type="button"
                disabled={!selectedNeumeId}
                onClick={() => {
                  if (selectedNeumeId)
                    onAction({ type: 'retry', neumeId: selectedNeumeId });
                }}
              >
                Retry at selected neume
              </button>
              <button
                type="button"
                onClick={() => onAction({ type: 'discard' })}
              >
                Discard draft
              </button>
            </>
          ) : (
            <>
              <label>
                Word boundary{' '}
                <select
                  aria-label="Word boundary"
                  value={first ? 'word' : boundary}
                  disabled={
                    Boolean(first) ||
                    entry.kind === 'occupied' ||
                    entry.kind === 'ready' ||
                    pendingHistory
                  }
                  onChange={(event) =>
                    onAction({
                      type: 'boundary',
                      boundaryBefore:
                        event.currentTarget.value === 'word'
                          ? 'word'
                          : 'continuation',
                    })
                  }
                >
                  <option value="word">Starts word</option>
                  <option value="continuation">Continues word</option>
                </select>
              </label>
              {draft ? (
                <button
                  type="button"
                  onClick={() => onAction({ type: 'save' })}
                >
                  Save syllable
                </button>
              ) : null}
              <button
                data-lyric-primary={entry.kind === 'end' ? true : undefined}
                type="button"
                disabled={pendingHistory}
                onClick={() => onAction({ type: 'advance', key: '_' })}
              >
                Skip neume
              </button>
              <button
                type="button"
                disabled={pendingHistory}
                onClick={() => onAction({ type: 'done' })}
              >
                Done
              </button>
            </>
          )}
          <button type="button" onClick={() => onAction({ type: 'cancel' })}>
            {isDirtyLyricEntry(entry) ? 'Cancel draft and exit' : 'Exit Lyrics'}
          </button>
        </div>
      ) : selectedSyllableId ? (
        <div className="lyric-actions">
          <p>
            Selection (purple cue): <strong>{selectedSyllable?.text}</strong>
          </p>
          <button
            type="button"
            onClick={() =>
              onAction({ type: 'edit', syllableId: selectedSyllableId })
            }
          >
            Edit selected syllable
          </button>
          <button
            type="button"
            onClick={() =>
              onAction({ type: 'delete', syllableId: selectedSyllableId })
            }
          >
            Delete selected syllable
          </button>
        </div>
      ) : (
        <p>
          Select music and activate Lyrics, or select an existing syllable to
          edit.
        </p>
      )}
      {selectedSyllable ? (
        <LyricAlignmentControls
          syllable={selectedSyllable}
          disabled={
            Boolean(draft) || entry?.kind === 'recovery' || pendingHistory
          }
          onChange={(range) => onAlignment(selectedSyllable.id, range)}
        />
      ) : null}
      <div
        className="syllable-strip"
        ref={strip}
        role="group"
        aria-label="Existing syllables"
        onKeyDown={(event) => {
          if (
            event.nativeEvent.isComposing ||
            event.altKey ||
            event.ctrlKey ||
            event.metaKey ||
            event.shiftKey
          )
            return;
          const id =
            event.target instanceof HTMLElement
              ? event.target.dataset.syllableId
              : undefined;
          const next =
            id &&
            nextSyllableId(
              document.syllables.map((s) => s.id),
              id,
              event.key,
            );
          if (next) {
            event.preventDefault();
            buttons.current.get(next)?.focus({ preventScroll: true });
          }
        }}
      >
        {document.syllables.length ? (
          document.syllables.map((s, index) => (
            <button
              type="button"
              key={s.id}
              data-syllable-id={s.id}
              ref={(button) => {
                if (button) buttons.current.set(s.id, button);
                else buttons.current.delete(s.id);
              }}
              tabIndex={s.id === tabStop ? 0 : -1}
              aria-pressed={s.id === selectedSyllableId}
              aria-label={`Syllable ${index + 1}: ${s.text}`}
              onFocus={(event) => {
                setRovingId(s.id);
                // Scrolling the strip under a held press would move the
                // button before release, and the click would miss it.
                if (!isPressGivenFocus(pointerHold, event.currentTarget))
                  reveal(s.id);
              }}
              onClick={() => onAction({ type: 'edit', syllableId: s.id })}
            >
              <span className="syllable-number">{index + 1}.</span> {s.text}
            </button>
          ))
        ) : (
          <span>No syllables yet</span>
        )}
      </div>
    </section>
  );
}
