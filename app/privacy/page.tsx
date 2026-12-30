import type { Metadata } from "next";
import { Breadcrumb } from "@/src/components/Breadcrumb";
import { buildBreadcrumbJsonLd } from "@/src/lib/seo";
import { SITE_NAME, SITE_URL } from "@/src/lib/site";

const TITLE = "Privacy Policy";
const DESCRIPTION = `What the ${SITE_NAME} website and Android app store and share.`;
const UPDATED = "29 December 2026";
// Google Play needs a public contact here before the app is published.
const CONTACT_EMAIL = "";

export const metadata: Metadata = {
  title: `${TITLE} | ${SITE_NAME}`,
  description: DESCRIPTION,
  alternates: { canonical: `${SITE_URL}/privacy` },
  openGraph: {
    title: `${TITLE} | ${SITE_NAME}`,
    description: DESCRIPTION,
    url: `${SITE_URL}/privacy`,
    type: "website",
    locale: "en_IN",
    siteName: SITE_NAME,
  },
};

const LINK =
  "underline underline-offset-2 hover:text-[var(--accent-bright)]";

const SECTIONS: { title: string; body: React.ReactNode }[] = [
  {
    title: "The short version",
    body: `${SITE_NAME} has no accounts and shows no ads. We don't ask for your name, email address, phone number, contacts or location, and we don't sell data.`,
  },
  {
    title: "Kept on your device",
    body: "Favorites, recently played stations, stations that recently failed to play, volume and the Low data setting are saved in your browser. They are not sent to us. Clearing the site data for isaiflow.in in your browser deletes them.",
  },
  {
    title: "Google Analytics",
    body: (
      <>
        We use Google Analytics to count visits and see which stations are
        played or fail to play. It uses cookies with a random ID and receives
        details such as the pages you open, your device and browser type, and
        an approximate location worked out from your IP address. See{" "}
        <a
          href="https://policies.google.com/technologies/partner-sites"
          target="_blank"
          rel="noopener noreferrer"
          className={LINK}
        >
          how Google uses this data
        </a>
        . Blocking or clearing cookies in your browser doesn&apos;t stop the
        radio from working.
      </>
    ),
  },
  {
    title: "Radio stations and Radio Browser",
    body: (
      <>
        Audio and many station logos come straight from the stations&apos; own
        servers, so those servers see your IP address, as with any website you
        visit. When you play a station, your browser also tells the{" "}
        <a
          href="https://www.radio-browser.info/"
          target="_blank"
          rel="noopener noreferrer"
          className={LINK}
        >
          Radio Browser
        </a>{" "}
        directory, which counts plays. Each has its own privacy practices.
      </>
    ),
  },
  {
    title: "Hosting",
    body: "The site runs on Vercel, which processes IP addresses and request details to deliver pages and keep the service secure.",
  },
  {
    title: "The Android app",
    body: `The ${SITE_NAME} Android app opens this website in your phone's browser, so everything above applies to it too. The app itself collects nothing. What you save stays in the browser after you uninstall the app, until you clear the site data there.`,
  },
  ...(CONTACT_EMAIL
    ? [
        {
          title: "Contact",
          body: (
            <>
              Questions about privacy?{" "}
              <a href={`mailto:${CONTACT_EMAIL}`} className={LINK}>
                {CONTACT_EMAIL}
              </a>
            </>
          ),
        },
      ]
    : []),
];

export default function PrivacyPage() {
  const breadcrumbItems = [{ label: "Home", href: "/" }, { label: TITLE }];

  return (
    <div className="flex flex-1 flex-col gap-6">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(buildBreadcrumbJsonLd(breadcrumbItems)),
        }}
      />
      <Breadcrumb items={breadcrumbItems} />

      <article className="rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-5 sm:p-8">
        <h1 className="font-display text-2xl font-semibold tracking-tight text-[var(--text)] sm:text-3xl">
          {TITLE}
        </h1>
        <p className="mt-1 text-xs text-[var(--muted)]">Updated {UPDATED}</p>
        <div className="mt-6 max-w-2xl space-y-5">
          {SECTIONS.map(({ title, body }) => (
            <section key={title}>
              <h2 className="font-display text-base font-semibold text-[var(--text)]">
                {title}
              </h2>
              <p className="mt-1 text-sm leading-relaxed text-[var(--muted)]">
                {body}
              </p>
            </section>
          ))}
        </div>
      </article>
    </div>
  );
}
