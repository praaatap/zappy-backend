import { logger } from '../core/utils/logger';

export class SlackIntegration {
  static id = 'slack';

  async authenticate(oauthToken: string) {
    logger.info('Authenticating Slack Integration OAuth');
    try {
      const response = await fetch('https://slack.com/api/auth.test', {
        headers: {
          'Authorization': `Bearer ${oauthToken}`,
          'Content-Type': 'application/json'
        }
      });
      const data = await response.json();
      if (!data.ok) {
        throw new Error(`Slack auth failed: ${data.error}`);
      }
      return { success: true, workspace: data.team, teamId: data.team_id, userId: data.user_id };
    } catch (error: any) {
      logger.error('Slack auth error', { error: error.message });
      throw error;
    }
  }

  async getChannels(token: string) {
    try {
      const response = await fetch('https://slack.com/api/conversations.list?types=public_channel,private_channel', {
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        }
      });
      const data = await response.json();
      if (!data.ok) {
        throw new Error(`Failed to fetch Slack channels: ${data.error}`);
      }
      return data.channels.map((c: any) => ({
        id: c.id,
        name: c.name
      }));
    } catch (error: any) {
      logger.error('Slack getChannels error', { error: error.message });
      throw error;
    }
  }
}
