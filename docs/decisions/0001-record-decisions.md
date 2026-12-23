# 0001. Record big decisions as ADRs

- **Status:** Accepted
- **Date:** 2026-11-13

## Context

The code shows what EstenLab does, and the file headers explain how each part
works. Nothing recorded *why* the big choices were made, or what was given up
for them. Without that, a later change can quietly undo a protection or repeat
an idea already rejected.

## Decision

Keep one short Architecture Decision Record per big decision in
`docs/decisions/`, numbered in order, using [`template.md`](template.md).
Accepted records are not rewritten; a changed decision gets a new record that
supersedes the old one.

## Consequences

- Each decision that changes the structure, security or hosting of the site
  needs a record, written when the decision is made.
- The `update-docs` skill checks for decisions that need a record.
- Small changes do not need one: the [changelog](../../CHANGELOG.md) covers them.
