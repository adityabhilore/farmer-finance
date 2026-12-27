import 'dotenv/config';

const need = (name) => {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is missing. Copy backend/.env.example to backend/.env and fill it in.`);
  return value;
};

export const config = {
  databaseUrl: need('DATABASE_URL'),
  jwtSecret: need('JWT_SECRET'),
  port: Number(process.env.PORT ?? 4000),
  corsOrigins: (process.env.CORS_ORIGINS ?? '').split(',').map((o) => o.trim()).filter(Boolean),
  isTest: process.env.NODE_ENV === 'test',
  isProduction: process.env.NODE_ENV === 'production',
  cloudinary: process.env.CLOUDINARY_CLOUD_NAME
    ? {
        cloud_name: need('CLOUDINARY_CLOUD_NAME'),
        api_key: need('CLOUDINARY_API_KEY'),
        api_secret: need('CLOUDINARY_API_SECRET'),
        secure: true,
      }
    : null,
};
if (config.jwtSecret.length < 32) throw new Error('JWT_SECRET must be at least 32 characters.');
