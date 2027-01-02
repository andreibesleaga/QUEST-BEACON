// BEACON — Vitest global setup. Registers @testing-library/jest-dom matchers (toBeInTheDocument, etc.)
// for the happy-dom component tests. Harmless in the node-env backend tests (matchers activate only on use).
import '@testing-library/jest-dom/vitest';

// happy-dom 20.11+ implements Web Animations. The animation library then runs real animations, and each one
// cancelled at unmount ends as an unhandled rejection. Without `animate` the library falls back to its own
// timer path, which is what these tests were written against.
if (typeof Element !== 'undefined') Reflect.deleteProperty(Element.prototype, 'animate');
