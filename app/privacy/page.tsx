import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Privacy policy – DIVAE",
  description: "How DIVAE handles your information.",
};

export default function PrivacyPage() {
  return (
    <main className="page" style={{ maxWidth: 720 }}>
      <p className="brand">DIVAE</p>
      <h1>Privacy policy</h1>
      <p className="muted">Last updated: 16 December 2026. DIVAE is a pilot product that is still being tested.</p>

      <h2>What DIVAE is</h2>
      <p>
        DIVAE is an AI companion for adults aged 18 and above. It is an AI, not a doctor or a therapist, and it
        cannot diagnose or treat anything. If you are in danger, call 112. For emotional support in India, Tele-MANAS is
        free on 14416.
      </p>

      <h2>What we collect</h2>
      <ul>
        <li>Your name and email address from your Google account, used only to sign you in.</li>
        <li>Your first name, if you give one, so DIVAE can address you.</li>
        <li>Your chat messages and DIVAE&apos;s replies, so you can read your history.</li>
        <li>Short notes DIVAE remembers about you, if you choose to turn memory on.</li>
        <li>Your settings, and any feedback you choose to send.</li>
        <li>A private safety note (the type of concern only, not your words) if you share something that suggests you may be in danger.</li>
        <li>Usage numbers, such as which screens are opened. These are linked to a random ID, and never include what you write.</li>
      </ul>

      <h2>How it is used</h2>
      <p>
        To run the app, to reply to you, to remember what you asked it to remember, and to improve DIVAE. We do not sell your
        information and we do not use it for advertising.
      </p>

      <h2>Who else processes it</h2>
      <ul>
        <li>Google, to sign you in.</li>
        <li>Supabase, which stores your account and chats in a database.</li>
        <li>Anthropic, whose AI model reads your messages in order to write replies.</li>
        <li>Vercel, which hosts the website.</li>
        <li>Mixpanel, which receives the usage numbers described above.</li>
      </ul>

      <h2>Your choices</h2>
      <ul>
        <li>Turn memory on or off, see what DIVAE remembers, and remove any item, at any time in Memory &amp; privacy.</li>
        <li>Say &ldquo;forget that&rdquo; in a chat to remove the most recent memory.</li>
        <li>Delete any chat, or all chats, in History.</li>
        <li>Delete your whole account and everything in it, in Memory &amp; privacy.</li>
      </ul>

      <h2>Safety</h2>
      <p>
        Do not share information you would not want stored. DIVAE is not for emergencies. During this pilot, please do not enter
        real medical records, passwords, bank details or ID numbers.
      </p>

      <h2>Contact</h2>
      <p>
        Questions or requests about your information can be raised with the developer through the project page at{" "}
        <a href="https://github.com/Deepu-4/divae">github.com/Deepu-4/divae</a>.
      </p>

      <p style={{ marginTop: "1.5rem" }}>
        <a href="/">Back to DIVAE</a>
      </p>
    </main>
  );
}
