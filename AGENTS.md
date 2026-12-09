# Repository Guidelines

## Project Goal

This repository contains a browser-based graphical editor for four-line Gregorian chant notation, built with React, TypeScript, Vite, and SVG.

The initial notation profile is modern square notation. Do not attempt to support every historical or regional notation tradition unless explicitly requested.

## Project Structure and Module Organization

This repository is a React 19 application built with TypeScript and Vite.

Application entry points and global files live directly under `src/`:

- `main.tsx` mounts the application.
- `App.tsx` contains the root application component.
- `App.css` and `index.css` contain application and global styles.

Imported images belong in `src/assets/`. Files that must retain stable public URLs belong in `public/`.

Build, lint, Vite, and TypeScript configuration files live at the repository root.

Organize chant-editor code by architectural responsibility:

```text
src/
├── app/
├── editor/
│   ├── components/
│   ├── domain/
│   ├── commands/
│   ├── interaction/
│   ├── layout/
│   ├── persistence/
│   ├── rendering/
│   └── state/
└── shared/
```

Do not create a general-purpose `src/components/` folder for editor-specific components. Place components under the feature or architectural area that owns them.

Co-locate component-specific styles and tests with the component when practical.

Not every directory above must exist immediately. Add directories only when the current milestone requires them.

## Documentation Map

Read the guide that owns a subsystem before changing its documented contract:

- [Architecture](docs/architecture.md)
- [Domain model](docs/domain-model.md)
- [Layout and rendering](docs/layout-and-rendering.md)
- [Editor interactions](docs/editor-interactions.md)
- [Commands and history](docs/commands-and-history.md)
- [Playback](docs/playback.md)
- [Testing](docs/testing.md)
- [Glossary](docs/glossary.md)
- [Roadmap and limitations](docs/roadmap.md)
- [Architecture decision log](docs/adrs/README.md), including
  [state separation](docs/adrs/0002-separate-semantic-and-derived-state.md),
  [stable identities](docs/adrs/0003-use-stable-semantic-identities.md),
  [explicit neume types](docs/adrs/0004-use-explicit-neume-types-and-ordered-tuples.md),
  [combined music/lyric wrapping](docs/adrs/0010-derive-wrapping-from-music-and-lyric-geometry.md)
  (superseding [ADR 0005](docs/adrs/0005-derive-wrapping-from-rendered-geometry.md)),
  and the accepted
  [playback boundary](docs/adrs/0006-separate-notation-from-playback.md),
  [engraving geometry](docs/adrs/0007-share-derived-neume-engraving-geometry.md)
  and [lyric anchors](docs/adrs/0008-anchor-lyrics-to-neumes.md) decisions

When a documented contract changes, update its owning guide in the same
change. When a durable architectural decision changes, update the relevant ADR
or explicitly review whether a new decision record is warranted. Keep the
guides linked and avoid copying one authoritative explanation into several
files. Use the [testing guide](docs/testing.md) for test seams and manual
verification responsibilities.

## Context efficiency

Read this guide and the committed task plan first. Use the documentation map to
read affected contracts and accepted ADRs; inspect implementation and tests when
behavior matters. Prefer heading searches, targeted excerpts and diffs, and avoid
re-reading unchanged material. Keep command output concise and inspect relevant
failure excerpts. Efficiency does not override correctness or required checks;
read complete files when needed.

## Task handoffs

Follow the [AI collaboration workflow](docs/ai-workflow.md) when working from a
Git-backed handoff, and read the task’s committed plan before implementing it.
Uphold its agreed design intent and the established architectural boundaries.
Stop and report options for material ambiguity, conflicting requirements, or
unexpected conflicts with accepted ADRs; ordinary coding choices need no
additional approval. Stay within the requested milestone and accurately report
what was implemented, verified, manually tested, or deferred.

## Architectural Boundaries

Keep these concerns separate:

1. Semantic chant document
2. Editing commands and state transitions
3. Layout and engraving
4. SVG rendering
5. User interaction
6. Persistence and interchange

The semantic chant document describes what the chant is. It must not contain pixel coordinates or depend on React, SVG, the DOM, or browser APIs.

The layout engine consumes a semantic chant document and produces positioned layout data. Prefer pure TypeScript functions for layout calculations.

React components render layout data and coordinate the user interface. Do not make the React component tree the canonical score representation.

The SVG rendering layer must not contain authoritative musical state. Rendered elements should refer back to semantic entities through stable IDs.

Keep transient pointer state, such as an in-progress drag position, separate from persistent document state.

## Build, Test, and Development Commands

- `npm ci` installs the exact dependency tree recorded in `package-lock.json`.
- `npm install` is reserved for intentional dependency changes.
- `npm run dev` starts the Vite development server with hot module replacement.
- `npm run build` runs TypeScript project checks and creates a production bundle in `dist/`.
- `npm run format` applies Prettier formatting across the repository.
- `npm run format:check` checks formatting without changing files.
- `npm run lint` checks source files with Oxlint.
- `npm run preview` serves the production build locally for a final smoke test.
- `npm test` runs the Vitest suite once.
- `npm run test:watch` runs Vitest in watch mode.
- `npm run test:e2e` runs the Playwright end-to-end suite in `tests/e2e/`
  (Chromium and Firefox; see the [testing guide](docs/testing.md)), the only
  browser-test runner.
- `npm run test:e2e:smoke` runs the `@smoke`-tagged Playwright selection that
  the non-required hosted `CI / E2E smoke` job runs.
- `scripts/verification/` holds manual, non-routine verification tools (see
  its README); they are not tests and not part of any gate.

Follow the [testing guide](docs/testing.md) for authoritative setup, required
verification commands, relevant tests, and manual browser responsibilities.

## Coding Style and Naming Conventions

Follow the existing TypeScript and TSX style:

- Two-space indentation
- Single quotes
- Semicolons (as configured in `.prettierrc.json`)
- PascalCase for React components and their files
- camelCase for functions and variables
- Descriptive kebab-case names for static assets

Use function components and React hooks.

Prefer named exports for project modules unless a framework convention gives a clear reason to use a default export.

Keep imports grouped at the top of each file.

Use `className` for CSS hooks.

Provide accessible names for interactive controls and meaningful visual elements.

Use strict TypeScript. Do not use `any`, non-null assertions, ignored errors, or disabled checks without a documented reason.

Prefer plain TypeScript modules for semantic models, commands, parsing, validation, and layout logic.

Prefer small, focused functions and components over premature abstractions.

Do not add a dependency unless it provides clear value for the current milestone. Explain significant new dependencies when introducing them.

Do not mutate application state directly.

## Domain Modeling Guidelines

Give an object a stable ID when it must retain identity while being selected, moved, reordered, referenced, or edited.

Do not add IDs to value objects merely because they are represented by an interface.

Use interfaces for named record-like domain objects when appropriate.

Use type aliases for unions, primitive aliases, tuples, mapped types, and other type-level compositions.

Represent note height using a discrete staff-relative position in the semantic model, not a rendered pixel coordinate.

Persisted document formats must include a schema version.

The internal semantic document should initially be the canonical representation. External formats such as GABC or MEI should be handled through import and export adapters.

## Scope Control

Implement only the requested milestone.

Do not add the following unless explicitly requested:

- Authentication
- A backend
- Cloud storage
- Collaboration
- Audio or MIDI playback beyond the basic Audio 1 melodic playback
  ([playback](docs/playback.md))
- PDF export
- Every Gregorian neume
- Every historical notation tradition
- Manual system breaks, pagination, or alternate wrapping policies beyond the
  current measured whole-neume wrapping
- Complex state-management libraries
- A broad UI component library

Prefer completing one small vertical slice over scaffolding many unfinished systems.

## Testing Guidelines

Vitest is configured for plain TypeScript unit tests. No DOM test environment,
component testing library, or coverage requirement is configured. Playwright
Test runs the real-browser end-to-end suite under `tests/e2e/`.

- Use names such as `layoutChant.test.ts` or `ChantEditor.test.tsx`.
- Prioritize tests for domain transformations, editing commands, parsers, serializers, and layout logic.
- Use browser-level tests for important editor interactions.

Do not rely exclusively on React component tests for logic that can be tested as plain TypeScript.

## Commit and Pull Request Guidelines

Use concise Conventional Commit-style subjects:

- `feat: render initial chant staff`
- `fix: preserve editor selection`
- `docs: describe semantic document model`
- `refactor: separate layout from rendering`
- `test: cover note movement command`

Keep unrelated changes in separate commits.

Pull requests should:

- Explain the user-visible or architectural change.
- List the verification performed.
- Link relevant issues.
- Include screenshots or short recordings for meaningful UI changes.

## Completion Requirements

Before completing a coding task:

1. Review the changed files for unnecessary scope expansion.
2. Complete the verification workflow in the [testing guide](docs/testing.md),
   including relevant automated tests and manual checks when practical.
3. Summarize the changed files, architectural decisions, and remaining limitations.

Do not claim that verification passed unless the corresponding command was actually run successfully.
