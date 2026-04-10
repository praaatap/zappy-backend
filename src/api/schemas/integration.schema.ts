import { z } from "zod";

export const SlackConnectSchema = z.object({
  accessToken: z.string().min(1, "Slack access token required"),
  teamId: z.string().min(1, "Team ID required"),
  teamName: z.string().optional(),
  botUserId: z.string().optional(),
  webhookUrl: z.string().url("Must be a valid URL").optional(),
});

export const DiscordConnectSchema = z.object({
  webhookUrl: z.string().url("Must be a valid Discord webhook URL"),
  channelName: z.string().optional(),
});

export const EmailConnectSchema = z.object({
  resendApiKey: z.string().min(1, "Resend API key required"),
  fromEmail: z.string().email("Must be a valid email"),
  fromName: z.string().optional().default("Zappy"),
});

export const GitHubConnectSchema = z.object({
  accessToken: z.string().min(1, "GitHub access token required"),
  username: z.string().min(1, "GitHub username required"),
  scope: z.string().optional(),
});

export const HttpActionSchema = z.object({
  url: z.string().url("Must be a valid URL"),
  method: z.enum(["GET", "POST", "PUT", "PATCH", "DELETE"]).default("POST"),
  headers: z.record(z.string()).optional().default({}),
  body: z.string().optional(),
});

export type SlackConnectInput = z.infer<typeof SlackConnectSchema>;
export type DiscordConnectInput = z.infer<typeof DiscordConnectSchema>;
export type EmailConnectInput = z.infer<typeof EmailConnectSchema>;
export type GitHubConnectInput = z.infer<typeof GitHubConnectSchema>;
