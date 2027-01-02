'use client';
// BEACON — project links in the title line of the COP ("BEACON — Common Operating Picture"), for a
// signed-in emergency manager only (owner request 2026-12-29).
//
// The role is the one the SERVER resolved (`GET /me`), not the one the UI store holds, so a tampered store
// shows nothing. The addresses are public and carry no secret: hiding them from other roles keeps the
// public screen uncluttered, it is not an access control. That is why, unlike `DbAdminLink`, the role check
// may live here. Absent or failed session read ⇒ nothing rendered.
import type { ReactNode } from 'react';
import { useMe } from '../_lib/hooks.js';

const REPOSITORY = 'https://github.com/andreibesleaga/QUEST-BEACON';

/**
 * Same links, names and order as the always-on front page (`homepage-offline/index.html`). English on
 * purpose, not i18n keys: they are the names of documents that exist in English only (the convention of
 * `DbAdminLink`).
 */
const PROJECT_LINKS = [
  { label: 'Repository', href: REPOSITORY },
  { label: 'README', href: `${REPOSITORY}#readme` },
  { label: 'Judge matrix', href: `${REPOSITORY}/blob/main/JUDGE_MATRIX.md` },
  { label: 'Operator guide', href: `${REPOSITORY}/blob/main/docs/OPERATOR_GUIDE.md` },
  { label: 'Reference documentation', href: 'https://andreibesleaga.github.io/QUEST-BEACON/' },
] as const;

export function ProjectLinks(): ReactNode {
  const me = useMe();
  if (me.data?.role !== 'EM') return null;
  return (
    <nav
      aria-label="Project links"
      lang="en"
      data-testid="project-links"
      // `-my-0.5` absorbs the 24 px touch target (WCAG 2.5.8), so the title line keeps its height.
      className="-my-0.5 flex flex-wrap justify-end gap-x-3 text-xs"
    >
      {PROJECT_LINKS.map(({ label, href }) => (
        <a
          key={href}
          href={href}
          target="_blank"
          rel="noopener noreferrer"
          className="py-1 text-fg-muted underline underline-offset-2 transition-colors duration-150 ease-out hover:text-fg"
        >
          {label}
        </a>
      ))}
    </nav>
  );
}
