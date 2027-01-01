import Image from "next/image";
import {
  ArrowUpRight,
  ArrowRight,
  MapPin,
  Mail,
  Phone,
  Headphones,
} from "lucide-react";
import { Form, useStore } from "./ui";
import { publicOnly } from "./site-mode";
import portrait from "./swetang-pandya-portrait.png";
import team from "../public/swetark-team.png";
import h from "./home.module.css";
import s from "./company.module.css";

function About() {
  return (
    <>
      <div className={h.wrap}>
        <div className={s.feature}>
          <div>
            <div className={h.label}>Swetark Group</div>
            <h1>About Us</h1>
            <p className={s.lead}>
              Swetark began with a teacher and his students.
            </p>
            <p>
              In April 2021, CA Swetang Pandya and more than 35 of his former
              students founded Swetark. From GIFT City in Gujarat, our
              accountants, lawyers and finance professionals advise founders,
              businesses and investors.
            </p>
            <p>
              BusinessSphere helps teams keep work moving when people change
              roles. It records who owns each task, who can step in and what the
              next person needs to know.
            </p>
            <div className={s.links}>
              <a className={h.textLink} href="https://swetark.com/about-us/">
                Explore Swetark Group <ArrowUpRight size={16} />
              </a>
              <a className={h.textLink} href="#roles">
                Role library <ArrowRight size={16} />
              </a>
            </div>
          </div>
          <div className={s.photo}>
            <Image
              src={team}
              alt=""
              fill
              sizes="(max-width: 780px) 90vw, 45vw"
              loading="eager"
              placeholder="blur"
            />
          </div>
        </div>
      </div>
    </>
  );
}

const values = [
  [
    "Earn trust",
    "Explain the choices, the costs and the risks so clients can decide with confidence.",
  ],
  [
    "Keep learning",
    "Ask what changed after each review and apply the answer to the next decision.",
  ],
  [
    "Take responsibility",
    "Make commitments clear and follow through, especially when the work changes hands.",
  ],
  [
    "Invite different views",
    "Bring the people who do the work into the room with the people who plan it.",
  ],
];

function Vision() {
  return (
    <>
      <section className={s.vision}>
        <div className={h.wrap}>
          <div>
            <div className={h.label}>Swetark Group</div>
            <h1>Vision</h1>
            <p className={s.lead}>
              One trusted financial network, across borders.
            </p>
            <p>
              Our ambition is to bring expert financial advice and services
              together so people, businesses and institutions can build lasting
              prosperity, wherever they operate.
            </p>
          </div>
          <svg
            className={s.sphere}
            viewBox="-210 -210 420 420"
            fill="none"
            stroke="currentColor"
            aria-hidden="true"
          >
            {Array.from({ length: 44 }, (_, i) => (
              <ellipse
                key={i}
                rx="182"
                ry="89"
                transform={"rotate(" + i * 4.09 + ")"}
                strokeWidth=".68"
              />
            ))}
            <circle r="195" strokeOpacity=".3" strokeDasharray="1 5" />
          </svg>
        </div>
      </section>
      <section className={s.band}>
        <div className={h.wrap}>
          <div className={h.label}>Our values</div>
          <div>
            <ol className={s.values}>
              {values.map(([name, text]) => (
                <li key={name}>
                  <h3>{name}</h3>
                  <p>{text}</p>
                </li>
              ))}
            </ol>
          </div>
        </div>
      </section>
    </>
  );
}

function Message() {
  return (
    <div className={h.wrap}>
      <div className={s.message}>
        <figure>
          <div className={s.photo}>
            <Image
              src={portrait}
              alt="CA Swetang Pandya"
              sizes="(max-width: 780px) min(89vw, 380px), min(43vw, 584px)"
              loading="eager"
              placeholder="blur"
            />
          </div>
          <figcaption>
            CA Swetang Pandya
            <span>Chairman &amp; Group CEO, Swetark Group</span>
          </figcaption>
        </figure>
        <div className={s.statement}>
          <div className={h.label}>Leadership</div>
          <h1>CEO Message</h1>
          <blockquote cite="https://swetark.com/">
            “Where Money Is the Matter—Swetark Always Serves Better”
          </blockquote>
        </div>
        <article>
          <p>
            In more than 26 years of financial research and fund management, CA
            Swetang Pandya has mentored over 350 chartered accountants.
          </p>
          <p>
            Some of his former students helped him start Swetark. Many now lead
            teams across the group.
          </p>
          <p>
            BusinessSphere carries that idea into the workplace. When
            experienced colleagues share how they work, the next person can take
            responsibility with confidence.
          </p>
          <a className={h.textLink} href="https://swetark.com/team-swetark/">
            Meet the leadership team <ArrowUpRight size={16} />
          </a>
        </article>
      </div>
    </div>
  );
}

const offices = [
  [
    "Domestic office",
    "Swetark Consultancy Services",
    "1508–12, Xchange Plaza, Zone 5, GIFT City, Gandhinagar, Gujarat 382050, India",
  ],
  [
    "International office",
    "Swetark Global Wealth (IFSC) Private Limited",
    "1624–25, Hiranandani Signature Building, GIFT SEZ, GIFT City, Gandhinagar, Gujarat 382355, India",
  ],
];

function Contact() {
  const { save } = useStore();
  return (
    <>
      <div className={h.wrap}>
        <div className={s.contact}>
          <div>
            <div className={h.label}>Swetark Group</div>
            <h1>Contact Us</h1>
            <p>
              Tell us about the role you need to fill, the team you’re building
              or the business question you’d like to discuss.
            </p>
            {publicOnly && (
              <a className={h.black} href="https://swetark.com/contact-us/">
                Open Swetark’s enquiry form <ArrowUpRight size={17} />
              </a>
            )}
          </div>
          <div className={s.channels}>
            <a href="tel:+916352730431">
              <Phone />
              <span>
                Call us<strong>+91 63527 30431</strong>
              </span>
              <ArrowUpRight />
            </a>
            <a href="mailto:info@swetark.com">
              <Mail />
              <span>
                General enquiries<strong>info@swetark.com</strong>
              </span>
              <ArrowUpRight />
            </a>
            <a href="mailto:support@swetark.com">
              <Headphones />
              <span>
                Support<strong>support@swetark.com</strong>
              </span>
              <ArrowUpRight />
            </a>
          </div>
        </div>
      </div>
      {!publicOnly && (
        <div className={h.wrap}>
          <details className={s.draft} open>
            <summary>Ask us a question</summary>
            <p>
              Type your question here. It goes straight to our team, and we
              reply to your email address.
            </p>
            <Form
              fields="*name:Your name|*Email:Your email|*Notes:Your question"
              submit="Send question"
              onSave={(r) =>
                save(
                  [{ ...r, kind: "Enquiry", org: "", status: "New" }],
                  "Question sent. We will reply by email.",
                  "Home",
                )
              }
            />
          </details>
        </div>
      )}
      <section className={s.band}>
        <div className={h.wrap}>
          <div className={h.label}>GIFT City, Gujarat</div>
          <div className={s.offices}>
            {offices.map(([label, name, address]) => (
              <article key={name}>
                <h2>{label}</h2>
                <address>
                  <strong>{name}</strong>
                  {address}
                </address>
                <a
                  className={h.textLink}
                  target="_blank"
                  rel="noopener noreferrer"
                  href={
                    "https://www.google.com/maps/search/?api=1&query=" +
                    encodeURIComponent(address)
                  }
                >
                  <MapPin size={16} /> View on map <ArrowUpRight size={16} />
                </a>
              </article>
            ))}
          </div>
        </div>
      </section>
    </>
  );
}

export default function Company({ page }: { page: string }) {
  return (
    <div className={h.home + " " + s.page}>
      {page === "About Us" && <About />}
      {page === "Vision" && <Vision />}
      {page === "CEO Message" && <Message />}
      {page === "Contact Us" && <Contact />}
    </div>
  );
}
