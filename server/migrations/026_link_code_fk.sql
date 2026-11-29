-- Deleting a NoosID user (Lab dataset rebuild, account deletion) must not fail on the
-- link codes they once claimed; the code keeps its history without the user.
ALTER TABLE noosid_link_codes DROP CONSTRAINT IF EXISTS noosid_link_codes_claimed_by_fkey;
ALTER TABLE noosid_link_codes ADD CONSTRAINT noosid_link_codes_claimed_by_fkey
  FOREIGN KEY (claimed_by) REFERENCES noosid_users(id) ON DELETE SET NULL;
