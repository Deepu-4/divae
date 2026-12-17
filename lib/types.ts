export type LanguageCode = "en" | "hi" | "te" | "kn";
export type ChatMode = "open" | "listen" | "understand" | "solve" | "light";
export type MessageKind = "normal" | "safety";
export type Concern = "self_harm" | "abuse" | "danger";

export interface Profile {
  id: string;
  display_name: string;
  is_adult: boolean;
  onboarded: boolean;
  memory_enabled: boolean;
  language: LanguageCode;
  voice_enabled: boolean;
  checkins_enabled: boolean;
  last_seen_at: string | null;
  created_at: string;
}

export interface Chat {
  id: string;
  user_id: string;
  title: string;
  mode: ChatMode;
  status: "open" | "ended";
  created_at: string;
  updated_at: string;
  ended_at: string | null;
}

export interface Message {
  id: string;
  chat_id: string;
  role: "user" | "assistant";
  content: string;
  kind: MessageKind;
  created_at: string;
  /** Client-only: "sending" while being saved, "failed" if saving failed. */
  local?: "sending" | "failed";
}

export interface Memory {
  id: string;
  content: string;
  chat_id: string | null;
  created_at: string;
}

export type PlanState = "trial" | "trial_ended" | "subscribed" | "cancelled";

export interface PlanStatus {
  state: PlanState;
  trial_ends_at: string;
  daily_limit: number;
  used_today: number;
  remaining: number;
  grace: number;
  allowed: boolean;
  wrap_up: boolean;
  /** "active" | "pending" | "halted" | "cancelled" | "expired" | null. Only meaningful for paid plans. */
  sub_status?: string | null;
  plan_code?: string | null;
  plan_name?: string | null;
  price_paise?: number | null;
  monthly_limit?: number | null;
  monthly_used?: number | null;
  monthly_remaining?: number | null;
  credits_remaining?: number;
  credits_expire_at?: string | null;
  period_start?: string | null;
  period_end?: string | null;
  cancel_at_cycle_end?: boolean;
  pending_plan_code?: string | null;
  pending_start_at?: string | null;
  payment_issue?: boolean;
  block_reason?: "trial_ended" | "cancelled" | "daily_limit" | "monthly_limit" | null;
}

/** A plan you can buy (from the billing_plans table). */
export interface BillingPlan {
  code: string;
  name: string;
  price_paise: number;
  monthly_messages: number;
  daily_messages: number;
  benefits: string[];
  razorpay_plan_id?: string | null;
  sort: number;
}

/** A one-time top-up pack (from the credit_packs table). */
export interface CreditPack {
  code: string;
  name: string;
  price_paise: number;
  messages: number;
  valid_days: number;
  sort: number;
}

export interface PaymentRecord {
  id: string;
  kind: "subscription" | "topup";
  amount_paise: number;
  status: "paid" | "refunded";
  method: string | null;
  description: string;
  receipt_no: string;
  created_at: string;
}

/** What the chat API sends back. */
export interface ChatApiResponse {
  ok?: boolean;
  reply?: string;
  messageId?: string;
  createdAt?: string;
  kind?: MessageKind;
  concern?: Concern;
  blocked?: boolean;
  reason?: "trial_ended" | "cancelled" | "daily_limit" | "monthly_limit";
  remaining?: number | null;
  wrapUp?: boolean;
  healthNote?: boolean;
  forgot?: "that" | "everything" | "confirm";
  error?: string;
}
