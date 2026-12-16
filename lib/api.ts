import { getSupabase } from "./supabase";
import type { Chat, ChatApiResponse, ChatMode, Memory, Message, PlanStatus, Profile } from "./types";

function fail(msg: string, err?: { message?: string } | null): never {
  throw new Error(err?.message ? `${msg}` : msg);
}

export async function fetchProfile(userId: string): Promise<Profile> {
  const sb = getSupabase();
  let { data, error } = await sb.from("profiles").select("*").eq("id", userId).maybeSingle();
  if (error) fail("Could not load your profile.", error);
  if (!data) {
    // The sign-up trigger normally creates this; create it ourselves if it is missing.
    await sb.from("profiles").upsert({ id: userId }, { onConflict: "id", ignoreDuplicates: true });
    ({ data, error } = await sb.from("profiles").select("*").eq("id", userId).maybeSingle());
    if (error || !data) fail("Could not load your profile.", error);
  }
  return data as Profile;
}

export async function updateProfile(userId: string, patch: Partial<Profile>): Promise<Profile> {
  const { data, error } = await getSupabase().from("profiles").update(patch).eq("id", userId).select("*").single();
  if (error || !data) fail("Could not save that. Please try again.", error);
  return data as Profile;
}

export async function fetchPlan(): Promise<PlanStatus> {
  const { data, error } = await getSupabase().rpc("get_plan_status");
  if (error || !data) fail("Could not load your plan.", error);
  return data as PlanStatus;
}

export async function startTestSubscription(): Promise<PlanStatus> {
  const { data, error } = await getSupabase().rpc("activate_test_subscription");
  if (error || !data) fail("Could not start the subscription. Please try again.", error);
  return data as PlanStatus;
}

export async function cancelSubscription(): Promise<PlanStatus> {
  const { data, error } = await getSupabase().rpc("cancel_subscription");
  if (error || !data) fail("Could not cancel. Please try again.", error);
  return data as PlanStatus;
}

export async function deleteAccount(): Promise<void> {
  const { error } = await getSupabase().rpc("delete_my_account");
  if (error) fail("Could not delete your account. Please try again.", error);
}

export async function listChats(): Promise<Chat[]> {
  const { data, error } = await getSupabase()
    .from("chats")
    .select("*")
    .order("updated_at", { ascending: false })
    .limit(200);
  if (error) fail("Could not load your chats.", error);
  return (data || []) as Chat[];
}

export async function getChat(id: string): Promise<Chat | null> {
  const { data, error } = await getSupabase().from("chats").select("*").eq("id", id).maybeSingle();
  if (error) fail("Could not open that chat.", error);
  return (data as Chat) || null;
}

export async function createChat(userId: string, mode: ChatMode, title: string): Promise<Chat> {
  const { data, error } = await getSupabase()
    .from("chats")
    .insert({ user_id: userId, mode, title })
    .select("*")
    .single();
  if (error || !data) fail("Could not start a chat. Please try again.", error);
  return data as Chat;
}

export async function endChat(id: string): Promise<void> {
  const now = new Date().toISOString();
  const { error } = await getSupabase().from("chats").update({ status: "ended", ended_at: now, updated_at: now }).eq("id", id);
  if (error) fail("Could not end the chat. Please try again.", error);
}

export async function deleteChat(id: string): Promise<void> {
  const { error } = await getSupabase().from("chats").delete().eq("id", id);
  if (error) fail("Could not delete that chat.", error);
}

export async function deleteAllChats(userId: string): Promise<void> {
  const { error } = await getSupabase().from("chats").delete().eq("user_id", userId);
  if (error) fail("Could not delete your history.", error);
}

export async function fetchMessages(chatId: string): Promise<Message[]> {
  const { data, error } = await getSupabase()
    .from("messages")
    .select("id, chat_id, role, content, kind, created_at")
    .eq("chat_id", chatId)
    .order("created_at", { ascending: true })
    .limit(500);
  if (error) fail("Could not load the messages.", error);
  return (data || []) as Message[];
}

export async function insertUserMessage(userId: string, chatId: string, content: string): Promise<Message> {
  const { data, error } = await getSupabase()
    .from("messages")
    .insert({ chat_id: chatId, user_id: userId, role: "user", content, kind: "normal" })
    .select("id, chat_id, role, content, kind, created_at")
    .single();
  if (error || !data) fail("Your message could not be saved. Please try again.", error);
  await getSupabase().from("chats").update({ updated_at: new Date().toISOString() }).eq("id", chatId);
  return data as Message;
}

export async function listMemories(): Promise<Memory[]> {
  const { data, error } = await getSupabase()
    .from("memories")
    .select("id, content, chat_id, created_at")
    .order("created_at", { ascending: false })
    .limit(200);
  if (error) fail("Could not load your memories.", error);
  return (data || []) as Memory[];
}

export async function deleteMemory(id: string): Promise<void> {
  const { error } = await getSupabase().from("memories").delete().eq("id", id);
  if (error) fail("Could not remove that memory.", error);
}

export async function deleteAllMemories(userId: string): Promise<void> {
  const { error } = await getSupabase().from("memories").delete().eq("user_id", userId);
  if (error) fail("Could not clear your memories.", error);
}

export async function saveFeedback(
  userId: string,
  chatId: string,
  helped: "not_really" | "a_little" | "yes",
  kind: "listened" | "helped_think" | "helped_act" | "just_chatted" | null,
  comment: string
): Promise<void> {
  const { error } = await getSupabase()
    .from("feedback")
    .upsert(
      { user_id: userId, chat_id: chatId, helped, kind, comment: comment.trim().slice(0, 500) || null },
      { onConflict: "user_id,chat_id" }
    );
  if (error) fail("Could not save your feedback.", error);
}

export async function requestReply(chatId: string): Promise<{ status: number; body: ChatApiResponse }> {
  const { data } = await getSupabase().auth.getSession();
  const token = data.session?.access_token;
  if (!token) return { status: 401, body: { error: "not_signed_in" } };
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 40000);
  try {
    const res = await fetch("/api/chat", {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${token}` },
      body: JSON.stringify({ chatId }),
      signal: ctrl.signal,
    });
    let body: ChatApiResponse = {};
    try {
      body = (await res.json()) as ChatApiResponse;
    } catch {
      body = { error: "bad_response" };
    }
    return { status: res.status, body };
  } catch {
    return { status: 0, body: { error: "network" } };
  } finally {
    clearTimeout(timer);
  }
}
