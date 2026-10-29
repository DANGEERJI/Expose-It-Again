ALTER TABLE posts ADD COLUMN state VARCHAR(8);
CREATE INDEX idx_posts_state_created_at ON posts(state, created_at DESC);

