declare namespace Cloudflare {
  interface Env {
    DB?: D1Database;
    MOBILE_DB?: D1Database;
    BUCKET?: R2Bucket;
  }
}
