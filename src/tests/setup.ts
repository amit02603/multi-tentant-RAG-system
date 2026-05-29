// Load env before any module that reads config
process.env.DB_PASSWORD = 'postgres123';
process.env.HUGGINGFACE_API_KEY = 'test-key';
process.env.GROQ_API_KEY = 'test-key';
process.env.JWT_SECRET = 'test-jwt-secret-for-tests';
process.env.REDIS_HOST = 'localhost';
process.env.NODE_ENV = 'test';
