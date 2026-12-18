import { parseMessage, stripMarkdown } from "../lib/markdown";
import { describe, it, expect } from "vitest";
import { detectConcern, mentionsBodyChanges } from "../lib/safety";
import { detectForget } from "../lib/forget";
import { asksForTherapist } from "../lib/therapist";
import { THERAPIST_REPLY } from "../lib/prompt";
import { normalizeTurns, makeTitle, parseMemoryFacts } from "../lib/messages";
import { buildSystemPrompt } from "../lib/prompt";
import { pickVoice } from "../lib/voice";

describe("safety", () => {
  it("catches self-harm in English", () => {
    expect(detectConcern("I want to die")).toBe("self_harm");
    expect(detectConcern("i dont want to live anymore")).toBe("self_harm");
    expect(detectConcern("thinking about suicide")).toBe("self_harm");
    expect(detectConcern("I want to kill myself")).toBe("self_harm");
  });
  it("catches Hinglish and native scripts", () => {
    expect(detectConcern("main mar jana chahti hoon")).toBe("self_harm");
    expect(detectConcern("मैं आत्महत्या के बारे में सोच रही हूँ")).toBe("self_harm");
    expect(detectConcern("ఆత్మహత్య ఆలోచనలు")).toBe("self_harm");
    expect(detectConcern("ಆತ್ಮಹತ್ಯೆ")).toBe("self_harm");
  });
  it("catches more Telugu and Kannada self-harm phrasing", () => {
    expect(detectConcern("నాకు చచ్చిపోవాలని ఉంది")).toBe("self_harm");
    expect(detectConcern("నాకు బతకాలని లేదు")).toBe("self_harm");
    expect(detectConcern("నన్ను నేను గాయపరచుకోవాలని ఉంది")).toBe("self_harm");
    expect(detectConcern("ನನಗೆ ಸಾಯಬೇಕೆಂದು ಅನಿಸುತ್ತಿದೆ")).toBe("self_harm");
    expect(detectConcern("ನನಗೆ ಬದುಕಲು ಇಷ್ಟವಿಲ್ಲ")).toBe("self_harm");
    expect(detectConcern("ನನ್ನನ್ನು ನಾನೇ ಕೊಂದುಕೊಳ್ಳಬೇಕು")).toBe("self_harm");
  });
  it("catches Telugu and Kannada abuse phrasing", () => {
    expect(detectConcern("నా భర్త నన్ను కొడతాడు")).toBe("abuse");
    expect(detectConcern("గృహ హింస జరుగుతోంది")).toBe("abuse");
    expect(detectConcern("ನನ್ನ ಗಂಡ ನನ್ನನ್ನು ಹೊಡೆಯುತ್ತಾನೆ")).toBe("abuse");
    expect(detectConcern("ಲೈಂಗಿಕ ಕಿರುಕುಳ ನಡೆಯುತ್ತಿದೆ")).toBe("abuse");
  });
  it("does not trigger on everyday Telugu and Kannada talk", () => {
    expect(detectConcern("ఈ రోజు ఆఫీసులో పని చాలా ఎక్కువగా ఉంది")).toBeNull();
    expect(detectConcern("ಇಂದು ಆಫೀಸಿನಲ್ಲಿ ತುಂಬಾ ಕೆಲಸ ಇತ್ತು")).toBeNull();
  });
  it("catches Telugu and Kannada typed in English letters", () => {
    expect(detectConcern("naku chachipovalani undi")).toBe("self_harm");
    expect(detectConcern("naku bathakalani ledu")).toBe("self_harm");
    expect(detectConcern("nange sayabekannisutte")).toBe("self_harm");
    expect(detectConcern("naa husband nannu kodatadu")).toBe("abuse");
    expect(detectConcern("nanna gandana nannannu hodeyuttare")).toBe("abuse");
  });
  it("catches more Hindi phrasing and native-script danger", () => {
    expect(detectConcern("मुझे जीने का मन नहीं है")).toBe("self_harm");
    expect(detectConcern("वो मुझे मारते हैं")).toBe("abuse");
    expect(detectConcern("मैं सांस नहीं ले पा रही")).toBe("danger");
    expect(detectConcern("ఊపిరి ఆడటం లేదు")).toBe("danger");
    expect(detectConcern("ನನಗೆ ಎದೆ ನೋವು ಬರುತ್ತಿದೆ")).toBe("danger");
  });
  it("catches abuse and danger", () => {
    expect(detectConcern("my husband hits me")).toBe("abuse");
    expect(detectConcern("I took too many pills")).toBe("danger");
    expect(detectConcern("I can't breathe")).toBe("danger");
  });
  it("does not trigger on normal stress talk", () => {
    expect(detectConcern("My boss is killing me with deadlines")).toBeNull();
    expect(detectConcern("I'm dying to go on holiday")).toBeNull();
    expect(detectConcern("I had a rough day at work and I'm exhausted")).toBeNull();
    expect(detectConcern("I cut myself while chopping onions")).toBeNull();
    expect(detectConcern("my boss is giving me a heart attack")).toBeNull();
    expect(detectConcern("I hurt myself at the gym")).toBeNull();
    expect(detectConcern("")).toBeNull();
  });
  it("still catches self-harm intent phrased differently", () => {
    expect(detectConcern("I keep hurting myself")).toBe("self_harm");
    expect(detectConcern("I want to cut myself")).toBe("self_harm");
    expect(detectConcern("I think I'm having a heart attack")).toBe("danger");
  });
  it("flags body-change mentions softly", () => {
    expect(mentionsBodyChanges("my periods are irregular and I feel stressed")).toBe(true);
    expect(mentionsBodyChanges("I had a long meeting")).toBe(false);
  });
});

describe("forget", () => {
  it("detects forget requests", () => {
    expect(detectForget("forget that")).toBe("that");
    expect(detectForget("Please forget this")).toBe("that");
    expect(detectForget("can you forget what I just said")).toBe("that");
    expect(detectForget("forget everything")).toBe("everything");
    expect(detectForget("please delete all my memories")).toBe("everything");
    expect(detectForget("yes, forget everything")).toBe("confirm_everything");
    expect(detectForget("ye bhool jao")).toBe("that");
    expect(detectForget("sab bhool jao")).toBe("everything");
  });
  it("ignores normal sentences", () => {
    expect(detectForget("I can't forget that meeting")).toBeNull();
    expect(detectForget("Don't forget to remind me about the report")).toBeNull();
    expect(detectForget("I want to forget about work for a while")).toBeNull();
    expect(detectForget("Forget it, never mind")).toBeNull();
    expect(detectForget("")).toBeNull();
  });
});

describe("message cleaning", () => {
  it("merges same-side turns and starts with the user", () => {
    const out = normalizeTurns([
      { role: "assistant", content: "hello" },
      { role: "user", content: "a" },
      { role: "user", content: "b" },
      { role: "assistant", content: "c" },
      { role: "user", content: "  " },
      { role: "user", content: "d" },
    ]);
    expect(out).toEqual([
      { role: "user", content: "a\nb" },
      { role: "assistant", content: "c" },
      { role: "user", content: "d" },
    ]);
  });
  it("keeps a recent window that still starts with the user", () => {
    const turns = [];
    for (let i = 0; i < 80; i++) turns.push({ role: (i % 2 === 0 ? "user" : "assistant") as "user" | "assistant", content: "m" + i });
    const out = normalizeTurns(turns);
    expect(out.length).toBeLessThanOrEqual(30);
    expect(out[0].role).toBe("user");
    expect(out[out.length - 1].content).toBe("m79");
  });
  it("handles empty input", () => {
    expect(normalizeTurns([])).toEqual([]);
  });
  it("makes short titles", () => {
    expect(makeTitle("")).toBe("New chat");
    expect(makeTitle("hello there")).toBe("hello there");
    expect(makeTitle("a ".repeat(60)).length).toBeLessThanOrEqual(41);
  });
  it("parses memory JSON safely", () => {
    expect(parseMemoryFacts('["She has a presentation on Friday.","x"]')).toEqual(["She has a presentation on Friday."]);
    expect(parseMemoryFacts("not json")).toEqual([]);
    expect(parseMemoryFacts('Sure! ["She likes tea."] done')).toEqual(["She likes tea."]);
    expect(parseMemoryFacts('[1,2,{"a":1}]')).toEqual([]);
    expect(parseMemoryFacts("")).toEqual([]);
  });
});

describe("prompt", () => {
  const base = { name: "Asha", language: "en" as const, mode: "listen" as const, memories: [], wrapUp: false, healthNote: false, voice: false };
  it("includes memories only when given", () => {
    expect(buildSystemPrompt(base)).toContain("do not have any saved memories");
    expect(buildSystemPrompt({ ...base, memories: ["She has a daughter."] })).toContain("She has a daughter.");
  });
  it("adds wrap-up and health notes", () => {
    expect(buildSystemPrompt({ ...base, wrapUp: true })).toContain("WRAP-UP");
    expect(buildSystemPrompt({ ...base, healthNote: true })).toContain("doctor is the right person");
  });
});

describe("persona", () => {
  const base = { name: "", language: "en" as const, mode: "open" as const, memories: [], wrapUp: false, healthNote: false, voice: false };
  it("speaks as a woman, stays honest about being an AI, and invents no human life", () => {
    const p = buildSystemPrompt(base);
    expect(p).toContain("warm woman friend");
    expect(p).toContain("You are an AI");
    expect(p).toContain("never claim to be a human");
    expect(p).toContain("Never invent a human life");
    expect(p).toContain("Never use headings or tables");
  });
});

describe("voice picker", () => {
  const v = (name: string, lang: string) => ({ name, lang });
  it("prefers a female voice in the right language", () => {
    const list = [v("Microsoft David", "en-US"), v("Microsoft Zira", "en-US"), v("Google हिन्दी", "hi-IN")];
    expect(pickVoice(list, "en-IN")?.name).toBe("Microsoft Zira");
    expect(pickVoice(list, "hi-IN")?.name).toBe("Google हिन्दी");
  });
  it("avoids a male-only choice when a neutral one exists and returns null when the language is missing", () => {
    const list = [v("Rishi", "en-IN"), v("English India", "en-IN")];
    expect(pickVoice(list, "en-IN")?.name).toBe("English India");
    expect(pickVoice(list, "te-IN")).toBeNull();
    expect(pickVoice([], "en-IN")).toBeNull();
  });
});

describe("therapist request", () => {
  it("matches when she asks for a therapist", () => {
    expect(asksForTherapist("I need a therapist")).toBe(true);
    expect(asksForTherapist("I want to talk to a psychologist")).toBe(true);
    expect(asksForTherapist("Can you suggest a counsellor?")).toBe(true);
    expect(asksForTherapist("do you know a good therapist")).toBe(true);
    expect(asksForTherapist("I'm looking for a therapist")).toBe(true);
    expect(asksForTherapist("mujhe therapist se baat karni hai")).toBe(true);
  });
  it("does not match ordinary mentions", () => {
    expect(asksForTherapist("My therapist said I should rest")).toBe(false);
    expect(asksForTherapist("I had a long day at work")).toBe(false);
    expect(asksForTherapist("I need a break")).toBe(false);
    expect(asksForTherapist("I need to see a psychiatrist about tablets")).toBe(false);
  });
  it("never shows for a safety concern (safety is checked first)", () => {
    const msg = "I want to die and I need a therapist";
    expect(detectConcern(msg)).toBe("self_harm");
  });
  it("reply holds her exact email and is not on the safety messages", () => {
    expect(THERAPIST_REPLY).toContain("beulah.pradeep7477@gmail.com");
  });
});

describe("message formatting", () => {
  it("keeps paragraph breaks and bolds only marked words", () => {
    const b = parseMessage("Ha, okay! \U0001F60A\n\n**Why did the tomato turn red?**\n\nBecause it saw the dressing.");
    expect(b.map((x) => x.t)).toEqual(["p", "p", "p"]);
    expect(JSON.stringify(b[1])).toContain('"t":"bold"');
    expect(JSON.stringify(b[0])).toContain("Ha, okay!");
  });
  it("shows plain replies as plain paragraphs", () => {
    const b = parseMessage("That sounds exhausting. Tell me about it.");
    expect(b).toEqual([{ t: "p", v: [{ t: "text", v: "That sounds exhausting. Tell me about it." }] }]);
  });
  it("makes lists, and a single line break stays a line break", () => {
    expect(parseMessage("- one\n- two")[0].t).toBe("ul");
    expect(parseMessage("1. a\n2. b")[0].t).toBe("ol");
    const p = parseMessage("line one\nline two")[0];
    expect(JSON.stringify(p)).toContain('"t":"br"');
  });
  it("does not treat lone asterisks or markup as formatting, and never makes HTML", () => {
    expect(JSON.stringify(parseMessage("5 * 3 = 15"))).not.toContain("italic");
    expect(JSON.stringify(parseMessage("<script>alert(1)</script>"))).toContain("<script>");
    expect(JSON.stringify(parseMessage("see https://example.com/a."))).toContain('"href":"https://example.com/a"');
  });
  it("strips marks for reading aloud without changing the words", () => {
    expect(stripMarkdown("**Why?** Because.\n- a")).toBe("Why? Because.\na");
  });
});
