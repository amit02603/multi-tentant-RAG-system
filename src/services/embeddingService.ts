import { pipeline, env } from '@xenova/transformers';
import { logger } from '../utils/logger';
import dns from 'dns';

// Fix Node.js 18+ native fetch IPv6 DNS resolution bug (causes 'fetch failed')
dns.setDefaultResultOrder('ipv4first');

// Disable local models checking since we'll fetch from HF Hub
env.allowLocalModels = false;
env.useBrowserCache = false;

// We use a singleton pattern for the pipeline to avoid re-loading the model
class PipelineSingleton {
  static task = 'feature-extraction';
  // Use a 768-d model to match the PostgreSQL vector dimension
  static model = 'Xenova/all-mpnet-base-v2';
  static instance: any = null;

  static async getInstance(progress_callback?: any) {
    if (this.instance === null) {
      logger.info('Loading local embedding model (first run will download ~400MB)...');
      this.instance = await pipeline('feature-extraction', this.model, { progress_callback });
      logger.info('Local embedding model loaded successfully.');
    }
    return this.instance;
  }
}

export async function embedText(text: string): Promise<number[]> {
  try {
    const embedder = await PipelineSingleton.getInstance();
    
    // Generate embeddings
    const output = await embedder(text, { pooling: 'mean', normalize: true });
    
    // output.data is a Float32Array containing the 768 dimensions
    const values = Array.from(output.data) as number[];
    
    if (!values?.length || typeof values[0] !== 'number') {
      throw new Error('Embedding API returned empty or invalid result');
    }

    return values;
  } catch (error: any) {
    logger.error('Failed to generate local embedding', { error: error.message });
    throw error;
  }
}

// Processes the chunks
export async function embedBatch(texts: string[]): Promise<number[][]> {
  const embeddings: number[][] = [];

  logger.info(`Embedding ${texts.length} chunks locally...`);

  // We process these sequentially to avoid memory spikes
  for (let i = 0; i < texts.length; i++) {
    try {
      embeddings.push(await embedText(texts[i]));
    } catch (err) {
      logger.error(`Failed to embed chunk ${i}`, { error: (err as Error).message });
      throw err;
    }
  }

  logger.info(`Embedded ${embeddings.length} chunks successfully`);
  return embeddings;
}
