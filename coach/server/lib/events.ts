// The only analytics events the server keeps. Anything else the phone sends is dropped.
export const EVENT_NAMES = [
  "app_open", "welcome_view", "signup_view", "signup_done", "login_done",
  "setup_step", "setup_done", "paywall_view", "purchase_start", "purchase_done", "purchase_cancel", "purchase_fail", "restore_done", "redeem_open", "redeem_done",
  "meal_logged", "ideas_used", "feedback_sent", "source_picked",
  "paywall_free", "pro_tap", "reset_request", "reset_done", "week_shared",
] as const;
