/**
 * Detects when she ASKS for a therapist, psychologist or counsellor, for
 * example "I need a therapist" or "can you suggest a counsellor?". It only
 * matches a request, so "my therapist said..." does not trigger it.
 * Safety concerns are always checked first and never show this reply.
 * Psychiatrists are left out on purpose: that is medical care.
 */
const ROLE = "(?:therapists?|psychologists?|counsell?ors?|counsell?ing|therapy|psychotherapist)";

const REQUEST = new RegExp(
  [
    // "I want / need / would like (to see|talk to|find|get) a therapist"
    `\\bi\\s+(?:really\\s+)?(?:want|need|would\\s+like|wish|wanna)\\s+(?:to\\s+)?(?:(?:talk|speak|see|meet|consult|find|get|book|try|go|reach|connect)\\w*\\s+(?:to\\s+|with\\s+|for\\s+)?)?(?:an?\\s+|some\\s+|to\\s+)?(?:good\\s+|professional\\s+|real\\s+)?${ROLE}`,
    `\\bi(?:'m|\\s+am)\\s+(?:looking|searching)\\s+for\\s+(?:an?\\s+|some\\s+)?(?:good\\s+)?${ROLE}`,
    // "can you suggest / recommend / refer / find me a therapist"
    `\\b(?:suggest|recommend|refer|find|get|book|connect|introduce)\\s+(?:me\\s+)?(?:to\\s+|with\\s+|for\\s+)?(?:an?\\s+|any\\s+|some\\s+)?(?:good\\s+)?${ROLE}`,
    `\\bput\\s+me\\s+in\\s+touch\\s+with\\s+(?:an?\\s+)?(?:good\\s+)?${ROLE}`,
    // "do you know a therapist", "is there a therapist you can recommend"
    `\\bdo\\s+you\\s+know\\s+(?:of\\s+)?(?:an?\\s+|any\\s+)(?:good\\s+)?${ROLE}`,
    `\\bis\\s+there\\s+(?:an?\\s+|any\\s+)(?:good\\s+)?${ROLE}\\s+(?:you|i)\\s+can`,
    // Hinglish: "therapist se baat karni hai", "counsellor se milna chahti hoon"
    `\\b${ROLE}\\s+se\\s+(?:baat|milna|mil|consult)`,
    `\\b(?:mujhe|mereko)\\s+(?:ek\\s+)?${ROLE}\\s+(?:chahiye|ki\\s+zaroorat|se)`,
  ].join("|"),
  "i"
);

export function asksForTherapist(text: string): boolean {
  if (!text) return false;
  return REQUEST.test(text.slice(0, 2000));
}
