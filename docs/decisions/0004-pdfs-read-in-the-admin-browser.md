# 0004. Read uploaded PDFs in the admin's browser; the server only checks them

- **Status:** Accepted
- **Date:** 2026-11-04 (v2.2)

## Context

Admins publish reports by uploading PDFs, and the form should fill in the
title, abstract, date and contents by itself. Reading a PDF means running a
complex parser on an untrusted file. Doing that on the server would put the
server at risk if a PDF were crafted to attack the parser.

## Decision

- The admin's own browser reads the PDF with pdf.js and fills in the form
  ([`client/src/admin/extract.ts`](../../client/src/admin/extract.ts)). The
  admin checks every guess before publishing.
- The server never parses the document. It only checks the file
  ([`server/src/admin/uploads.ts`](../../server/src/admin/uploads.ts)): it
  must really be a PDF, within the size limit, and free of scripts, launch
  actions and embedded files. The check reads the PDF's structure, not its
  compressed data (random compressed bytes once caused false alarms).
- Uploads wait in a private folder until published; unpublished ones are
  deleted after a day.

## Consequences

- The server's exposure to hostile PDFs is a small, tested check, not a full
  PDF reader.
- PDFs with scripts or embedded files are refused; admins re-export them as a
  plain PDF.
