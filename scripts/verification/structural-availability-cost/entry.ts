// Structural-availability timing bundle entry (scripts/verification/README.md).
// Built by measure.mjs from the working tree, with the activation module
// substituted (open groups enabled), into one optimized ES module.
import { decodeDocument } from '../../../src/editor/persistence/native-document';
import { computeStructuralEditAvailability } from '../../../src/editor/state/structural-edit-availability';
import source from '../../../src/editor/examples/Dies-Irae.chant.json?raw';

export { computeStructuralEditAvailability, decodeDocument, source };
