import { logger } from '../../core/utils/logger';

export interface ActionPayload {
  config: Record<string, any>;
  inputData: Record<string, any>;
}

export class HttpAction {
  static id = 'http_request';

  async execute(payload: ActionPayload): Promise<any> {
    logger.info(`Executing HTTP action for URL: ${payload.config.url}`);
    
    try {
      const { url, method = 'GET', headers = {} } = payload.config;
      
      const requestOptions: RequestInit = {
        method,
        headers: {
          'Content-Type': 'application/json',
          ...headers,
        },
      };

      if (method !== 'GET' && method !== 'HEAD' && payload.inputData) {
        requestOptions.body = JSON.stringify(payload.inputData);
      }

      const response = await fetch(url, requestOptions);
      
      let data;
      const contentType = response.headers.get('content-type');
      if (contentType && contentType.includes('application/json')) {
        data = await response.json();
      } else {
        data = await response.text();
      }

      return { success: response.ok, response: data, status: response.status };
    } catch (error: any) {
      logger.error('HTTP action failed', { error: error.message });
      throw new Error(`HTTP Request failed: ${error.message}`);
    }
  }
}
