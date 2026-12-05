-- ==============================================================================
-- NTODAY NEWS — Admin Portal & Editorial MySQL Schema (utf8mb4_unicode_ci)
-- Safe to run on the same MySQL database used by backend-auth / ntodaynews.com
-- ==============================================================================

CREATE TABLE IF NOT EXISTS channels (
  id VARCHAR(64) NOT NULL,
  name VARCHAR(255) NOT NULL,
  slug VARCHAR(128) NOT NULL,
  description TEXT NULL,
  logo_url TEXT NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  UNIQUE KEY uniq_channels_slug (slug)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS categories (
  id VARCHAR(64) NOT NULL,
  channel_id VARCHAR(64) NOT NULL,
  name VARCHAR(255) NOT NULL,
  name_en VARCHAR(255) NOT NULL,
  slug VARCHAR(128) NOT NULL,
  icon VARCHAR(64) NOT NULL DEFAULT 'apps',
  sort_order INT NOT NULL DEFAULT 0,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  UNIQUE KEY uniq_categories_channel_slug (channel_id, slug),
  KEY idx_categories_channel_sort (channel_id, sort_order)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS editors (
  id VARCHAR(64) NOT NULL,
  email VARCHAR(255) NOT NULL,
  name VARCHAR(255) NOT NULL DEFAULT 'NTODAY Editor',
  password_hash VARCHAR(255) NOT NULL,
  role ENUM('admin', 'editor') NOT NULL DEFAULT 'editor',
  channel_id VARCHAR(64) NOT NULL DEFAULT 'ntoday-news',
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  UNIQUE KEY uniq_editors_email (email),
  KEY idx_editors_active (is_active)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS articles (
  id VARCHAR(128) NOT NULL,
  channel_id VARCHAR(64) NOT NULL DEFAULT 'ntoday-news',
  category_id VARCHAR(64) NOT NULL,
  title TEXT NOT NULL,
  title_en TEXT NULL,
  summary TEXT NULL,
  summary_en TEXT NULL,
  content MEDIUMTEXT NOT NULL,
  content_en MEDIUMTEXT NULL,
  image_url TEXT NOT NULL,
  video_url TEXT NULL,
  source VARCHAR(255) NULL DEFAULT 'NTODAY NEWS',
  source_name VARCHAR(255) NULL DEFAULT 'NTODAY NEWS',
  source_url VARCHAR(512) NULL,
  external_id VARCHAR(255) NULL,
  imported_at DATETIME(3) NULL,
  import_status ENUM('none', 'imported', 'manual', 'rejected') NOT NULL DEFAULT 'manual',
  author VARCHAR(255) NULL DEFAULT 'Desk Reporter',
  status ENUM('draft', 'published', 'archived') NOT NULL DEFAULT 'published',
  is_breaking TINYINT(1) NOT NULL DEFAULT 0,
  published_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  like_count INT NOT NULL DEFAULT 0,
  comment_count INT NOT NULL DEFAULT 0,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  KEY idx_articles_channel_status_pub (channel_id, status, published_at),
  KEY idx_articles_category (category_id),
  KEY idx_articles_breaking (channel_id, is_breaking),
  KEY idx_articles_source_url (channel_id, source_url(191))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS comments (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  article_id VARCHAR(128) NULL,
  news_id VARCHAR(128) NULL,
  user_id BIGINT UNSIGNED NULL,
  user_name VARCHAR(255) NULL,
  content TEXT NULL,
  comment_text TEXT NULL,
  likes_count INT NOT NULL DEFAULT 0,
  status ENUM('approved', 'pending', 'rejected') NOT NULL DEFAULT 'approved',
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  KEY idx_comments_article_id (article_id),
  KEY idx_comments_news_id (news_id),
  KEY idx_comments_status_created (status, created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT IGNORE INTO channels (id, name, slug, description)
VALUES (
  'ntoday-news',
  'NTODAY NEWS',
  'ntoday',
  'The Clearcut News — Authentic Telugu Journalism & Live Digital Bulletins'
);

INSERT INTO categories (id, channel_id, name, name_en, slug, icon, sort_order)
VALUES
  ('cat-politics', 'ntoday-news', 'రాజకీయాలు', 'Politics', 'politics', 'megaphone', 1),
  ('cat-crime', 'ntoday-news', 'క్రైమ్', 'Crime', 'crime', 'shield-alert', 2),
  ('cat-weather', 'ntoday-news', 'వాతావరణం', 'Weather', 'weather', 'cloudy-night', 3),
  ('cat-business', 'ntoday-news', 'బిజినెస్', 'Business', 'business', 'trending-up', 4),
  ('cat-education', 'ntoday-news', 'విద్య & ఉద్యోగాలు', 'Jobs & Education', 'education', 'school', 5),
  ('cat-telangana', 'ntoday-news', 'తెలంగాణ', 'Telangana', 'telangana', 'location', 6),
  ('cat-cinema', 'ntoday-news', 'సినిమా', 'Cinema', 'cinema', 'film', 7),
  ('cat-sports', 'ntoday-news', 'క్రీడలు', 'Sports', 'sports', 'football', 8),
  ('cat-agriculture', 'ntoday-news', 'వ్యవసాయం', 'Agriculture', 'agriculture', 'leaf', 9),
  ('cat-tech', 'ntoday-news', 'టెక్నాలజీ', 'Tech & ISRO', 'technology', 'rocket', 10),
  ('cat-andhra', 'ntoday-news', 'ఆంధ్రప్రదేశ్', 'Andhra Pradesh', 'andhra', 'business', 11)
ON DUPLICATE KEY UPDATE
  name = VALUES(name),
  name_en = VALUES(name_en),
  icon = VALUES(icon),
  sort_order = VALUES(sort_order);
