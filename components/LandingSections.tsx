import { CONTACT, HELPLINES, PROJECT_URL, TAGLINE, TEAM_MEMBERS, TRIAL_DAYS_LABEL } from "@/lib/config";
import { IconArrow, IconChat, IconEar, IconGlobe, IconLeaf, IconLock, IconMail, IconMemory, IconMic, IconPhone, IconShield } from "./icons";
import { scrollToSection } from "./LandingNav";

// Every statement on this page should be true of the app as it works today.
// If a feature changes, update the matching line here.

export function HowItWorks() {
  const steps = [
    {
      n: "1",
      title: "Say hello",
      text: "Continue with Google, tell Divae what to call you, and confirm you are 18 or older. It takes about a minute.",
    },
    {
      n: "2",
      title: "Talk or type, your way",
      text: "Write or speak in English, Hindi, Telugu or Kannada. Choose whether you want to vent, understand a feeling, sort something out, or just chat.",
    },
    {
      n: "3",
      title: "You decide what she remembers",
      text: "Divae can remember what matters so you do not repeat yourself. Turn memory off, see what she keeps, or remove anything whenever you like.",
    },
  ];
  return (
    <section id="how-it-works" className="lp-section" aria-labelledby="how-h">
      <div className="lp-wrap">
        <p className="lp-eyebrow">How it works</p>
        <h2 id="how-h" className="lp-h2">Three easy steps to feeling heard</h2>
        <div className="lp-split">
          <ol className="lp-steps">
            {steps.map((s) => (
              <li key={s.n} className="lp-step">
                <span className="lp-step-n" aria-hidden="true">{s.n}</span>
                <div>
                  <h3>{s.title}</h3>
                  <p className="muted">{s.text}</p>
                </div>
              </li>
            ))}
          </ol>
          <div
            className="lp-peek"
            role="img"
            aria-label="A peek at a chat. You say: Long day. I can't switch off. Divae replies: That sounds exhausting. Tell me about it. I'm not going anywhere."
          >
            <p className="small muted" aria-hidden="true">A peek at a chat</p>
            <div className="lp-peek-chat" aria-hidden="true">
              <div className="bubble user">Long day. I can&apos;t switch off.</div>
              <div className="bubble assistant">That sounds exhausting. Tell me about it. I&apos;m not going anywhere.</div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

export function Features() {
  const items = [
    { icon: <IconEar />, title: "Listens first", text: "Divae waits while you type or speak and never interrupts. She reflects what you said before offering any advice." },
    { icon: <IconMemory />, title: "Remembers what matters", text: "If you choose, she remembers the things you share. Say “forget that” in a chat and the latest memory is removed." },
    { icon: <IconGlobe />, title: "Speaks your language", text: "Chat in English, हिन्दी, తెలుగు or ಕನ್ನಡ, and switch whenever you wish." },
    { icon: <IconMic />, title: "Type or talk", text: "Write when it is quiet, or use your voice when typing feels like too much." },
    { icon: <IconChat />, title: "At your pace", text: "Pick the kind of conversation you need today: vent, understand a feeling, sort something out, or just chat." },
    { icon: <IconShield />, title: "Looks out for you", text: "If a message suggests you may be in danger, Divae shows helpline numbers instead of an AI reply." },
  ];
  return (
    <section id="features" className="lp-section lp-alt" aria-labelledby="feat-h">
      <div className="lp-wrap">
        <p className="lp-eyebrow">Features</p>
        <h2 id="feat-h" className="lp-h2">Made to feel like a friend, not a form</h2>
        <div className="lp-grid">
          {items.map((f) => (
            <div key={f.title} className="lp-card">
              <span className="lp-ico" aria-hidden="true">{f.icon}</span>
              <h3>{f.title}</h3>
              <p className="muted">{f.text}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

export function PrivacySection() {
  const points = [
    "Your chats are saved to your own account, and each person can only see her own data.",
    "Memory is your choice. Turn it off, see what Divae remembers, and remove anything.",
    "Delete a chat, all your chats, or your whole account whenever you like.",
    "We do not sell your information or use it for advertising.",
    "Usage numbers we collect never include what you write.",
  ];
  return (
    <section id="privacy" className="lp-section" aria-labelledby="priv-h">
      <div className="lp-wrap lp-split">
        <div>
          <p className="lp-eyebrow">Privacy</p>
          <h2 id="priv-h" className="lp-h2">Your conversations are yours</h2>
          <p className="muted">
            A good friend keeps what you say close. Divae is built so that you stay in control of what is saved and what
            is remembered.
          </p>
          <p className="small muted">
            To write replies, your messages are processed by an AI model from Anthropic. Divae is still a pilot, so please
            do not share passwords, bank details, ID numbers or medical records.{" "}
            <a href="/privacy">Read the full privacy policy</a>
          </p>
        </div>
        <ul className="lp-checks">
          {points.map((p) => (
            <li key={p}>
              <span className="lp-ico sm" aria-hidden="true"><IconLock size={18} /></span>
              <span>{p}</span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

export function About() {
  const values = [
    { title: "Listen first", text: "Feeling heard comes before being advised." },
    { title: "Your choices, always", text: "You control what is remembered and what is deleted." },
    { title: "Honest about being an AI", text: "Divae is warm, but she is not a person, a doctor or a therapist." },
  ];
  return (
    <section id="about" className="lp-section lp-alt" aria-labelledby="about-h">
      <div className="lp-wrap">
        <p className="lp-eyebrow">About us</p>
        <h2 id="about-h" className="lp-h2">{TAGLINE}</h2>
        <div className="lp-split lp-about">
          <div>
            <h3>Our vision</h3>
            <p className="muted">
              Many working women give a great deal to everyone around them, and rarely have a place to put it all down.
              We imagine an everyday life that feels a little lighter, because there is always somewhere to be heard.
            </p>
          </div>
          <div>
            <h3>Our mission</h3>
            <p className="muted">
              To offer a private, understanding companion that listens without judgment, remembers only what you want
              remembered, and treats you as the one in charge of your own story.
            </p>
          </div>
        </div>
        <div className="lp-grid lp-values">
          {values.map((v) => (
            <div key={v.title} className="lp-card">
              <span className="lp-ico" aria-hidden="true"><IconLeaf /></span>
              <h3>{v.title}</h3>
              <p className="muted">{v.text}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

export function Team() {
  return (
    <section id="team" className="lp-section" aria-labelledby="team-h">
      <div className="lp-wrap">
        <p className="lp-eyebrow">Our team</p>
        <h2 id="team-h" className="lp-h2">The people behind Divae</h2>
        {TEAM_MEMBERS.length ? (
          <div className="lp-grid lp-team">
            {TEAM_MEMBERS.map((m) => (
              <article key={m.name} className="lp-card lp-person">
                {m.photo ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img className="lp-photo-round" src={m.photo} alt={m.name} width={112} height={112} />
                ) : (
                  <span className="lp-avatar" aria-hidden="true">{m.name.trim().charAt(0).toUpperCase()}</span>
                )}
                <p className="lp-role">{m.role}</p>
                <h3>{m.name}</h3>
                {m.credentials ? <p className="small lp-cred">{m.credentials}</p> : null}
                {m.bio ? <p className="muted">{m.bio}</p> : null}
                {m.links?.length ? (
                  <p className="small" style={{ marginBottom: 0 }}>
                    {m.links.map((l, i) => (
                      <span key={l.url}>
                        {i ? " \u00b7 " : ""}
                        <a href={l.url} target="_blank" rel="noopener noreferrer">{l.label}</a>
                      </span>
                    ))}
                  </p>
                ) : null}
              </article>
            ))}
          </div>
        ) : (
          <div className="lp-card lp-team-note">
            <p>
              Divae is an early pilot, made by a small team and shaped step by step by the feedback of the women who try
              it. We would rather grow slowly and get it right than promise more than we can deliver.
            </p>
            <p style={{ marginBottom: 0 }}>
              <a href={PROJECT_URL} target="_blank" rel="noopener noreferrer">Follow the project on GitHub</a>
            </p>
          </div>
        )}
      </div>
    </section>
  );
}

export function ContactSupport() {
  const mail = (subject: string) => `mailto:${CONTACT.email}?subject=${encodeURIComponent(subject)}`;
  return (
    <section id="contact" className="lp-section lp-alt" aria-labelledby="contact-h">
      <div className="lp-wrap">
        <p className="lp-eyebrow">Contact &amp; support</p>
        <h2 id="contact-h" className="lp-h2">We would love to hear from you</h2>
        <p className="muted" style={{ maxWidth: 560 }}>
          Questions, feedback or a problem with Divae? Reach out and we will be glad to help.
        </p>

        <div className="lp-grid lp-contact">
          <div className="lp-card">
            <span className="lp-ico" aria-hidden="true"><IconMail /></span>
            <h3>Email us</h3>
            <p className="muted">For questions, feedback and help with your account.</p>
            <a className="lp-contact-link" href={`mailto:${CONTACT.email}`}>{CONTACT.email}</a>
          </div>
          <div className="lp-card">
            <span className="lp-ico" aria-hidden="true"><IconPhone /></span>
            <h3>Call us</h3>
            <p className="muted">Prefer to talk to someone? You can phone us on this number.</p>
            <a className="lp-contact-link" href={`tel:${CONTACT.phoneHref}`}>{CONTACT.phoneDisplay}</a>
          </div>
        </div>

        <div className="lp-grid lp-contact">
          <div className="lp-card">
            <h3>Report a problem</h3>
            <p className="muted">
              Something not working? Email us what happened and which phone or browser you were using.
            </p>
            <a className="small" href={mail("Divae: problem report")}>Email a problem report</a>
          </div>
          <div className="lp-card">
            <h3>Delete your account</h3>
            <p className="muted">
              Once you are signed in, open Memory &amp; privacy to delete your account and everything in it. If you get
              stuck, email us.
            </p>
            <a className="small" href={mail("Divae: help with deleting my account")}>Email us for help</a>
          </div>
        </div>

        <div className="lp-card lp-helplines" role="note">
          <h3>If you need help right now</h3>
          <p className="muted">
            Divae support is not a crisis line, and neither is Divae. If you are in danger, call{" "}
            <a href={`tel:${HELPLINES.emergency.number}`}>{HELPLINES.emergency.number}</a>. For someone to talk to, you
            can call Tele-MANAS on <a href={`tel:${HELPLINES.mental.number}`}>{HELPLINES.mental.number}</a> (free, many
            languages) or the Women Helpline on <a href={`tel:${HELPLINES.women.number}`}>{HELPLINES.women.number}</a>.
          </p>
        </div>
      </div>
    </section>
  );
}

export function ClosingCta({ onGetStarted, busy }: { onGetStarted: () => void; busy: boolean }) {
  return (
    <section className="lp-section lp-closing" aria-labelledby="close-h">
      <div className="lp-wrap" style={{ textAlign: "center" }}>
        <h2 id="close-h" className="lp-h2">Come as you are</h2>
        <p className="muted" style={{ maxWidth: 520, margin: "0 auto 1.4rem" }}>
          Start with {TRIAL_DAYS_LABEL} days free. Say hello, and see how it feels to be heard.
        </p>
        <button className="btn lp-cta" onClick={onGetStarted} disabled={busy}>
          {busy ? "Opening Google…" : `Get Started – ${TRIAL_DAYS_LABEL} Day Free Trial`}
          {busy ? null : <IconArrow />}
        </button>
      </div>
    </section>
  );
}

export function BeforeYouStart() {
  return (
    <footer className="lp-footer">
      <div className="lp-wrap">
        <div className="card lp-before">
          <p style={{ marginBottom: "0.4rem" }}>
            <strong>Before you start</strong>
          </p>
          <p className="small muted" style={{ marginBottom: "0.4rem" }}>
            Divae is an AI, not a doctor or a therapist. She can&apos;t diagnose or treat anything.
          </p>
          <p className="small muted" style={{ marginBottom: "0.4rem" }}>
            You need to be 18 or older. Your chats stay private to your account. You decide what Divae remembers: ask her
            to forget anything, and you can delete your chats whenever you like.
          </p>
          <p className="small muted" style={{ marginBottom: 0 }}>
            In an emergency, call {HELPLINES.emergency.number}. If you want someone to talk to in India, Tele-MANAS is free
            on {HELPLINES.mental.number}.
          </p>
        </div>
        <p className="small muted lp-legal">
          <a href="/privacy">Privacy policy</a>
          <span aria-hidden="true"> · </span>
          <a
            href="#contact"
            onClick={(e) => {
              e.preventDefault();
              scrollToSection("contact");
            }}
          >
            Contact
          </a>
          <span aria-hidden="true"> · </span>
          <span>© {new Date().getFullYear()} Divae</span>
        </p>
      </div>
    </footer>
  );
}
