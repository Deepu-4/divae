import type { Metadata } from "next";
import { CONTACT, HELPLINES, PROJECT_URL } from "@/lib/config";

export const metadata: Metadata = {
  title: "Privacy policy – Divae",
  description: "How Divae handles your information.",
};

export default function PrivacyPage() {
  return (
    <main className="page" style={{ maxWidth: 720 }}>
      <p className="brand">Divae</p>
      <h1>Privacy policy</h1>
      <p className="muted">
        Last updated: 17 December 2026. Divae is a pilot product built by its founder, B Lakshmi Deepthi, and is still
        being tested.
      </p>

      <h2>What Divae is</h2>
      <p>
        Divae is an AI companion for adults aged 18 and above. It is an AI, not a doctor or a therapist, and it cannot
        diagnose or treat anything. Divae is not for emergencies. If you are in danger, call {HELPLINES.emergency.number}.
        For emotional support in India, Tele-MANAS is free on {HELPLINES.mental.number}, and the Women Helpline is on{" "}
        {HELPLINES.women.number}.
      </p>

      <h2>What we collect</h2>
      <ul>
        <li>Your name and email address from your Google account, used only to sign you in.</li>
        <li>Your first name, if you give one, so Divae can address you.</li>
        <li>Your chat messages and Divae&apos;s replies, so you can read your history.</li>
        <li>Short notes Divae remembers about you, if you choose to turn memory on.</li>
        <li>Your settings, such as your language, whether memory is on, and whether Divae speaks its replies aloud.</li>
        <li>When you last visited, when your free trial started, and how many messages you send each day, so the trial limits can be applied.</li>
        <li>Any feedback you choose to send, including an optional comment.</li>
        <li>A private safety note (the type of concern only, not your words) if you share something that suggests you may be in danger.</li>
        <li>Usage numbers, such as which screens are opened. These are linked to a random ID, and never include what you write.</li>
      </ul>

      <h2>How it is used</h2>
      <p>
        To run the app, to reply to you, to remember what you asked it to remember, to apply the trial limits, and to
        improve Divae. We do not sell your information and we do not use it for advertising.
      </p>

      <h2>Voice</h2>
      <p>
        If you use the microphone, Divae uses your browser&apos;s built-in speech recognition to turn your speech into text.
        Divae does not record or save your audio. Depending on your browser, the company that makes it may process your
        speech to do this. Spoken replies are read out by your own device.
      </p>

      <h2>Browser storage</h2>
      <p>
        Divae keeps your sign-in session and a random usage ID in your browser&apos;s local storage. We do not use advertising
        cookies or advertising trackers.
      </p>

      <h2>If you ask for a therapist</h2>
      <p>
        If you ask Divae for a therapist, it shows the contact details of an independent psychologist. Divae does not
        share your chats or any other information about you with her. What you choose to send her is between you and her.
      </p>

      <h2>Payments</h2>
      <p>
        Divae does not take payments or collect card or bank details at the moment. If paid plans start, this policy will
        be updated to say who handles the payments.
      </p>

      <h2>Who else processes it</h2>
      <ul>
        <li>Google, to sign you in.</li>
        <li>Supabase, which stores your account and chats in a database.</li>
        <li>Anthropic, whose AI model reads your messages in order to write replies.</li>
        <li>Vercel, which hosts the website.</li>
        <li>Mixpanel, which receives the usage numbers described above.</li>
      </ul>
      <p>
        Some of these providers may process information outside India, including in the United States.
      </p>

      <h2>How long we keep it</h2>
      <p>
        We keep your chats, memories and settings until you delete them or delete your account. We do not delete them
        automatically.
      </p>

      <h2>Your choices</h2>
      <ul>
        <li>Turn memory on or off, see what Divae remembers, and remove any item, at any time in Memory &amp; privacy.</li>
        <li>Say &ldquo;forget that&rdquo; in a chat to remove the most recent memory.</li>
        <li>Delete any chat, or all chats, in History.</li>
        <li>
          Delete your whole account in Memory &amp; privacy. This removes your account, chats, memories, feedback and settings
          from our database. Usage numbers already sent to Mixpanel are linked only to a random ID.
        </li>
        <li>
          If you cannot do any of this yourself, email us and we will do our best to help. You can also write to us to ask what we hold
          about you.
        </li>
      </ul>

      <h2>Safety</h2>
      <p>
        Do not share information you would not want stored. Divae is not for emergencies. During this pilot, please do not
        enter real medical records, passwords, bank details or ID numbers.
      </p>

      <h2>Age</h2>
      <p>Divae is only for people aged 18 and above. You confirm this when you set up your account.</p>

      <h2>Changes to this policy</h2>
      <p>
        We may update this policy as Divae grows. When we do, the date at the top will change.
      </p>

      <h2>Contact</h2>
      <p>
        Questions or requests about your information can be sent to{" "}
        <a href={`mailto:${CONTACT.email}`}>{CONTACT.email}</a>, or you can call{" "}
        <a href={`tel:${CONTACT.phoneHref}`}>{CONTACT.phoneDisplay}</a>. You can also raise them through the project page at{" "}
        <a href={PROJECT_URL}>github.com/Deepu-4/divae</a>.
      </p>

      <p style={{ marginTop: "1.5rem" }}>
        <a href="/">Back to Divae</a>
      </p>
    </main>
  );
}
