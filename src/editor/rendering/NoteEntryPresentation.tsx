import { useEffect, useImperativeHandle, useState, type Ref } from 'react';
import { createPortal } from 'react-dom';
import type { ChantDocument } from '../domain/chant-document';
import {
  entryLocation,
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
}: Props) {
  const [shift, setShift] = useState(false);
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

  const placement =
    pointer && pointer.shift === shift
      ? pointer.placement
      : resolveEntryPlacement(document, layout, entry, shift, pointer?.point);
  const preview =
    placement && renderNoteEntryPreview(document, entry, placement);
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
        <div>
          Click or press Enter to place. Up/Down changes pitch. Shift+click or
          Shift+Enter starts the next group. Left/Right chooses a slot. Escape
          returns to Select.
        </div>
        <button
          type="button"
          aria-pressed={entry.nextGroup}
          disabled={!entry.groupId}
          onClick={onNextGroup}
        >
          New group
        </button>
        <div className="note-entry-feedback">{feedback}</div>
      </div>,
      controlsHost,
    );

  if (!preview || !placement) return controls;
  const { system, existing } = placement;
  const { geometry, caret, pitchY } = preview;
  const x = caret ?? existing?.bounds.x ?? system.x;
  return (
    <>
      {controls}
      <g
        ref={cursorRef}
        className="score__placement-preview score__entry-preview"
        data-append-ghost={geometry && caret === undefined ? true : undefined}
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
        <path className="score__entry-pitch" d={`M ${x - 9} ${pitchY} h 6`} />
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
