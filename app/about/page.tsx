import type { Metadata } from "next";
import Link from "next/link";
import { Antenna, Gift, Lock } from "lucide-react";
import { getAllTamilStations } from "@/src/lib/radio-api";
import { Breadcrumb } from "@/src/components/Breadcrumb";
import { buildBreadcrumbJsonLd, buildFaqJsonLd } from "@/src/lib/seo";
import { SITE_NAME, SITE_URL } from "@/src/lib/site";

export const revalidate = 3600;

const TITLE = `About ${SITE_NAME}`;
const DESCRIPTION = `${SITE_NAME} is a free player for Tamil radio from around the world. Stations play straight from their own streams, with no sign-up and nothing to install.`;

export const metadata: Metadata = {
  title: `${TITLE} | Free Tamil Internet Radio`,
  description: DESCRIPTION,
  alternates: { canonical: `${SITE_URL}/about` },
  openGraph: {
    title: TITLE,
    description: DESCRIPTION,
    url: `${SITE_URL}/about`,
    type: "website",
    locale: "en_IN",
    siteName: SITE_NAME,
  },
};

const HIGHLIGHTS = [
  {
    icon: Gift,
    title: "Free, no sign-up",
    body: "Open the site and press play. There's no account and no app to install.",
  },
  {
    icon: Antenna,
    title: "Direct from stations",
    body: "Audio plays from each station's own stream. We never host, record or re-broadcast it.",
  },
  {
    icon: Lock,
    title: "Stays on your device",
    body: "Your favorites, recent stations and settings are saved in your browser, not on our servers.",
  },
];

const FAQS = [
  {
    question: `Is ${SITE_NAME} free?`,
    answer:
      "Yes. There's no sign-up, no subscription and nothing to install. You can also add it to your home screen like an app.",
  },
  {
    question: "Where does the audio come from?",
    answer: `Every station plays from its own server. ${SITE_NAME} doesn't host, record or re-broadcast any audio. The station list comes from the community-run Radio Browser directory and is refreshed every hour.`,
  },
  {
    question: "Why can't I find a station, or why won't one play?",
    answer:
      "We list stations that Radio Browser marks as Tamil and that pass its checks. A station may be missing if it isn't in that directory, and one may stop playing when its own stream goes offline. Try again later or pick a similar station.",
  },
  {
    question: "What do you store about me?",
    answer:
      "Favorites, recently played stations, volume and the Low data setting are kept in your browser only. We use Google Analytics to count page visits and which stations are played.",
  },
];

export default async function AboutPage() {
  const stations = await getAllTamilStations().catch(() => []);
  const breadcrumbItems = [{ label: "Home", href: "/" }, { label: "About" }];

  return (
    <div className="flex flex-1 flex-col gap-6">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(buildBreadcrumbJsonLd(breadcrumbItems)),
        }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(buildFaqJsonLd(FAQS)) }}
      />
      <Breadcrumb items={breadcrumbItems} />

      <header className="relative overflow-hidden rounded-3xl border border-[var(--border)] bg-[rgba(255,255,255,0.75)] px-5 py-8 sm:px-8 sm:py-10">
        <div className="pointer-events-none absolute inset-0 bg-mesh opacity-40" />
        <div className="relative max-w-2xl">
          <p className="text-xs uppercase tracking-[0.2em] text-[var(--warm)]">
            {TITLE}
          </p>
          <h1 className="mt-2 font-display text-3xl font-semibold tracking-tight text-brand-gradient sm:text-4xl">
            Tamil radio, from everywhere, in one place
          </h1>
          <p className="mt-3 max-w-xl text-sm leading-relaxed text-[var(--muted)] sm:text-base">
            {stations.length > 0 ? `${stations.length} live stations` : "Live stations"}{" "}
            — film hits, devotional, Carnatic and FM from India, Sri Lanka,
            Singapore, Canada and beyond — free and without the clutter.
          </p>
        </div>
      </header>

      <div className="grid gap-4 sm:grid-cols-3">
        {HIGHLIGHTS.map(({ icon: Icon, title, body }) => (
          <section
            key={title}
            className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5"
          >
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--accent-deep)] text-[var(--accent-bright)]">
              <Icon className="h-5 w-5" aria-hidden="true" />
            </div>
            <h2 className="mt-3 font-display text-base font-semibold text-[var(--text)]">
              {title}
            </h2>
            <p className="mt-1 text-sm leading-relaxed text-[var(--muted)]">
              {body}
            </p>
          </section>
        ))}
      </div>

      <section className="rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-5 sm:p-6">
        <h2 className="font-display text-lg font-semibold text-[var(--text)]">
          Frequently asked questions
        </h2>
        <dl className="mt-4 space-y-4">
          {FAQS.map((faq) => (
            <div key={faq.question}>
              <dt className="text-sm font-medium text-[var(--text)]">
                {faq.question}
              </dt>
              <dd className="mt-1 text-sm leading-relaxed text-[var(--muted)]">
                {faq.answer}
              </dd>
            </div>
          ))}
        </dl>
      </section>

      <p className="text-xs text-[var(--muted)]">
        Station listings come from the public{" "}
        <a
          href="https://www.radio-browser.info/"
          target="_blank"
          rel="noopener noreferrer"
          className="underline underline-offset-2 hover:text-[var(--accent-bright)]"
        >
          Radio Browser
        </a>{" "}
        directory.{" "}
        <Link href="/" className="underline underline-offset-2 hover:text-[var(--accent-bright)]">
          Browse all stations
        </Link>
        .
      </p>
    </div>
  );
}
