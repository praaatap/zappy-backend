import { config } from '../config/environment';
import { logger } from '../utils/logger';
import { Pinecone } from '@pinecone-database/pinecone';

export class VectorDBService {
  private pinecone: Pinecone | null = null;
  private indexName = 'zappy-workflows';

  constructor() {
    this.init();
  }

  private async init() {
    try {
      if (!config.VECTOR_DB_API_KEY && process.env.NODE_ENV !== 'test') {
        logger.warn('VECTOR_DB_API_KEY is not set. Vector DB operations will fail.');
        return;
      }
      this.pinecone = new Pinecone({
        apiKey: config.VECTOR_DB_API_KEY || 'dummy-key',
      });
      logger.info('🧠 Vector DB (Pinecone) Initialized successfully');
    } catch (error) {
      logger.error('Failed to initialize Vector DB (Pinecone)', error);
    }
  }

  async upsertEmbedding(id: string, vector: number[], metadata: any = {}) {
    if (!this.pinecone) throw new Error('Pinecone not initialized');
    logger.info(`Upserting embedding for id: ${id}`);
    const index = this.pinecone.index(this.indexName);
    await index.upsert([
      { id, values: vector, metadata },
    ]);
    return { success: true };
  }

  async searchSimilar(vector: number[], topK: number = 5) {
    if (!this.pinecone) throw new Error('Pinecone not initialized');
    logger.info(`Searching similar vectors for topK: ${topK}`);
    const index = this.pinecone.index(this.indexName);
    const results = await index.query({ vector, topK, includeMetadata: true });
    return results.matches || [];
  }

  async deleteEmbedding(id: string) {
    if (!this.pinecone) throw new Error('Pinecone not initialized');
    const index = this.pinecone.index(this.indexName);
    await index.deleteOne({ id });
    return { success: true };
  }
}

export const vectorDbService = new VectorDBService();
