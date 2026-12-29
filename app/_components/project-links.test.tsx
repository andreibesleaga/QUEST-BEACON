// @vitest-environment happy-dom
// BEACON — title-line project links. Deterministic: `/me` is answered by a stubbed fetch. What these
// protect: the links appear for the role the SERVER answers with, for EM only, and never on the store's word.
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { render, screen, waitFor, cleanup, within } from '@testing-library/react';
import { QueryClientProvider } from '@tanstack/react-query';
import { makeQueryClient } from '../_lib/query-client.js';
import { useUiStore } from '../_lib/store.js';
import { ProjectLinks } from './project-links.js';

let calls: string[] = [];

function stubMe(body: Record<string, unknown>, status = 200): void {
  vi.spyOn(globalThis, 'fetch').mockImplementation((input: RequestInfo | URL) => {
    calls.push(String(input));
    return Promise.resolve(
      new Response(JSON.stringify(body), {
        status,
        headers: { 'content-type': 'application/json' },
      }),
    );
  });
}

function renderLinks(): void {
  render(
    <QueryClientProvider client={makeQueryClient()}>
      <ProjectLinks />
    </QueryClientProvider>,
  );
}

async function expectNoLinks(): Promise<void> {
  await waitFor(() => expect(calls.some((u) => u.includes('/me'))).toBe(true));
  // Let the answered request settle into the component before asserting absence.
  await new Promise((resolve) => setTimeout(resolve, 0));
  expect(screen.queryByTestId('project-links')).toBeNull();
}

beforeEach(() => {
  calls = [];
  useUiStore.setState({ actorRole: 'PUBLIC', authToken: undefined });
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('ProjectLinks (title line, EM only)', () => {
  it('shows every link to an EM, each in a new tab that cannot reach back', async () => {
    useUiStore.setState({ actorRole: 'EM', authToken: 'jwt-em' });
    stubMe({ role: 'EM', sub: 'em@beacon.demo' });
    renderLinks();

    const nav = await screen.findByRole('navigation', { name: 'Project links' });
    const links = within(nav).getAllByRole('link');
    expect(links.map((a) => a.textContent)).toEqual([
      'Repository',
      'README',
      'Judge matrix',
      'Operator guide',
      'Reference documentation',
    ]);
    for (const link of links) {
      expect(link).toHaveAttribute('target', '_blank');
      expect(link).toHaveAttribute('rel', 'noopener noreferrer');
    }
  });

  it('offers the same addresses as the always-on front page', async () => {
    useUiStore.setState({ actorRole: 'EM' });
    stubMe({ role: 'EM' });
    renderLinks();

    const front = readFileSync('homepage-offline/index.html', 'utf8');
    const nav = front.slice(front.indexOf('<nav class="links"'), front.indexOf('</nav>'));
    const frontHrefs = [...nav.matchAll(/href="([^"]+)"/g)].map((m) => m[1]);
    const links = within(await screen.findByTestId('project-links')).getAllByRole('link');
    expect(links.map((a) => a.getAttribute('href'))).toEqual(frontHrefs);
  });

  it.each(['PUBLIC', 'RESPONDER', 'VERIFIER'] as const)('shows nothing to %s', async (role) => {
    useUiStore.setState({ actorRole: role });
    stubMe({ role });
    renderLinks();
    await expectNoLinks();
  });

  it('shows nothing when the store claims EM but the server answers PUBLIC', async () => {
    useUiStore.setState({ actorRole: 'EM', authToken: 'forged' });
    stubMe({ role: 'PUBLIC' });
    renderLinks();
    await expectNoLinks();
  });

  it('shows nothing when the session read fails', async () => {
    useUiStore.setState({ actorRole: 'EM', authToken: 'jwt-em' });
    stubMe({}, 401);
    renderLinks();
    await expectNoLinks();
  });
});
