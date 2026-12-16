import type { PlanStatus, Profile } from "@/lib/types";

export interface AppCtx {
  userId: string;
  email: string;
  profile: Profile;
  plan: PlanStatus | null;
  /** Save a change to her profile and update the screen. Throws on failure. */
  saveProfile: (patch: Partial<Profile>) => Promise<void>;
  refreshPlan: () => Promise<void>;
  setPlan: (p: PlanStatus) => void;
  go: (path: string) => void;
  signOut: () => Promise<void>;
}
