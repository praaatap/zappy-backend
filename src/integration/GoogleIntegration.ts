import axios from "axios";
import { logger } from "../core/utils/logger";
import { db } from "../core/config/db";
import { integrations } from "../db/schema";
import { eq, and } from "drizzle-orm";

/**
 * Google Sheets Integration
 */
export class GoogleSheetsService {
  static async appendRow(
    userId: string,
    spreadsheetId: string,
    range: string,
    values: string[]
  ): Promise<any> {
    const integration = await this.getIntegration(userId);
    if (!integration?.accessToken) {
      throw new Error("Google integration not connected");
    }

    const response = await axios.post(
      `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/${range}:append`,
      {
        values: [values],
        majorDimension: "ROWS",
      },
      {
        headers: {
          Authorization: `Bearer ${integration.accessToken}`,
          "Content-Type": "application/json",
        },
        params: {
          valueInputOption: "USER_ENTERED",
        },
      }
    );

    logger.info(`[GoogleSheets] Appended row to ${spreadsheetId}`);
    return response.data;
  }

  static async readRange(
    userId: string,
    spreadsheetId: string,
    range: string
  ): Promise<any[][]> {
    const integration = await this.getIntegration(userId);
    if (!integration?.accessToken) {
      throw new Error("Google integration not connected");
    }

    const response = await axios.get(
      `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/${range}`,
      {
        headers: {
          Authorization: `Bearer ${integration.accessToken}`,
        },
      }
    );

    return response.data.values || [];
  }

  private static async getIntegration(userId: string) {
    const [integration] = await db
      .select()
      .from(integrations)
      .where(and(eq(integrations.userId, userId), eq(integrations.service, "google")))
      .limit(1);
    return integration;
  }
}

/**
 * Gmail Integration
 */
export class GmailService {
  static async sendEmail(
    userId: string,
    to: string,
    subject: string,
    body: string,
    options?: { cc?: string; bcc?: string; replyTo?: string }
  ): Promise<any> {
    const integration = await this.getIntegration(userId);
    if (!integration?.accessToken) {
      throw new Error("Google integration not connected");
    }

    // Create RFC 2822 compliant email
    const email = [
      `To: ${to}`,
      `Subject: ${subject}`,
      `From: me`,
      options?.cc ? `Cc: ${options.cc}` : "",
      options?.replyTo ? `Reply-To: ${options.replyTo}` : "",
      "Content-Type: text/html; charset=utf-8",
      "",
      body,
    ].join("\n");

    // Encode email to base64url
    const encodedMessage = Buffer.from(email)
      .toString("base64")
      .replace(/\+/g, "-")
      .replace(/\//g, "_")
      .replace(/=+$/, "");

    const response = await axios.post(
      "https://gmail.googleapis.com/gmail/v1/users/me/messages/send",
      { raw: encodedMessage },
      {
        headers: {
          Authorization: `Bearer ${integration.accessToken}`,
          "Content-Type": "application/json",
        },
      }
    );

    logger.info(`[Gmail] Sent email to ${to}`);
    return response.data;
  }

  static async watchInbox(
    userId: string,
    topicName: string,
    labelIds?: string[]
  ): Promise<any> {
    const integration = await this.getIntegration(userId);
    if (!integration?.accessToken) {
      throw new Error("Google integration not connected");
    }

    const response = await axios.post(
      "https://gmail.googleapis.com/gmail/v1/users/me/watch",
      {
        topicName,
        labelIds: labelIds || ["INBOX"],
      },
      {
        headers: {
          Authorization: `Bearer ${integration.accessToken}`,
          "Content-Type": "application/json",
        },
      }
    );

    logger.info(`[Gmail] Watch inbox configured for ${topicName}`);
    return response.data;
  }

  private static async getIntegration(userId: string) {
    const [integration] = await db
      .select()
      .from(integrations)
      .where(and(eq(integrations.userId, userId), eq(integrations.service, "google")))
      .limit(1);
    return integration;
  }
}

/**
 * Google Calendar Integration
 */
export class GoogleCalendarService {
  static async createEvent(
    userId: string,
    calendarId: string,
    event: {
      summary: string;
      description?: string;
      location?: string;
      start: { dateTime: string; timeZone?: string };
      end: { dateTime: string; timeZone?: string };
      attendees?: Array<{ email: string }>;
    }
  ): Promise<any> {
    const integration = await this.getIntegration(userId);
    if (!integration?.accessToken) {
      throw new Error("Google integration not connected");
    }

    const response = await axios.post(
      `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(calendarId)}/events`,
      {
        summary: event.summary,
        description: event.description || "",
        location: event.location,
        start: event.start,
        end: event.end,
        attendees: event.attendees || [],
      },
      {
        headers: {
          Authorization: `Bearer ${integration.accessToken}`,
          "Content-Type": "application/json",
        },
      }
    );

    logger.info(`[GoogleCalendar] Created event: ${event.summary}`);
    return response.data;
  }

  static async listEvents(
    userId: string,
    calendarId: string,
    options?: {
      timeMin?: string;
      timeMax?: string;
      maxResults?: number;
    }
  ): Promise<any[]> {
    const integration = await this.getIntegration(userId);
    if (!integration?.accessToken) {
      throw new Error("Google integration not connected");
    }

    const response = await axios.get(
      `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(calendarId)}/events`,
      {
        headers: {
          Authorization: `Bearer ${integration.accessToken}`,
        },
        params: {
          timeMin: options?.timeMin,
          timeMax: options?.timeMax,
          maxResults: options?.maxResults || 10,
          singleEvents: true,
          orderBy: "startTime",
        },
      }
    );

    return response.data.items || [];
  }

  private static async getIntegration(userId: string) {
    const [integration] = await db
      .select()
      .from(integrations)
      .where(and(eq(integrations.userId, userId), eq(integrations.service, "google")))
      .limit(1);
    return integration;
  }
}

/**
 * Google Drive Integration
 */
export class GoogleDriveService {
  static async uploadFile(
    userId: string,
    fileName: string,
    mimeType: string,
    content: Buffer | string,
    folderId?: string
  ): Promise<any> {
    const integration = await this.getIntegration(userId);
    if (!integration?.accessToken) {
      throw new Error("Google integration not connected");
    }

    // Upload file metadata
    const metadata = {
      name: fileName,
      parents: folderId ? [folderId] : [],
    };

    const form = new FormData();
    form.append(
      "metadata",
      new Blob([JSON.stringify(metadata)], { type: "application/json" })
    );
    form.append("file", new Blob([content], { type: mimeType }));

    const response = await axios.post(
      "https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart",
      form,
      {
        headers: {
          Authorization: `Bearer ${integration.accessToken}`,
          "Content-Type": "multipart/related; boundary=" + (form as any)._boundary,
        },
      }
    );

    logger.info(`[GoogleDrive] Uploaded file: ${fileName}`);
    return response.data;
  }

  static async listFiles(
    userId: string,
    options?: {
      q?: string;
      pageSize?: number;
      orderBy?: string;
    }
  ): Promise<any[]> {
    const integration = await this.getIntegration(userId);
    if (!integration?.accessToken) {
      throw new Error("Google integration not connected");
    }

    const response = await axios.get("https://www.googleapis.com/drive/v3/files", {
      headers: {
        Authorization: `Bearer ${integration.accessToken}`,
      },
      params: {
        q: options?.q,
        pageSize: options?.pageSize || 10,
        orderBy: options?.orderBy || "createdTime desc",
        fields: "files(id,name,mimeType,createdTime,modifiedTime,size)",
      },
    });

    return response.data.files || [];
  }

  private static async getIntegration(userId: string) {
    const [integration] = await db
      .select()
      .from(integrations)
      .where(and(eq(integrations.userId, userId), eq(integrations.service, "google")))
      .limit(1);
    return integration;
  }
}

// FormData polyfill for Node.js
const FormData = require("form-data");
