-- Privacy-light traffic counts for the admin analytics: views per day, area
-- and normalised path, and unique visitors per day as a keyed hash of the
-- day + address + browser (no cookies, no stored IP, unlinkable across days).
CREATE TABLE page_views (
  day DATE NOT NULL,
  area TEXT NOT NULL,
  path TEXT NOT NULL,
  views INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (day, area, path)
);
CREATE TABLE page_visitors (
  day DATE NOT NULL,
  area TEXT NOT NULL,
  visitor TEXT NOT NULL,
  PRIMARY KEY (day, area, visitor)
);
