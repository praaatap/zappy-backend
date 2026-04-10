import { Router, Request, Response } from "express";
import { db } from "../../core/config/db";
import { integrations } from "../../db/schema";
import { authMiddleware } from "../middlewares/auth";
import { asyncHandler, logger } from "../middlewares/errorHandler";
import { eq, and } from "drizzle-orm";
import { v4 as uuidv4 } from "uuid";
import axios from "axios";
import { config } from "../../core/config/environment";

const router = Router();

// ─── Helper: upsert integration ───────
async function upsertIntegration(
  userId: string,
  service: string,
  data: {
    accessToken?: string;
    refreshToken?: string;
    expiresAt?: Date;
    metadata?: Record<string, any>;
  }
): Promise<void> {
  const [existing] = await db
    .select({ id: integrations.id })
    .from(integrations)
    .where(and(eq(integrations.userId, userId), eq(integrations.service, service)))
    .limit(1);

  if (existing) {
    await db
      .update(integrations)
      .set({ ...data, isActive: true, updatedAt: new Date() })
      .where(eq(integrations.id, existing.id));
  } else {
    await db.insert(integrations).values({
      id: uuidv4(),
      userId,
      service,
      ...data,
      isActive: true,
      connectedAt: new Date(),
      updatedAt: new Date(),
    });
  }
}

// ─────────────────────────────────────────────
// GET /api/v1/integrations
// ─────────────────────────────────────────────
router.get(
  "/",
  authMiddleware,
  asyncHandler(async (req: Request, res: Response) => {
    const userId = (req as any).userId;

    const userIntegrations = await db.query.integrations.findMany({
      where: and(eq(integrations.userId, userId), eq(integrations.isActive, true)),
    });

    const safeIntegrations = userIntegrations.map((i) => ({
      id: i.id,
      service: i.service,
      isActive: i.isActive,
      metadata: i.metadata,
      connectedAt: i.connectedAt,
    }));

    res.json({ integrations: safeIntegrations });
  })
);

// ─────────────────────────────────────────────
// POST /api/v1/integrations/slack/connect
// ─────────────────────────────────────────────
router.post(
  "/slack/connect",
  authMiddleware,
  asyncHandler(async (req: Request, res: Response) => {
    const userId = (req as any).userId;
    const { accessToken, teamId, teamName, botUserId, webhookUrl } = req.body;

    await upsertIntegration(userId, "slack", {
      accessToken,
      metadata: { teamId, teamName: teamName || "", botUserId: botUserId || "", webhookUrl: webhookUrl || "" },
    });

    logger.info(`Slack integration connected for user: ${userId}`);
    res.json({ message: "Slack connected successfully", service: "slack" });
  })
);

// ─────────────────────────────────────────────
// GET /api/v1/integrations/slack/oauth/callback
// ─────────────────────────────────────────────
router.get(
  "/slack/oauth/callback",
  asyncHandler(async (req: Request, res: Response) => {
    const { code, state } = req.query;

    if (!code) {
      return res.status(400).json({ error: "Missing authorization code" });
    }

    // Exchange code for access token
    const tokenResponse = await axios.post("https://slack.com/api/oauth.v2.access", null, {
      params: {
        client_id: config.SLACK_CLIENT_ID,
        client_secret: config.SLACK_CLIENT_SECRET,
        code,
        redirect_uri: `${config.BASE_URL}/api/v1/integrations/slack/oauth/callback`,
      },
    });

    const { ok, access_token, team, bot_user_id, error } = tokenResponse.data;

    if (!ok) {
      return res.status(400).json({ error: `Slack OAuth failed: ${error}` });
    }

    // Store in session or redirect to frontend with token
    res.json({
      message: "Slack connected successfully",
      accessToken: access_token,
      teamId: team?.id,
      teamName: team?.name,
      botUserId: bot_user_id,
    });
  })
);

// ─────────────────────────────────────────────
// POST /api/v1/integrations/discord/connect
// ─────────────────────────────────────────────
router.post(
  "/discord/connect",
  authMiddleware,
  asyncHandler(async (req: Request, res: Response) => {
    const userId = (req as any).userId;
    const { webhookUrl, channelName } = req.body;

    try {
      await axios.post(webhookUrl, {
        content: "✅ Zappy connected! This channel is now linked.",
      }, { timeout: 8000 });
    } catch {
      return res.status(400).json({ error: "Could not validate Discord webhook URL." });
    }

    await upsertIntegration(userId, "discord", {
      metadata: { webhookUrl, channelName: channelName || "" },
    });

    logger.info(`Discord integration connected for user: ${userId}`);
    res.json({ message: "Discord connected successfully", service: "discord" });
  })
);

// ─────────────────────────────────────────────
// POST /api/v1/integrations/email/connect
// ─────────────────────────────────────────────
router.post(
  "/email/connect",
  authMiddleware,
  asyncHandler(async (req: Request, res: Response) => {
    const userId = (req as any).userId;
    const { resendApiKey, fromEmail, fromName } = req.body;

    try {
      const response = await axios.get("https://api.resend.com/domains", {
        headers: { Authorization: `Bearer ${resendApiKey}` },
        timeout: 8000,
      });
      if (response.status !== 200) throw new Error("Bad response");
    } catch {
      return res.status(400).json({ error: "Invalid Resend API key." });
    }

    await upsertIntegration(userId, "email", {
      accessToken: resendApiKey,
      metadata: { fromEmail, fromName: fromName || "Zappy" },
    });

    logger.info(`Email integration connected for user: ${userId}`);
    res.json({ message: "Email (Resend) connected successfully", service: "email" });
  })
);

// ─────────────────────────────────────────────
// POST /api/v1/integrations/github/connect
// ─────────────────────────────────────────────
router.post(
  "/github/connect",
  authMiddleware,
  asyncHandler(async (req: Request, res: Response) => {
    const userId = (req as any).userId;
    const { accessToken, username } = req.body;

    try {
      const response = await axios.get("https://api.github.com/user", {
        headers: { Authorization: `token ${accessToken}` },
        timeout: 8000,
      });
      if (response.status !== 200) throw new Error("Invalid token");
    } catch {
      return res.status(400).json({ error: "Invalid GitHub access token." });
    }

    await upsertIntegration(userId, "github", {
      accessToken,
      metadata: { username },
    });

    logger.info(`GitHub integration connected for user: ${userId}`);
    res.json({ message: "GitHub connected successfully", service: "github" });
  })
);

// ─────────────────────────────────────────────
// GET /api/v1/integrations/github/oauth/callback
// ─────────────────────────────────────────────
router.get(
  "/github/oauth/callback",
  asyncHandler(async (req: Request, res: Response) => {
    const { code, state } = req.query;

    if (!code) {
      return res.status(400).json({ error: "Missing authorization code" });
    }

    const tokenResponse = await axios.post(
      `https://github.com/login/oauth/access_token`,
      {
        client_id: config.GITHUB_CLIENT_ID,
        client_secret: config.GITHUB_CLIENT_SECRET,
        code,
        redirect_uri: `${config.BASE_URL}/api/v1/integrations/github/oauth/callback`,
      },
      { headers: { Accept: "application/json" } }
    );

    const { access_token } = tokenResponse.data;

    const userResponse = await axios.get("https://api.github.com/user", {
      headers: { Authorization: `token ${access_token}` },
    });

    res.json({
      message: "GitHub connected successfully",
      accessToken: access_token,
      username: userResponse.data.login,
    });
  })
);

// ─────────────────────────────────────────────
// POST /api/v1/integrations/google/connect
// ─────────────────────────────────────────────
router.post(
  "/google/connect",
  authMiddleware,
  asyncHandler(async (req: Request, res: Response) => {
    const userId = (req as any).userId;
    const { accessToken, refreshToken, expiresAt, email, scope } = req.body;

    await upsertIntegration(userId, "google", {
      accessToken,
      refreshToken,
      expiresAt: expiresAt ? new Date(expiresAt) : undefined,
      metadata: { email, scope },
    });

    logger.info(`Google integration connected for user: ${userId}`);
    res.json({ message: "Google connected successfully", service: "google" });
  })
);

// ─────────────────────────────────────────────
// GET /api/v1/integrations/google/oauth/callback
// ─────────────────────────────────────────────
router.get(
  "/google/oauth/callback",
  asyncHandler(async (req: Request, res: Response) => {
    const { code, state } = req.query;

    if (!code) {
      return res.status(400).json({ error: "Missing authorization code" });
    }

    const tokenResponse = await axios.post("https://oauth2.googleapis.com/token", {
      client_id: config.GOOGLE_CLIENT_ID,
      client_secret: config.GOOGLE_CLIENT_SECRET,
      code,
      redirect_uri: `${config.BASE_URL}/api/v1/integrations/google/oauth/callback`,
      grant_type: "authorization_code",
    });

    const { access_token, refresh_token, expires_in, scope } = tokenResponse.data;

    // Get user email
    const userInfo = await axios.get("https://www.googleapis.com/oauth2/v2/userinfo", {
      headers: { Authorization: `Bearer ${access_token}` },
    });

    const expiresAt = new Date(Date.now() + expires_in * 1000);

    res.json({
      message: "Google connected successfully",
      accessToken: access_token,
      refreshToken: refresh_token,
      expiresAt,
      email: userInfo.data.email,
      scope,
    });
  })
);

// ─────────────────────────────────────────────
// POST /api/v1/integrations/notion/connect
// ─────────────────────────────────────────────
router.post(
  "/notion/connect",
  authMiddleware,
  asyncHandler(async (req: Request, res: Response) => {
    const userId = (req as any).userId;
    const { accessToken, workspaceName, workspaceIcon } = req.body;

    await upsertIntegration(userId, "notion", {
      accessToken,
      metadata: { workspaceName, workspaceIcon },
    });

    logger.info(`Notion integration connected for user: ${userId}`);
    res.json({ message: "Notion connected successfully", service: "notion" });
  })
);

// ─────────────────────────────────────────────
// POST /api/v1/integrations/trello/connect
// ─────────────────────────────────────────────
router.post(
  "/trello/connect",
  authMiddleware,
  asyncHandler(async (req: Request, res: Response) => {
    const userId = (req as any).userId;
    const { accessToken, tokenSecret, username } = req.body;

    await upsertIntegration(userId, "trello", {
      accessToken,
      metadata: { tokenSecret, username },
    });

    logger.info(`Trello integration connected for user: ${userId}`);
    res.json({ message: "Trello connected successfully", service: "trello" });
  })
);

// ─────────────────────────────────────────────
// POST /api/v1/integrations/jira/connect
// ─────────────────────────────────────────────
router.post(
  "/jira/connect",
  authMiddleware,
  asyncHandler(async (req: Request, res: Response) => {
    const userId = (req as any).userId;
    const { email, apiToken, domain } = req.body;

    // Validate by fetching user info
    try {
      await axios.get(`https://${domain}/rest/api/3/myself`, {
        auth: { username: email, password: apiToken },
        timeout: 8000,
      });
    } catch {
      return res.status(400).json({ error: "Invalid Jira credentials." });
    }

    await upsertIntegration(userId, "jira", {
      accessToken: apiToken,
      metadata: { email, domain },
    });

    logger.info(`Jira integration connected for user: ${userId}`);
    res.json({ message: "Jira connected successfully", service: "jira" });
  })
);

// ─────────────────────────────────────────────
// DELETE /api/v1/integrations/:service — Soft disconnect
// ─────────────────────────────────────────────
router.delete(
  "/:service",
  authMiddleware,
  asyncHandler(async (req: Request, res: Response) => {
    const userId = (req as any).userId;
    const service = req.params["service"] as string;

    const allowed = ["slack", "discord", "email", "github", "google", "notion", "trello", "jira"];
    if (!allowed.includes(service)) {
      return res.status(400).json({ error: `Unknown service: ${service}` });
    }

    const [existing] = await db
      .select()
      .from(integrations)
      .where(and(eq(integrations.userId, userId), eq(integrations.service, service)))
      .limit(1);

    if (!existing) {
      return res.status(404).json({ error: `${service} integration not found` });
    }

    await db
      .update(integrations)
      .set({ isActive: false, updatedAt: new Date() })
      .where(eq(integrations.id, existing.id));

    logger.info(`Integration disconnected: ${service} for user: ${userId}`);
    res.json({ message: `${service} disconnected successfully` });
  })
);

export default router;
