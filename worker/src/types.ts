// Shared types for the Worker and the Pages Functions.
import type { D1Database, R2Bucket } from "@cloudflare/workers-types";

export type Env = {
  ASSETS: Fetcher;
  DB: D1Database;
  MEDIA: R2Bucket;
  SITE_URL?: string;
  PUBLIC_INDEXING?: string;
  CONTACT_EMAIL?: string;
  CONTACT_WHATSAPP?: string;
  CONTACT_GITHUB?: string;
  CONTACT_FIVERR?: string;
};
