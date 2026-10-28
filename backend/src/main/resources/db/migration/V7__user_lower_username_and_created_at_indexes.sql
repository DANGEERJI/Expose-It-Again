CREATE UNIQUE INDEX uq_users_user_name_lower ON users (lower(user_name));

CREATE INDEX idx_posts_created_at ON posts (created_at);
CREATE INDEX idx_comments_created_at ON comments (created_at);
CREATE INDEX idx_likes_created_at ON likes (created_at);
