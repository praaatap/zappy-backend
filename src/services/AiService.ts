import { GoogleGenerativeAI } from "@google/generative-ai";
import { logger } from "../core/utils/logger";
import { InternalServerError } from "../core/utils/AppError";

const genAI = new GoogleGenerativeAI(process.env.GOOGLE_GENERATIVE_AI_API_KEY || "");

export class AiService {
  /**
   * Generates a structural Zap JSON from a natural language prompt.
   * "When I get a new email, send it to Slack" -> { trigger: { type: 'email' }, actions: [{ type: 'slack' }] }
   */
  static async generateWorkflow(prompt: string) {
    if (!process.env.GOOGLE_GENERATIVE_AI_API_KEY) {
      logger.warn("AI Generation attempted but GOOGLE_GENERATIVE_AI_API_KEY is missing.");
      throw new InternalServerError("AI generation is currently disabled. Please configure your API key.");
    }

    try {
      const model = genAI.getGenerativeModel({ model: "gemini-1.5-flash" });

      const systemPrompt = `
        You are a workflow automation architect for Zappy (a Zapier-like platform).
        Translate user requests into a valid JSON structure for a Zap.
        
        Rules:
        1. Always return a valid JSON object.
        2. Format: { "name": string, "description": string, "trigger": { "type": string }, "actions": [ { "type": string } ] }
        3. Supported Trigger Types: 'webhook', 'schedule', 'email', 'form', 'github'.
        4. Supported Action Types: 'slack', 'discord', 'email', 'sms', 'google-sheets', 'notion'.
        5. If a tool isn't supported, use the closest match or 'webhook'.
        6. Do not include any text outside the JSON.
        
        Example Input: "When a new lead arrives in my form, send a slack message and an email"
        Example Output: { "name": "Form Lead Alert", "description": "Triggered by a new form submission, notifies via Slack and Email.", "trigger": { "type": "form" }, "actions": [ { "type": "slack" }, { "type": "email" } ] }
      `;

      const result = await model.generateContent([systemPrompt, `User Request: "${prompt}"`]);
      const response = await result.response;
      const text = response.text();

      // Clean the response (sometimes Gemini adds Markdown triple backticks)
      const jsonStr = text.replace(/```json|```/g, "").trim();
      const parsed = JSON.parse(jsonStr);
      
      logger.info(`AI Workflow generated for prompt: "${prompt.substring(0, 30)}..."`);
      return parsed;
    } catch (error: any) {
      logger.error("AI Generation failed", { error: error.message });
      throw new InternalServerError("Failed to interpret automation prompt.");
    }
  }
}
