CREATE TABLE comments (
    id                 UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    post_id            UUID NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
    author_id          UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    parent_comment_id  UUID REFERENCES comments(id) ON DELETE CASCADE,
    content            TEXT NOT NULL,
    depth              INTEGER NOT NULL DEFAULT 0,
    created_at         TIMESTAMP NOT NULL DEFAULT now(),
    updated_at         TIMESTAMP
);

CREATE INDEX idx_comments_post_id_created_at
    ON comments(post_id, created_at)
    WHERE parent_comment_id IS NULL;

CREATE INDEX idx_comments_parent_comment_id ON comments(parent_comment_id);

ALTER TABLE posts ADD COLUMN comment_count INTEGER NOT NULL DEFAULT 0;
