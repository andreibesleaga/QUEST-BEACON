// BEACON — privacy page of an installation (2 January 2027). It states what the software keeps, so it holds
// for every installation; who answers for the data is the organisation that runs it. English on purpose: a
// legal text is not machine-translated. The project's own public address answers /privacy from
// homepage-offline/privacy.html, which names its operator. Retention: config/governance.json.
import type { ReactNode } from 'react';
import { DEFAULT_GOVERNANCE_CONFIG } from '@/application/governance/governance-config.js';

export const metadata = { title: 'BEACON — Privacy' };

const RETENTION_DAYS = DEFAULT_GOVERNANCE_CONFIG.retention.publicReportRetentionDays;
const PROJECT_NOTICE = 'https://quest-beacon.up.railway.app/privacy';

function Section({ title, children }: { title: string; children: ReactNode }): ReactNode {
  return (
    <section className="flex flex-col gap-2">
      <h2 className="text-lg font-semibold">{title}</h2>
      {children}
    </section>
  );
}

export default function PrivacyPage(): ReactNode {
  return (
    <main
      id="main"
      lang="en"
      dir="ltr"
      className="mx-auto flex max-w-3xl flex-col gap-6 px-4 py-8 text-fg"
    >
      <h1 className="text-2xl font-semibold">Privacy</h1>
      <p role="note" className="rounded-lg border border-alert bg-surface-2 p-3 font-semibold">
        BEACON is a demonstration, not an emergency service. In danger, call 112, 911 or your local
        emergency number.
      </p>
      <Section title="Who is responsible">
        <p>
          The person or organisation that runs this installation. They must tell you who they are
          before they ask you for a report. For the project&apos;s own public address, read{' '}
          <a href={PROJECT_NOTICE} className="underline underline-offset-2">
            its privacy notice
          </a>
          .
        </p>
      </Section>
      <Section title="If you send an SOS report">
        <p>
          The software stores the text, the location if you give one, the link to a live stream if
          you give one, the time, and the fact that you agreed. It does not ask for your name.
          Signed-in verifiers and emergency managers can read the report; the public sees only an
          approximate area. Please leave out names and health details of other people.
        </p>
        <p>
          A report is deleted {RETENTION_DAYS} days after it arrives, by a job that runs every hour
          while the software is on. The text of a report is never sent to the AI model.
        </p>
      </Section>
      <Section title="In your browser">
        <p>
          A cookie keeps your language, local storage keeps the light or dark theme, and the tab
          keeps a sign-in until you close it. If offline use is switched on, the browser also keeps
          the last public picture. There are no advertising or tracking cookies.
        </p>
      </Section>
      <Section title="Other servers">
        <p>
          Your browser loads map pictures from OpenStreetMap, OpenFreeMap, VersaTiles and NASA, or
          from a server the operator chose; these see your IP address. The start and end of an
          evacuation route may go to a routing service.
        </p>
      </Section>
    </main>
  );
}
