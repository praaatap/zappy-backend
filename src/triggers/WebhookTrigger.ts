import { logger } from '../../core/utils/logger';

export class WebhookTrigger {
  static id = 'webhook';

  async register(zapId: string, url: string) {
    logger.info(`Registered webhook trigger for Zap: ${zapId} at ${url}`);
    return { success: true, webhookUrl: url };
  }
  
  async handleEvent(payload: any) {
    // Basic event mapping
    return payload;
  }
}
