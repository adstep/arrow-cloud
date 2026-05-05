import { SQSClient, SendMessageCommand } from '@aws-sdk/client-sqs';

export type DiscordNotifyMessage = {
  type: 'admin-event' | 'score-event' | 'system-alert' | 'user-event';
  content?: string; // optional so we can send embed-only messages
  channelId?: string;
  embeds?: Array<{
    title?: string;
    description?: string;
    url?: string;
    color?: number;
    fields?: { name: string; value: string; inline?: boolean }[];
  }>;
};

/**
 * Escape user-controlled text before embedding it in a Discord message body,
 * embed description, embed field, or as the visible portion of a markdown
 * link `[text](url)`. Without this, an attacker-controlled alias or pack name
 * can:
 *
 *   - hijack a markdown link (e.g. alias `Legit](https://evil.example)`),
 *   - inject formatting (`**`, `_`, `~~`, spoilers `||`),
 *   - trigger mass mentions (`@everyone`, `@here`),
 *   - or break out of an autolink (`<`, `>`).
 *
 * We escape every character that has any markdown / mention meaning; this is
 * stricter than strictly necessary but keeps the rule trivial to audit.
 */
export function escapeDiscordMarkdown(text: string): string {
  if (text === null || text === undefined) return '';
  // Order matters: backslash MUST be first so we don't double-escape ourselves.
  return String(text).replace(/[\\*_~`|<>[\]()@]/g, '\\$&');
}

const queueUrl = process.env.DISCORD_NOTIFY_QUEUE_URL;
const sqs = new SQSClient({});

export async function publishDiscordMessage(msg: DiscordNotifyMessage): Promise<void> {
  if (!queueUrl) {
    // No-op when not configured (e.g., local/dev environments)
    console.warn('DISCORD_NOTIFY_QUEUE_URL is not set; skipping Discord notify');
    return;
  }
  const body = JSON.stringify(msg);
  await sqs.send(
    new SendMessageCommand({
      QueueUrl: queueUrl,
      MessageBody: body,
    }),
  );
}
