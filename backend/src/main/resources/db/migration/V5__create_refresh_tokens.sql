CREATE TABLE refresh_token (
   id UUID PRIMARY KEY,

   token VARCHAR(255) NOT NULL UNIQUE,

   expiration TIMESTAMP NOT NULL,

   user_id UUID NOT NULL UNIQUE,

   CONSTRAINT fk_refresh_token_user
       FOREIGN KEY(user_id)
           REFERENCES users(id)
           ON DELETE CASCADE
);