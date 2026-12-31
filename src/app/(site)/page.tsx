import type { Metadata } from "next";
import Image from "next/image";
import type { CSSProperties, ReactNode } from "react";
import { SITE_URL } from "@/lib/addresses";
import { TESTIMONIALS } from "@/lib/site";
import { Hero } from "./hero";
import { Included } from "./included";
import { Journey } from "./journey";
import { Scene } from "./scene";
import { SiteButton } from "./site-button";

export const metadata: Metadata = { alternates: { canonical: "/" } };

const band = "px-5 py-24 md:px-[5vw] md:py-36";
const wide = "mx-auto max-w-[1560px]";
const heading = "text-[clamp(38px,5.4vw,84px)] leading-[0.98] font-medium tracking-[-0.045em] text-balance";
const lead = "text-[clamp(18px,1.5vw,22px)] leading-relaxed text-pretty";

const ABOUT = {
  "@context": "https://schema.org",
  "@type": "SoftwareApplication",
  name: "Vaultex",
  applicationCategory: "BusinessApplication",
  operatingSystem: "Web",
  url: SITE_URL,
  description: "Visitor access management for gated estates.",
};

const PROBLEM =
  "At too many gates, a visitor is a line in a paper book, a phone that rings out, and a guard left to decide alone.";

const CONNECTS = [
  { who: "The resident", does: "invites a visitor and sends them a code.", at: ["58.9%", "10%"], from: 0.35 },
  { who: "The guard", does: "checks the code and sees who it belongs to.", at: ["57%", "44%"], from: 0.55 },
  { who: "The manager", does: "has every visit on record, as it happens.", at: ["25.5%", "44.5%"], from: 0.75 },
];

const EVENING = [
  {
    when: "6:10 PM",
    what: "A car pulls up",
    book: "The guard phones the house. Nobody picks up, and the car waits.",
    vaultex: "Six digits, and the guard sees Tariro Moyo, 14 Acacia Drive, expected until 8 PM.",
  },
  {
    when: "7:30 PM",
    what: "Someone gives a code that isn’t real",
    book: "There’s nothing to check it against.",
    vaultex: "The screen says no and why. The attempt goes in the log.",
  },
  {
    when: "9 PM",
    what: "Who is still inside?",
    book: "Turn back through the pages and compare.",
    vaultex: "The overview counts everyone who came in with a code and hasn’t been logged out. Their names are one tap away.",
  },
  {
    when: "Monday",
    what: "A question about Friday",
    book: "Find the page, then read the handwriting.",
    vaultex: "Search by name, house or number plate.",
  },
];

const FACTS = [
  { title: "The guard always decides", text: "Vaultex shows who is expected. A person still looks, confirms and opens the gate." },
  { title: "Everyone has their own view", text: "Residents, guards and managers sign in to separate screens, and can’t open each other’s." },
  { title: "Refusals are kept too", text: "Anyone turned away is in the log with the time, the reason and the guard’s name." },
];

function Person({
  id,
  title,
  line,
  points,
  ground,
  model,
  children,
}: {
  id: string;
  title: string;
  line: string;
  points: string[];
  ground: string;
  model: string;
  children: ReactNode;
}) {
  return (
    <>
      <span id={id} />
      <article className={`person on-light grid items-center lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] ${ground}`}>
        <div className="person-text px-5 pt-20 pb-12 md:px-[5vw] lg:py-24">
          <h3 className="text-[clamp(34px,4vw,64px)] leading-none font-medium tracking-[-0.045em]">{title}</h3>
          <p className={`mt-6 max-w-[34ch] text-navy/80 ${lead}`}>{line}</p>
          <ul className="mt-8 max-w-[40ch] text-[17px]">
            {points.map((point) => (
              <li key={point} className="border-t border-navy/20 py-3.5">
                {point}
              </li>
            ))}
          </ul>
        </div>
        <div className="relative flex min-h-[560px] items-center justify-center overflow-hidden bg-navy px-6 py-16 lg:h-full lg:px-[4vw]">
          <Image src={`/site/${model}.webp`} alt="" fill sizes="(min-width: 1024px) 58vw, 100vw" className="object-cover object-bottom" />
          {children}
        </div>
      </article>
    </>
  );
}

const device = "relative h-auto shadow-[0_40px_90px_-20px_rgb(0_0_0/0.75)] ring-1 ring-white/20";

export default function HomePage() {
  const words = PROBLEM.split(" ");

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ABOUT) }} />

      <Hero>
        <div className="relative grid gap-x-12 gap-y-5 px-5 pt-24 md:px-[3.2vw] lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)] lg:pt-[clamp(88px,11svh,128px)]">
          <h1 className="text-[clamp(42px,6.3vw,116px)] lg:text-[min(6.3vw,12.4svh,116px)] leading-[0.96] font-medium tracking-[-0.045em]">The gate knows who’s coming.</h1>
          <div className="lg:pt-2">
            <p className="max-w-[36ch] text-[18px] leading-relaxed text-white/75">
              Residents invite visitors with a code. Guards check it at the gate. Managers see who came, when, and for which house.
            </p>
            <div className="mt-5 flex flex-wrap gap-3">
              <SiteButton href="/request-a-demo">Request a demo</SiteButton>
              <SiteButton href="/#platform" look="line" className="max-sm:hidden lg:max-xl:hidden">
                Explore the platform
              </SiteButton>
            </div>
          </div>
        </div>
      </Hero>

      <section className="bg-navy text-white">
        <Scene className="relative flex flex-col justify-between overflow-hidden pt-24 md:min-h-svh md:pt-32">
          <div className={`px-5 md:px-[5vw] ${wide} w-full`}>
            <h2
              className="max-w-[19ch] text-[clamp(36px,6vw,96px)] leading-[1.02] font-medium tracking-[-0.045em]"
              style={{ "--count": words.length * 1.15 } as CSSProperties}
            >
              {words.map((word, index) => (
                <span key={index} className="lit-word" style={{ "--i": index } as CSSProperties}>
                  {word}{" "}
                </span>
              ))}
            </h2>
          </div>
          <Image
            src="/site/night.webp"
            alt="The scale model of the estate gate with every light off."
            width={1600}
            height={1000}
            sizes="100vw"
            className="sinks mt-[-22vw] h-auto w-[170%] max-w-none self-center opacity-75 md:mt-[-12vw] md:w-full"
          />
        </Scene>
      </section>

      <section id="platform" className="bg-navy text-white">
        <div className={`pt-24 md:pt-32 ${wide} grid gap-6 px-5 md:px-[5vw] lg:grid-cols-[2fr_1fr] lg:items-end lg:gap-16`}>
          <h2 data-rise="" className={heading}>
            Vaultex puts everyone at the gate on the same line.
          </h2>
          <p data-rise="" className={`text-white/75 ${lead}`}>
            One system joins the front door, the gatehouse and the office. It runs in the browser, on the phones, tablets and computers people already use.
          </p>
        </div>
        <Scene className="relative mx-auto mt-10 max-w-[1500px]">
          <Image src="/site/connect-off.webp" alt="" width={1800} height={1013} sizes="100vw" className="sinks h-auto w-full" />
          <Image
            src="/site/connect.webp"
            alt="The estate from above with its lights on. One lime line joins the gatehouse to a resident’s front door."
            width={1800}
            height={1013}
            sizes="100vw"
            className="lights-on sinks absolute inset-0 h-auto w-full"
          />
          {CONNECTS.map((point) => (
            <p
              key={point.who}
              aria-hidden="true"
              className="lights-label absolute -translate-1/2 rounded-full bg-white px-2.5 py-1 text-[12px] font-medium whitespace-nowrap text-navy md:px-4 md:py-1.5 md:text-base"
              style={{ left: point.at[0], top: point.at[1], "--from": point.from } as CSSProperties}
            >
              {point.who}
            </p>
          ))}
        </Scene>
        <ul className={`grid gap-8 px-5 pt-12 pb-24 md:grid-cols-3 md:px-[5vw] md:pb-36 ${wide}`}>
          {CONNECTS.map((point) => (
            <li key={point.who} className="border-t-2 border-accent pt-5 text-[22px] leading-snug tracking-[-0.02em]">
              <strong className="font-medium">{point.who}</strong> <span className="text-white/70">{point.does}</span>
            </li>
          ))}
        </ul>
      </section>

      <section id="solutions" className="bg-bg" aria-labelledby="solutions-title">
        <div className={`on-light ${band} !pb-16 ${wide}`}>
          <h2 id="solutions-title" data-rise="" className={`max-w-[16ch] ${heading}`}>
            Three people, one visit
          </h2>
        </div>
        <Person
          id="residents"
          ground="bg-bg"
          model="house"
          title="Residents: access made convenient"
          line="Invite someone in a minute, and stop answering the gate phone for people you already know about."
          points={["Send the code on WhatsApp, or share the QR image", "Choose one visit, or the same days every week", "Get a notification when they arrive", "See who is expected and who is inside"]}
        >
          <Image
            src="/site/screens/resident-pass.webp"
            alt="A visitor pass on a resident’s phone, with a QR code, a six-digit code and a Send on WhatsApp button."
            width={780}
            height={1688}
            sizes="300px"
            className={`w-[min(300px,72vw)] rounded-[36px] lg:max-h-[80svh] lg:w-auto ${device}`}
          />
        </Person>
        <Person
          id="security"
          ground="bg-white"
          model="gate"
          title="Security: verification made reliable"
          line="Every check ends in one clear answer, so a guard never has to guess or argue."
          points={["Type six digits or scan the QR code", "See the name, the house and the vehicle at once", "No code? Call the resident and record the answer", "Record when they leave"]}
        >
          <Image
            src="/site/screens/guard-yes.webp"
            alt="The guard’s tablet after a code is typed: Let them in, Tariro Moyo, visiting 14 Acacia Drive, vehicle AFK 4821."
            width={1680}
            height={1168}
            sizes="(min-width: 1024px) 50vw, 100vw"
            className={`w-full rounded-[18px] ${device}`}
          />
        </Person>
        <Person
          id="managers"
          ground="bg-bg"
          model="office"
          title="Estate managers: complete visibility"
          line="Know what is happening at the gate without standing at it, and answer questions with a record."
          points={["Who is inside, and arrivals by day", "A log you can search and download", "Residents, houses, guards and duty shifts", "A blocked list the gate checks for you"]}
        >
          <Image
            src="/site/screens/manager-overview.webp"
            alt="The manager’s overview: who is inside, arrivals each day, who is on duty and the latest visits."
            width={1920}
            height={1200}
            sizes="(min-width: 1024px) 50vw, 100vw"
            className={`w-full rounded-[14px] ${device}`}
          />
        </Person>
      </section>

      <section id="how-it-works" className="relative bg-navy text-white">
        <Journey />
      </section>

      <section id="included" className="on-light bg-bg">
        <div className={`${band} ${wide}`}>
          <h2 data-rise="" className={`max-w-[14ch] ${heading}`}>
            Everything in one place
          </h2>
          <Included />
        </div>
      </section>

      <section className="on-light bg-white">
        <div className={`${band} ${wide}`}>
          <h2 data-rise="" className={`max-w-[15ch] ${heading}`}>
            The same Friday evening, twice
          </h2>
          <div role="table" aria-label="A Friday evening at the gate, with a paper book and with Vaultex" className="mt-12 md:mt-20">
            <div role="row" className="hidden grid-cols-[1.1fr_1.2fr_1.4fr] gap-10 pb-4 text-[17px] font-medium md:grid">
              <span role="columnheader">What happens</span>
              <span role="columnheader">With a paper book</span>
              <span role="columnheader" className="text-success">
                With Vaultex
              </span>
            </div>
            {EVENING.map((row) => (
              <div key={row.what} role="row" className="grid gap-x-10 gap-y-4 border-t border-navy/20 py-8 md:grid-cols-[1.1fr_1.2fr_1.4fr] md:py-10">
                <div role="rowheader">
                  <p className="text-[17px] text-navy/65">{row.when}</p>
                  <p className="mt-1 text-[22px] leading-snug font-medium tracking-[-0.02em]">{row.what}</p>
                </div>
                <p role="cell" className="text-[17px] leading-relaxed text-navy/70">
                  <span className="mb-0.5 block font-medium md:hidden">With a paper book</span>
                  {row.book}
                </p>
                <p role="cell" className="text-[clamp(19px,1.7vw,24px)] leading-snug tracking-[-0.015em]">
                  <span className="mb-0.5 block text-[17px] font-medium text-success md:hidden">With Vaultex</span>
                  {row.vaultex}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="on-light bg-bg">
        <div className={`${band} ${wide}`}>
          {TESTIMONIALS.length > 0 ? (
            <div className="mb-24 grid gap-12 md:grid-cols-2">
              {TESTIMONIALS.map((item) => (
                <figure key={item.name}>
                  <blockquote className="text-[clamp(24px,2.6vw,40px)] leading-tight tracking-[-0.03em]">{item.quote}</blockquote>
                  <figcaption className="mt-5 text-[17px] text-navy/70">
                    {item.name}, {item.role}, {item.estate}
                  </figcaption>
                </figure>
              ))}
            </div>
          ) : null}
          <div className="grid gap-12 lg:grid-cols-2 lg:gap-[8vw]">
            <div>
              <h2 data-rise="" className={heading}>
                See it before you decide
              </h2>
              <p className={`mt-6 max-w-[42ch] text-navy/80 ${lead}`}>
                We’ll take you through a visit from all three sides: the invitation, the check at the gate and the record you’re left with. Bring your guards and your hardest questions.
              </p>
              <p className={`mt-4 max-w-[42ch] text-navy/80 ${lead}`}>
                Can’t wait? Make a code as a resident, then check it as the guard, on a pretend estate.
              </p>
              <div className="mt-8 flex flex-wrap gap-3">
                <SiteButton href="/request-a-demo">Request a demo</SiteButton>
                <SiteButton href="/demo" look="inkline">
                  Try it yourself
                </SiteButton>
              </div>
            </div>
            <dl className="border-t border-navy/20">
              {FACTS.map((fact) => (
                <div key={fact.title} className="border-b border-navy/20 py-6">
                  <dt className="text-[22px] font-medium tracking-[-0.02em]">{fact.title}</dt>
                  <dd className="mt-1.5 max-w-[48ch] text-[17px] leading-relaxed text-navy/75">{fact.text}</dd>
                </div>
              ))}
            </dl>
          </div>
        </div>
      </section>

      <section className="on-light overflow-hidden bg-accent text-navy">
        <div className={`grid items-center gap-8 px-5 pt-24 md:px-[5vw] lg:grid-cols-[1.2fr_1fr] lg:pt-0 ${wide}`}>
          <div className="lg:py-40">
            <h2 className={heading}>Your estate deserves better access management.</h2>
            <div className="mt-9 flex flex-wrap gap-3">
              <SiteButton href="/request-a-demo" look="ink">
                Request a demo
              </SiteButton>
              <SiteButton href="/contact" look="inkline">
                Contact us
              </SiteButton>
            </div>
          </div>
          <Image
            src="/site/above.webp"
            alt="The whole estate model seen from directly above."
            width={1300}
            height={1300}
            sizes="(min-width: 1024px) 55vw, 120vw"
            className="-mb-[18%] h-auto w-[118%] max-w-none justify-self-center lg:mb-0 lg:-ml-[4%] lg:w-[128%] lg:justify-self-start"
          />
        </div>
      </section>
    </>
  );
}
