import dotenv from 'dotenv';

dotenv.config();

function required(key: string): string {
  const val = process.env[key];
  if (!val) throw new Error(`Missing required env var: ${key}`);
  return val;
}

export const config = {
  port: parseInt(process.env.PORT || '3000'),
  nodeEnv: process.env.NODE_ENV || 'development',

  db: {
    host: process.env.DB_HOST || 'localhost',
    port: parseInt(process.env.DB_PORT || '5432'),
    database: process.env.DB_NAME || 'rag_db',
    user: process.env.DB_USER || 'postgres',
    password: required('DB_PASSWORD'),
  },

  groq: {
    apiKey: required('GROQ_API_KEY'),
    chatModel: process.env.GROQ_CHAT_MODEL || 'llama-3.1-8b-instant',
  },

  huggingface: {
    apiKey: required('HUGGINGFACE_API_KEY'),
    embeddingModel: process.env.HF_EMBEDDING_MODEL || 'sentence-transformers/all-mpnet-base-v2',
  },

  jwt: {
    secret: required('JWT_SECRET'),
    expiresIn: process.env.JWT_EXPIRES_IN || '7d',
  },

  redis: {
    host: process.env.REDIS_HOST || 'localhost',
    port: parseInt(process.env.REDIS_PORT || '6379'),
    password: process.env.REDIS_PASSWORD || undefined,
  },

  rag: {
    chunkSize: parseInt(process.env.CHUNK_SIZE || '500'),
    chunkOverlap: parseInt(process.env.CHUNK_OVERLAP || '50'),
    topK: parseInt(process.env.TOP_K || '5'),
    // cosine similarity threshold — below this we say "not enough context"
    similarityThreshold: parseFloat(process.env.SIMILARITY_THRESHOLD || '0.65'),
  },

  uploads: {
    dir: process.env.UPLOADS_DIR || './uploads',
    maxFileSizeMB: parseInt(process.env.MAX_FILE_SIZE_MB || '10'),
  },
};
