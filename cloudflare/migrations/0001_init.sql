-- Krushna Narayan Gujar Patil Portfolio — Cloudflare D1 Database Schema
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  email TEXT UNIQUE,
  phone TEXT UNIQUE,
  name TEXT NOT NULL,
  auth_provider TEXT NOT NULL DEFAULT 'cloud-d1',
  email_verified INTEGER NOT NULL DEFAULT 0,
  firebase_uid TEXT,
  password_salt TEXT,
  password_hash TEXT,
  password_iterations INTEGER NOT NULL DEFAULT 100000,
  failed_attempts INTEGER NOT NULL DEFAULT 0,
  locked_until INTEGER NOT NULL DEFAULT 0,
  blocked_count INTEGER NOT NULL DEFAULT 0,
  biometric_cred_id TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  last_login_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS customer_bookmarks (
  account_key TEXT NOT NULL,
  project_id TEXT NOT NULL,
  created_at TEXT NOT NULL,
  PRIMARY KEY (account_key, project_id)
);

CREATE TABLE IF NOT EXISTS custom_projects (
  id TEXT PRIMARY KEY,
  account_key TEXT NOT NULL,
  title TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'Website',
  budget TEXT NOT NULL DEFAULT '',
  notes TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_custom_projects_account
  ON custom_projects(account_key, created_at DESC);

CREATE TABLE IF NOT EXISTS estimator_quotes (
  id TEXT PRIMARY KEY,
  account_key TEXT,
  platform TEXT NOT NULL,
  features TEXT NOT NULL DEFAULT '',
  speed TEXT NOT NULL DEFAULT '',
  price_range TEXT NOT NULL,
  days INTEGER NOT NULL DEFAULT 7,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_estimator_quotes_account
  ON estimator_quotes(account_key, created_at DESC);

CREATE TABLE IF NOT EXISTS contact_inquiries (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  email TEXT,
  phone TEXT,
  project_type TEXT NOT NULL DEFAULT 'Website',
  message TEXT NOT NULL,
  verified_via TEXT NOT NULL,
  cf_country TEXT DEFAULT '',
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_contact_inquiries_created
  ON contact_inquiries(created_at DESC);

CREATE TABLE IF NOT EXISTS salon_bookings (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  customer_name TEXT NOT NULL,
  phone TEXT NOT NULL,
  service TEXT NOT NULL,
  stylist TEXT NOT NULL,
  booking_date TEXT NOT NULL,
  booking_time TEXT NOT NULL,
  notes TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'pending',
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_salon_bookings_date
  ON salon_bookings(booking_date, booking_time);

CREATE TABLE IF NOT EXISTS ai_conversations (
  interaction_id TEXT PRIMARY KEY,
  customer_name TEXT DEFAULT '',
  user_message TEXT NOT NULL,
  assistant_reply TEXT NOT NULL,
  model TEXT NOT NULL,
  created_at TEXT NOT NULL
);
