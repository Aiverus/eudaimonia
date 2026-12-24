export type SharedQuestStatus =
  | "pending"
  | "active"
  | "completed"
  | "expired"
  | "cancelled";

export interface SharedQuestRecord {
  id: string;
  invite_code: string;
  creator_id: string;
  partner_id: string | null;
  creator_name: string;
  partner_name: string | null;
  status: SharedQuestStatus;
  target_days: number;
  min_minutes: number;
  start_date: string | null; // YYYY-MM-DD
  end_date: string | null; // YYYY-MM-DD
  completed_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface SharedQuestLogRecord {
  id: string;
  shared_quest_id: string;
  user_id: string;
  log_date: string; // YYYY-MM-DD
  quest_title: string;
  minutes_focused: number;
  reflection_text: string;
  created_at: string;
}

export interface SharedQuestInvitePreview {
  id: string;
  invite_code: string;
  creator_name: string;
  partner_name: string | null;
  status: SharedQuestStatus;
  target_days: number;
  min_minutes: number;
  start_date: string | null;
  end_date: string | null;
  is_creator: boolean;
  is_partner: boolean;
  has_partner: boolean;
}

export interface SharedQuestDayHistory {
  log_date: string; // YYYY-MM-DD
  my_completed: boolean;
  partner_completed: boolean;
  mutual: boolean;
  my_quest_title: string | null;
  my_minutes: number | null;
  my_reflection: string | null;
  partner_quest_title: string | null;
  partner_minutes: number | null;
  partner_reflection: string | null;
}

export interface SharedQuestState {
  quest: SharedQuestRecord | null;
  is_creator: boolean;
  partner_name: string | null;
  mutual_days: number;
  today: string; // YYYY-MM-DD
  my_completed_today: boolean;
  my_today_log: SharedQuestLogRecord | null;
  partner_completed_today: boolean;
  partner_reflection: string | null;
  partner_quest_title: string | null;
  partner_minutes: number | null;
  history: SharedQuestDayHistory[];
}

export interface SubmitSharedQuestLogInput {
  sharedQuestId: string;
  logDate: string; // YYYY-MM-DD
  questTitle: string;
  minutesFocused: number;
  reflectionText: string;
}

export type SharedQuestResult<T> =
  | { ok: true; data: T }
  | { ok: false; error: string };
