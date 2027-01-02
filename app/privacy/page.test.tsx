// @vitest-environment happy-dom
// BEACON — the privacy page states the retention period that is configured, and whom to call in danger.
import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import PrivacyPage from './page.js';

const { retention } = JSON.parse(readFileSync('config/governance.json', 'utf8')) as {
  retention: { publicReportRetentionDays: number };
};

it('names the emergency numbers, the stored data and the configured retention', () => {
  render(<PrivacyPage />);
  expect(screen.getByRole('note')).toHaveTextContent(
    /call 112, 911 or your local emergency number/,
  );
  const page = screen.getByRole('main');
  expect(page).toHaveTextContent(`deleted ${retention.publicReportRetentionDays} days after`);
  expect(page).toHaveTextContent(/never sent to the AI model/);
});

it('agrees with the notice of the public address on the retention period', () => {
  const front = readFileSync('homepage-offline/privacy.html', 'utf8').replace(/\s+/g, ' ');
  expect(front).toContain(`${retention.publicReportRetentionDays} days after it arrives`);
  expect(front).toContain('call 112, 911 or your local emergency number');
});
