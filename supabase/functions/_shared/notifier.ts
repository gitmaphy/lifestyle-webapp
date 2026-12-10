/**
 * Email/SMS delivery: interface only (session 015). The provider and budget are still open
 * (ISS-008), so nothing is sent yet. A future Edge Function reads new rows from
 * `public.notifications` (ids only), builds the text server-side and hands it to a Notifier.
 *
 * Rules for any implementation (CLAUDE.md §7.2):
 * - The preview line (SMS, email subject, push preview) never holds names, phone numbers,
 *   emails, prices or payment details.
 * - Contact details are looked up at send time and never logged.
 * - Sending is idempotent per notification id (providers retry).
 */
export type Channel = 'email' | 'sms'

export type OutgoingMessage = {
  /** `public.notifications.id`, used as the idempotency key. */
  notificationId: string
  channel: Channel
  /** Address or phone number, resolved at send time. Never log it. */
  to: string
  /** Subject or SMS text. No personal data. */
  preview: string
  /** Full email body (email only). */
  body?: string
}

export type SendResult = { ok: true; providerId: string } | { ok: false; retryable: boolean }

export type Notifier = {
  send: (message: OutgoingMessage) => Promise<SendResult>
}

/** Default until a provider is chosen: accepts and drops every message. */
export const noopNotifier: Notifier = {
  send: (message) => Promise.resolve({ ok: true, providerId: `noop:${message.notificationId}` }),
}
