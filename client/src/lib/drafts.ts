// ---------------------------------------------------------------------------
// lib/drafts.ts - is a page shown in this build?
//
// Draft pages (shared/site.ts draftPages) are shown only in development.
// import.meta.env.DEV is false in the live build, so Vite removes the draft
// pages' code from it entirely.
// ---------------------------------------------------------------------------

import { draftPages } from "../../../shared/site";

export function isShown(key: string): boolean {
  return import.meta.env.DEV || !draftPages.includes(key);
}
