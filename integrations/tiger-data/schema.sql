-- Run once with a schema owner. The runtime role needs only SELECT/INSERT/UPDATE
-- on these three tables, plus USAGE on their schema. No Timescale extension needed.
CREATE TABLE IF NOT EXISTS kind_kitchen_shared_recipes (
  cache_key text PRIMARY KEY CHECK (cache_key ~ '^[a-f0-9]{64}$'),
  payload jsonb NOT NULL CHECK (jsonb_typeof(payload) = 'object' AND octet_length(payload::text) <= 220000),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS kind_kitchen_cache_stats (
  day date PRIMARY KEY,
  hits bigint NOT NULL DEFAULT 0 CHECK (hits >= 0),
  misses bigint NOT NULL DEFAULT 0 CHECK (misses >= 0),
  stores bigint NOT NULL DEFAULT 0 CHECK (stores >= 0)
);

CREATE TABLE IF NOT EXISTS kind_kitchen_recipe_images (
  cache_key text NOT NULL CHECK (cache_key ~ '^[a-f0-9]{64}$'),
  image_id text NOT NULL CHECK (image_id ~ '^[a-z0-9][a-z0-9_-]{0,99}$'),
  metadata jsonb NOT NULL CHECK (jsonb_typeof(metadata) = 'object' AND octet_length(metadata::text) <= 12000),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (cache_key, image_id)
);

-- Image URLs/credits are contextual to the exact recipe, not a guessed universal
-- ingredient list. Binary images stay in R2 or the existing public asset host.

-- These aggregates contain no cache key, raw query, user, device, IP, or session.
-- Successful recipe rows remain reusable. The application's validator rechecks
-- every stored/read recipe; changing its cache-version salt invalidates old keys.
