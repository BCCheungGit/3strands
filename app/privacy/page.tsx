import type { Metadata } from "next";
import NavBar from "../components/Navbar";
import { BottomBar } from "../components/BottomBar";

export const metadata: Metadata = {
  title: "Privacy Policy · Three Strands",
};

const INSTAGRAM_URL = "https://www.instagram.com/threestrandsclub";
const LUMA_PRIVACY_URL = "https://luma.com/privacy-policy";
const GOOGLE_USER_DATA_POLICY_URL =
  "https://developers.google.com/terms/api-services-user-data-policy";

const linkClass = "text-brand-blue underline-offset-4 hover:underline";

function Section({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section className="flex flex-col gap-4">
      <h2 className="font-serif text-2xl font-bold sm:text-3xl">{title}</h2>
      {children}
    </section>
  );
}

export default function PrivacyPolicy() {
  return (
    <div className="mx-10 flex min-h-screen flex-col">
      <NavBar />
      <main className="fustat flex justify-center pt-12 pb-12">
        <article className="flex w-full max-w-3xl flex-col gap-12 text-lg leading-relaxed sm:text-xl">
          <header className="flex flex-col gap-4">
            <h1 className="font-serif text-3xl font-bold sm:text-4xl md:text-5xl">
              Privacy Policy
            </h1>
            <p className="text-black/60">Effective December 15, 2026</p>
            <p>
              Three Strands (&quot;we&quot;) hosts events and runs this
              website. This policy explains what personal information we
              collect, why we collect it, and what we do with it.
            </p>
          </header>

          <Section title="What we collect">
            <ul className="flex list-disc flex-col gap-2 pl-6">
              <li>
                <strong>Email list.</strong> When you join our email list on
                this site: your first name, last name and email address.
              </li>
              <li>
                <strong>Event registration.</strong> When you register for an
                event on Luma: your name, email address, and your answers to our
                registration questions, such as your age, gender and preferred
                age range for a match.
              </li>
              <li>
                <strong>Organizer sign-in.</strong> If you are a Three Strands
                organizer and sign in with Google: the name, email address and
                profile picture Google shares with us.
              </li>
              <li>
                <strong>Technical information.</strong> Our website host,
                Vercel, processes information such as your IP address and
                browser type to deliver the site and keep it secure.
              </li>
            </ul>
          </Section>

          <Section title="How we use it">
            <ul className="flex list-disc flex-col gap-2 pl-6">
              <li>Email list: to send you news about upcoming events.</li>
              <li>
                Event registration: to plan the event, including seating guests at
                tables with people they are likely to get along with. Guests at
                your table will see your name.
              </li>
              <li>
                Organizer sign-in: only to confirm you are on our organizer
                list.
              </li>
            </ul>
            <p>We do not sell your information or use it for advertising.</p>
          </Section>

          <Section title="Where it is kept and who can see it">
            <ul className="flex list-disc flex-col gap-2 pl-6">
              <li>
                Email list entries are kept in Google Sheets in our
                organizers&apos; Google accounts. Only our organizers can see
                them.
              </li>
              <li>
                Event registrations are kept on Luma, and only our organizers
                can see your answers to our registration questions.{" "}
                <a
                  href={LUMA_PRIVACY_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={linkClass}
                >
                  Luma&apos;s privacy policy
                </a>{" "}
                also applies to your registration.
              </li>
              <li>
                To create table assignments, organizers upload event
                registrations to a private, sign-in-only page on this website. The
                responses are used to produce the seating plan and are not
                saved on our website&apos;s servers.
              </li>
              <li>
                We use Luma (event registration), Google (Sheets and sign-in)
                and Vercel (website hosting) to handle this information for us.
              </li>
              <li>We may disclose information if the law requires it.</li>
            </ul>
          </Section>

          <Section title="Google sign-in">
            <p>
              Only organizers sign in to this site. When they sign in with
              Google, we receive their name, email address and profile picture,
              and use only the email address to check that they are on our
              organizer list. It is kept in an encrypted cookie in the
              organizer&apos;s browser for up to 30 days, and is not stored on
              our servers or shared with anyone.
            </p>
            <p>
              Our use of information received from Google APIs adheres to the{" "}
              <a
                href={GOOGLE_USER_DATA_POLICY_URL}
                target="_blank"
                rel="noopener noreferrer"
                className={linkClass}
              >
                Google API Services User Data Policy
              </a>
              , including the Limited Use requirements.
            </p>
          </Section>

          <Section title="Cookies">
            <p>
              Organizer sign-in uses cookies that are needed to keep organizers
              signed in. The rest of this site does not use cookies, analytics
              or advertising trackers.
            </p>
          </Section>

          <Section title="How long we keep it">
            <ul className="flex list-disc flex-col gap-2 pl-6">
              <li>
                Email list: until you unsubscribe or ask us to remove you.
              </li>
              <li>
                Event registrations: only as long as we need them to run the
                event and follow up with guests.
              </li>
              <li>
                Organizer sign-in: the cookie expires after 30 days, or when
                you sign out.
              </li>
            </ul>
          </Section>

          <Section title="Your choices">
            <p>
              You can ask us to show you, correct or delete your information,
              or to remove you from our email list, at any time by messaging us
              on Instagram.
            </p>
          </Section>

          <Section title="Children">
            <p>
              Our events are for adults. We do not knowingly collect
              information from anyone under 18.
            </p>
          </Section>

          <Section title="Changes">
            <p>
              If we change this policy, we will post the update on this page
              and change the effective date above.
            </p>
          </Section>

          <Section title="Contact us">
            <p>
              Questions? Message us on Instagram at{" "}
              <a
                href={INSTAGRAM_URL}
                target="_blank"
                rel="noopener noreferrer"
                className={linkClass}
              >
                @threestrandsclub
              </a>
              .
            </p>
          </Section>
        </article>
      </main>
      <BottomBar />
    </div>
  );
}
