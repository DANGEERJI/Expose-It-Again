CREATE TABLE post_media_urls (
    post_id UUID NOT NULL,

    media_url TEXT NOT NULL,

    CONSTRAINT fk_post_media_urls_post
     FOREIGN KEY (post_id)
         REFERENCES posts(id)
         ON DELETE CASCADE
);

CREATE INDEX idx_post_media_urls_post_id
    ON post_media_urls(post_id);



CREATE TABLE post_categories (
    post_id UUID NOT NULL,

    category VARCHAR(30) NOT NULL,

    CONSTRAINT fk_post_categories_post
     FOREIGN KEY (post_id)
         REFERENCES posts(id)
         ON DELETE CASCADE
);

CREATE INDEX idx_post_categories_post_id
    ON post_categories(post_id);

CREATE UNIQUE INDEX uq_post_categories
    ON post_categories(post_id, category);