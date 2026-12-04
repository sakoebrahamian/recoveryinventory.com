declare namespace Cloudflare {
  interface Env {
    DB: D1Database;
    EMAIL: SendEmail;
    CONTACT_RATE_LIMITER: RateLimit;
    BUCKET?: R2Bucket;
    DATA_ENCRYPTION_KEY?: string;
    OPENAI_API_KEY?: string;
    STRIPE_SECRET_KEY?: string;
    STRIPE_PRICE_ID?: string;
    STRIPE_MONTHLY_PRICE_ID?: string;
    STRIPE_WEBHOOK_SECRET?: string;
    APP_ORIGIN?: string;
    WORDPRESS_BLOG_URL?: string;
    EMAIL_FROM_ADDRESS?: string;
    EMAIL_REPLY_TO?: string;
    ANALYTICS_ADMIN_EMAIL?: string;
  }
}

declare module "*.sql?raw" {
  const source: string;
  export default source;
}
