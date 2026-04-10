import Groq from "groq-sdk";
import { GoogleGenerativeAI } from "@google/generative-ai";
import OpenAI from "openai";
import { config } from "../config/environment";
import { logger } from "../utils/logger";
import { db } from "../config/db";
import { zapRuns, zaps } from "../../db/schema";
import { eq } from "drizzle-orm";

/**
 * ─────────────────────────────────────────────────────────────────────────────
 * AI Service — Multi-Provider AI Orchestrator
 * Supports Groq, Google Gemini, and OpenAI with automatic fallback.
 * ─────────────────────────────────────────────────────────────────────────────
 */
export class AiService {
  private groqClient: Groq;
  private geminiClient: ReturnType<GoogleGenerativeAI["getGenerativeModel"]>;
  private openaiClient: OpenAI;

  constructor() {
    // Initialize Groq
    this.groqClient = new Groq({
      apiKey: config.GROQ_API_KEY || "dummy",
    });

    // Initialize Google Gemini
    const genAI = new GoogleGenerativeAI(config.GOOGLE_GENERATIVE_AI_API_KEY || "");
    this.geminiClient = genAI.getGenerativeModel({ model: "gemini-1.5-flash" });

    // Initialize OpenAI
    this.openaiClient = new OpenAI({
      apiKey: config.OPENAI_API_KEY || "dummy",
    });
  }

  /**
   * Chat completion with multi-provider fallback
   */
  async chat(params: {
    prompt: string;
    model?: string;
    systemMessage?: string;
    temperature?: number;
    maxTokens?: number;
    traceId?: string;
  }): Promise<string> {
    const {
      prompt,
      model = "llama3-70b-8192",
      systemMessage = "You are a professional automation engine.",
      temperature = 0.7,
      maxTokens = 1024,
      traceId,
    } = params;

    const primaryProvider = config.AI_PRIMARY_PROVIDER || "groq";

    // Try primary provider
    try {
      if (primaryProvider === "groq") {
        return await this.groqChat({ prompt, model, systemMessage, temperature, maxTokens, traceId });
      } else if (primaryProvider === "gemini") {
        return await this.geminiChat({ prompt, systemMessage, temperature, maxTokens, traceId });
      } else if (primaryProvider === "openai") {
        return await this.openaiChat({ prompt, model, systemMessage, temperature, maxTokens, traceId });
      }
    } catch (error: any) {
      logger.warn(`[AiService] ${primaryProvider} failed, trying fallback`, { 
        traceId, 
        error: error.message 
      });
      
      if (config.AI_FALLBACK_ENABLED) {
        return await this.fallbackChat({ prompt, model, systemMessage, temperature, maxTokens, traceId });
      }
      throw error;
    }

    throw new Error("No AI provider available");
  }

  private async groqChat(params: {
    prompt: string;
    model?: string;
    systemMessage?: string;
    temperature?: number;
    maxTokens?: number;
    traceId?: string;
  }): Promise<string> {
    const { prompt, model = "llama3-70b-8192", systemMessage, temperature, maxTokens, traceId } = params;
    
    logger.info(`[AiService] Groq Inference [${model}]`, { traceId });

    const response = await this.groqClient.chat.completions.create({
      model,
      messages: [
        { role: "system", content: systemMessage || "You are a helpful assistant." },
        { role: "user", content: prompt },
      ],
      temperature,
      max_tokens: maxTokens,
    });

    return response.choices[0]?.message?.content || "";
  }

  private async geminiChat(params: {
    prompt: string;
    systemMessage?: string;
    temperature?: number;
    maxTokens?: number;
    traceId?: string;
  }): Promise<string> {
    const { prompt, systemMessage, temperature = 0.7, maxTokens = 1024, traceId } = params;
    
    logger.info(`[AiService] Gemini Inference`, { traceId });

    const result = await this.geminiClient.generateContent({
      contents: [
        {
          role: "user",
          parts: [{ text: `${systemMessage || ""}\n\n${prompt}` }],
        },
      ],
      generationConfig: {
        temperature,
        maxOutputTokens: maxTokens,
      },
    });

    return result.response.text();
  }

  private async openaiChat(params: {
    prompt: string;
    model?: string;
    systemMessage?: string;
    temperature?: number;
    maxTokens?: number;
    traceId?: string;
  }): Promise<string> {
    const { prompt, model = "gpt-4", systemMessage, temperature, maxTokens, traceId } = params;
    
    logger.info(`[AiService] OpenAI Inference [${model}]`, { traceId });

    const response = await this.openaiClient.chat.completions.create({
      model,
      messages: [
        { role: "system", content: systemMessage || "You are a helpful assistant." },
        { role: "user", content: prompt },
      ],
      temperature,
      max_tokens: maxTokens,
    });

    return response.choices[0]?.message?.content || "";
  }

  private async fallbackChat(params: {
    prompt: string;
    model?: string;
    systemMessage?: string;
    temperature?: number;
    maxTokens?: number;
    traceId?: string;
  }): Promise<string> {
    const providers = ["groq", "gemini", "openai"].filter(
      (p) => p !== config.AI_PRIMARY_PROVIDER
    );

    for (const provider of providers) {
      try {
        logger.info(`[AiService] Trying fallback: ${provider}`, { traceId: params.traceId });
        
        if (provider === "groq") {
          return await this.groqChat(params);
        } else if (provider === "gemini") {
          return await this.geminiChat(params);
        } else if (provider === "openai") {
          return await this.openaiChat(params);
        }
      } catch (error: any) {
        logger.warn(`[AiService] Fallback ${provider} failed`, { error: error.message });
        continue;
      }
    }

    throw new Error("All AI providers failed");
  }

  /**
   * Generate workflow JSON from natural language prompt
   */
  async generateWorkflowJSON(prompt: string): Promise<any> {
    logger.info("[AiService] Generating workflow from prompt", { prompt });

    const systemPrompt = `
      You are the Zappy AI Workflow Architect.
      Create a Zapier-style workflow in JSON format based on the user's request.

      Triggers: [webhook, schedule, polling, github, slack, manual]
      Actions: [slack, discord, email, http, delay, condition, filter, transform, log, set_variable, ai, code, storage, loop, subzap, google-sheets, gmail, notion, jira, trello]

      Rules:
      1. Use double curly braces for variables (e.g., {{payload.field}}).
      2. Return ONLY valid JSON. No markdown backticks.
      3. Logic must be sophisticated. Use filters or conditions where appropriate.
      4. Include error handling suggestions.
    `;

    const response = await this.chat({
      prompt,
      systemMessage: systemPrompt,
      temperature: 0.2,
    });

    try {
      const cleaned = response.substring(response.indexOf("{"), response.lastIndexOf("}") + 1);
      return JSON.parse(cleaned);
    } catch (err) {
      logger.error("[AiService] Failed to parse generated JSON", { response });
      throw new Error("AI generated an invalid workflow structure.");
    }
  }

  /**
   * AI Debugging - Analyze failed execution and suggest fixes
   */
  async debugFailedExecution(runId: string): Promise<{
    analysis: string;
    suggestions: string[];
    rootCause: string;
  }> {
    logger.info(`[AiService] Debugging failed run: ${runId}`);

    const [run] = await db
      .select()
      .from(zapRuns)
      .where(eq(zapRuns.id, runId))
      .limit(1);

    if (!run) {
      throw new Error("Execution not found");
    }

    if (run.status !== "failed") {
      throw new Error("This run did not fail");
    }

    const [zap] = await db
      .select()
      .from(zaps)
      .where(eq(zaps.id, run.zapId))
      .limit(1);

    const debugPrompt = `
      A workflow execution failed.
      
      Workflow: ${zap?.name || "Unknown"}
      Error: ${run.errorMessage || "Unknown error"}
      Action Results: ${JSON.stringify(run.actionResults, null, 2)}
      
      Analyze the error and provide:
      1. Root cause analysis
      2. Specific suggestions to fix
      3. Best practices to prevent this in future
      
      Format as JSON with keys: rootCause, suggestions (array), bestPractices
    `;

    const response = await this.chat({
      prompt: debugPrompt,
      systemMessage: "You are an expert debugging assistant for workflow automation.",
      temperature: 0.3,
    });

    try {
      const cleaned = response.substring(response.indexOf("{"), response.lastIndexOf("}") + 1);
      const parsed = JSON.parse(cleaned);
      
      return {
        analysis: response,
        suggestions: parsed.suggestions || [],
        rootCause: parsed.rootCause || "Unknown",
      };
    } catch {
      return {
        analysis: response,
        suggestions: [response],
        rootCause: run.errorMessage || "Unknown",
      };
    }
  }

  /**
   * AI Workflow Optimization
   */
  async optimizeWorkflow(zapId: string): Promise<{
    suggestions: string[];
    optimizedStructure?: any;
  }> {
    logger.info(`[AiService] Optimizing workflow: ${zapId}`);

    const zap = await db.query.zaps.findFirst({
      where: eq(zaps.id, zapId),
      with: {
        trigger: true,
        actions: { orderBy: (a, { asc }) => [asc(a.sortingOrder)] },
      },
    });

    if (!zap) {
      throw new Error("Workflow not found");
    }

    const optimizePrompt = `
      Analyze this workflow and suggest optimizations:
      
      Name: ${zap.name}
      Trigger: ${zap.trigger?.type}
      Actions: ${JSON.stringify(zap.actions, null, 2)}
      Total Runs: ${zap.totalRuns}
      Success Rate: ${zap.totalRuns > 0 ? ((zap.successRuns / zap.totalRuns) * 100).toFixed(1) : 0}%
      
      Suggest:
      1. Performance improvements
      2. Error handling enhancements
      3. Cost optimization (fewer API calls, better batching)
      4. Reliability improvements
      
      Return JSON with keys: suggestions (array), optimizedActions (optional)
    `;

    const response = await this.chat({
      prompt: optimizePrompt,
      systemMessage: "You are a workflow optimization expert.",
      temperature: 0.3,
    });

    try {
      const cleaned = response.substring(response.indexOf("{"), response.lastIndexOf("}") + 1);
      const parsed = JSON.parse(cleaned);
      
      return {
        suggestions: parsed.suggestions || [],
        optimizedStructure: parsed.optimizedActions || null,
      };
    } catch {
      return {
        suggestions: [response],
      };
    }
  }

  /**
   * AI Test Payload Generation
   */
  async generateTestPayload(zapId: string): Promise<Record<string, any>> {
    logger.info(`[AiService] Generating test payload for: ${zapId}`);

    const zap = await db.query.zaps.findFirst({
      where: eq(zaps.id, zapId),
      with: {
        trigger: true,
        actions: { orderBy: (a, { asc }) => [asc(a.sortingOrder)] },
      },
    });

    if (!zap) {
      throw new Error("Workflow not found");
    }

    const prompt = `
      Generate a realistic test payload for this workflow:
      
      Trigger Type: ${zap.trigger?.type}
      Actions: ${zap.actions.map((a) => a.type).join(", ")}
      Description: ${zap.description || zap.name}
      
      Return ONLY a JSON payload that would be realistic for this trigger.
    `;

    const response = await this.chat({
      prompt,
      systemMessage: "You are an expert at generating realistic test data.",
      temperature: 0.5,
    });

    try {
      const cleaned = response.substring(response.indexOf("{"), response.lastIndexOf("}") + 1);
      return JSON.parse(cleaned);
    } catch {
      return {
        test: true,
        timestamp: new Date().toISOString(),
        message: "AI-generated test payload failed, using fallback",
      };
    }
  }

  /**
   * Semantic Template Search (Vector DB integration)
   */
  async searchTemplates(query: string, limit: number = 5): Promise<any[]> {
    logger.info(`[AiService] Semantic search: "${query}"`);

    // TODO: Generate embedding for query using OpenAI or similar
    // For now, fallback to text search
    // This would use Pinecone vector DB once embeddings are generated

    return [];
  }
}

export const aiService = new AiService();
