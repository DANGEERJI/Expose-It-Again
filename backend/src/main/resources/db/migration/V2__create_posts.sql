CREATE TABLE posts (
   id UUID PRIMARY KEY,
   title VARCHAR(200) NOT NULL,
   description TEXT NOT NULL,
   latitude DOUBLE PRECISION,
   longitude DOUBLE PRECISION,

   author_id UUID NOT NULL,

   created_at TIMESTAMP NOT NULL,

   likes INTEGER NOT NULL DEFAULT 0,

   CONSTRAINT fk_post_author
       FOREIGN KEY(author_id)
           REFERENCES users(id)
           ON DELETE CASCADE
);

CREATE INDEX idx_post_author
    ON posts(author_id);