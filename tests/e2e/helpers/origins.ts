// Fixed loopback origins owned by the Playwright web servers. They differ
// from Vite's defaults (5173/4173) and from each other, so development
// fixture and production preview storage never share an origin.
export const devPort = 5180;
export const previewPort = 4180;
export const devOrigin = `http://127.0.0.1:${devPort}`;
export const previewOrigin = `http://127.0.0.1:${previewPort}`;

// CN-5B-5 (CN-5B plan, section 2): the enabled domain, reached only through
// the Playwright launcher's substitution, on origins of its own so enabled
// storage never meets the ordinary servers'. The dev fixture and the
// isolated optimized build (written under .playwright/, never dist/).
export const openGroupsDevPort = 5181;
export const openGroupsBuildPort = 4181;
export const openGroupsDevOrigin = `http://127.0.0.1:${openGroupsDevPort}`;
export const openGroupsBuildOrigin = `http://127.0.0.1:${openGroupsBuildPort}`;
