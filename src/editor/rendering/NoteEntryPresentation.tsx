import {
  useEffect,
  useId,
  useImperativeHandle,
  useState,
  type Ref,
} from 'react';
import { createPortal } from 'react-dom';
import type { ChantDocument } from '../domain/chant-document';
import {
  entryLocation,
  boundaryAfter,
  insertionNewGroupMessage,
  renderNoteEntryPreview,
  resolveEntryPlacement,
  sameEntryPlacement,
  type EntryPoint,
  type NoteEntry,
} from '../interaction/incremental-note-entry';
import type { ChantLayout } from '../layout/layout-chant';
import { NeumeInk } from './NeumeInk';
import { renderBandFor } from './render-band';

export interface NoteEntryPresentationHandle {
  point: (point: EntryPoint | null, shift: boolean) => void;
  keyboard: () => void;
}

interface Props {
  ref: Ref<NoteEntryPresentationHandle>;
  cursorRef: Ref<SVGGElement>;
  controlsHost: HTMLDivElement | null;
  document: ChantDocument;
  layout: ChantLayout;
  entry: NoteEntry;
  onNextGroup: () => void;
  onLyrics: (choose: boolean) => void;
  lyricChoice?: { label: string; onCancel: () => void };
}

/** Pointer and modifier changes update the overlay and its controls, not the score. */
export function NoteEntryPresentation({
  ref,
  cursorRef,
  controlsHost,
  document,
  layout,
  entry,
  onNextGroup,
  onLyrics,
  lyricChoice,
}: Props) {
  const [shift, setShift] = useState(false);
  const newGroupHelpId = useId();
  const inserting = !!entry.insertion;
  const [hover, setHover] = useState<{
    authority: object;
    layout: ChantLayout;
    point: EntryPoint;
    shift: boolean;
    placement: ReturnType<typeof resolveEntryPlacement>;
  } | null>(null);
  const pointer =
    hover?.authority === entry.authority && hover.layout === layout
      ? hover
      : null;

  useImperativeHandle(
    ref,
    () => ({
      point(point, next) {
        if (!point) {
          setHover(null);
          return;
        }
        setShift(next);
        const placement = resolveEntryPlacement(
          document,
          layout,
          entry,
          next,
          point,
        );
        setHover((previous) =>
          previous?.authority === entry.authority &&
          previous.layout === layout &&
          previous.shift === next &&
          sameEntryPlacement(previous.placement, placement)
            ? previous
            : {
                authority: entry.authority,
                layout,
                point,
                shift: next,
                placement,
              },
        );
      },
      keyboard() {
        setHover(null);
      },
    }),
    [document, layout, entry],
  );

  useEffect(() => {
    function updateShift(event: KeyboardEvent) {
      if (event.key === 'Shift') setShift(event.shiftKey);
    }
    function clearInput() {
      setShift(false);
      setHover(null);
    }
    window.addEventListener('keydown', updateShift);
    window.addEventListener('keyup', updateShift);
    window.addEventListener('blur', clearInput);
    return () => {
      window.removeEventListener('keydown', updateShift);
      window.removeEventListener('keyup', updateShift);
      window.removeEventListener('blur', clearInput);
    };
  }, []);

  const returnEntry = lyricChoice
    ? {
        ...entry,
        nextGroup: true,
        boundary: boundaryAfter(document, entry.groupId),
      }
    : null;
  const placement = returnEntry
    ? resolveEntryPlacement(document, layout, returnEntry, true)
    : pointer && pointer.shift === shift
      ? pointer.placement
      : resolveEntryPlacement(document, layout, entry, shift, pointer?.point);
  const preview =
    !lyricChoice && placement
      ? renderNoteEntryPreview(document, entry, placement)
      : null;
  const location =
    preview?.location ??
    (pointer
      ? 'Pointer outside the entry target'
      : entryLocation(document, entry));
  const feedback = entry.feedback ?? preview?.message;
  const controls =
    controlsHost &&
    createPortal(
      <div className="note-entry-controls">
        {lyricChoice && returnEntry ? (
          <>
            <div className="note-entry-location">
              <strong>Lyric anchor: {lyricChoice.label}</strong>
              {' · Music return: ' + entryLocation(document, returnEntry)}
            </div>
            <div>
              Click a group or use Left/Right and Enter. Escape cancels.
            </div>
            <button type="button" onClick={lyricChoice.onCancel}>
              Cancel
            </button>
          </>
        ) : (
          <>
            <div className="note-entry-location">
              <span>{pointer ? 'Pointer' : 'Keyboard'} preview</span>
              {' · '}
              <strong>{location}</strong>
              {preview
                ? ' · Staff position ' +
                  preview.pitch +
                  ' · Staff ' +
                  (preview.systemIndex + 1)
                : ''}
            </div>
            {inserting ? (
              <div>
                Click or press Enter to insert a note. Up/Down changes pitch.
                Left/Right moves the insertion point within the group. Escape
                ends insertion.
              </div>
            ) : (
              <div>
                Click or press Enter to place. Up/Down changes pitch.
                Shift+click or Shift+Enter starts the next group. Left/Right
                chooses a slot. Escape returns to Select. Use Select for
                contextual insertion with I.
              </div>
            )}
            <button
              type="button"
              aria-pressed={entry.nextGroup}
              disabled={!entry.groupId}
              aria-disabled={inserting ? true : undefined}
              aria-describedby={inserting ? newGroupHelpId : undefined}
              onClick={onNextGroup}
            >
              New group
            </button>
            {inserting ? (
              <p id={newGroupHelpId} className="note-entry-help">
                {insertionNewGroupMessage}
              </p>
            ) : null}
            <div className="note-entry-lyric-actions">
              <button
                type="button"
                disabled={!entry.groupId}
                onClick={() => onLyrics(false)}
              >
                Lyrics for active group
              </button>{' '}
              <kbd>L</kbd>{' '}
              <button
                type="button"
                disabled={!entry.groupId}
                onClick={() => onLyrics(true)}
              >
                Choose lyric anchor
              </button>{' '}
              <kbd>Shift+L</kbd>
            </div>
            <div className="note-entry-feedback">{feedback}</div>
          </>
        )}
      </div>,
      controlsHost,
    );

  if (!placement || (!preview && !lyricChoice)) return controls;
  const { system, existing } = placement;
  const caret = preview ? preview.caret : placement.caret;
  const geometry = preview && preview.geometry;
  const x = caret ?? existing?.bounds.x ?? system.x;
  return (
    <>
      {controls}
      <g
        ref={cursorRef}
        className={
          lyricChoice
            ? 'score__placement-preview score__lyric-return-caret'
            : 'score__placement-preview score__entry-preview'
        }
        data-append-ghost={geometry && caret === undefined ? true : undefined}
        data-insert-ghost={geometry && inserting ? true : undefined}
        aria-hidden="true"
        pointerEvents="none"
        data-system-index={system.index}
      >
        {caret !== undefined ? (
          <path
            className="score__placement-caret"
            d={`M ${caret} ${Math.min(...system.staffLines.map((line) => line.y)) - 8} V ${system.bottomStaffY + 8} m -4 0 h 8`}
            fill="none"
          />
        ) : null}
        {preview ? (
          <path
            className="score__entry-pitch"
            d={`M ${x - 9} ${preview.pitchY} h 6`}
          />
        ) : null}
        {geometry ? (
          <g className="score__placement-ghost">
            <NeumeInk
              ink={geometry.ink}
              ledgers={geometry.ledgers}
              band={renderBandFor(system.musicBand)}
            />
          </g>
        ) : null}
      </g>
    </>
  );
}
