# ExposeIT — API Contract

Generated from source code and live verification run on 2026-10-29.

---

## 1. Authentication & Cookie Behavior

ExposeIT uses secure, `httpOnly` cookies for state management. No tokens are passed in authorization headers by the browser client.

### Cookie Specifications
| Cookie Name | Scope / Path | HttpOnly | Secure | SameSite | Expiration | Purpose |
|---|---|---|---|---|---|---|
| `access_token` | `/` | `true` | `false` (dev) / `true` (prod) | `Lax` | 15 minutes (900s) | Short-lived JWT authentication token |
| `refresh_token` | `/api/auth` | `true` | `false` (dev) / `true` (prod) | `Lax` | 7 days (604800s) | Long-lived token used to issue new access tokens |

### Session Recovery & Refresh Flow
1. The frontend axios client attaches `withCredentials: true` to every request.
2. When an API call returns `401 Unauthorized`:
   - If the endpoint is in the skip list (`/auth/login`, `/auth/register`, `/auth/refresh`, `/auth/logout`), the 401 is passed directly to the caller.
   - For all other endpoints, the request is intercepted. If a refresh is not already in flight, the client fires a single `POST /api/auth/refresh`.
   - Concurrent 401s join a shared waiting queue and await that same refresh promise.
   - Upon refresh success (`200 OK`), the queue is flushed and original requests are retried once.
   - Upon refresh failure (`401`), `onAuthFailure` executes: it invokes `POST /api/auth/logout` and redirects `window.location.href` to `/login` (unless already on `/login` or `/register`).

---

## 2. Standard Response Conventions

### Paging Convention (`PagedResponse<T>`)
All paginated collection endpoints (posts and comments) return the identical JSON envelope:
```json
{
  "content": [ ... ],
  "number": 0,
  "size": 20,
  "totalElements": 22,
  "totalPages": 2,
  "last": false
}
```
- `page`: 0-indexed integer, minimum 0.
- `size`: 1 to 50 items per page (default: 20).
- Window cap: `(page + 1) * size <= 10000` (prevents deep pagination degradation). Violations return `400 Bad Request`.

### Standard Error Envelope (`ErrorResponse`)
All exceptions return a consistent JSON schema across security filters and MVC controllers:
```json
{
  "timeStamp": "2026-10-29T05:12:04.597826300Z",
  "status": 400,
  "error": "Bad Request",
  "message": "Malformed JSON or invalid request payload",
  "path": "/api/posts",
  "errors": {
    "title": "Title must be between 3 and 100 characters"
  }
}
```
`timeStamp` is always an ISO-8601 string. `errors` is optional and present on Bean Validation failures.

---

## 3. Endpoints

### 3.1 Authentication (`/api/auth`)

#### `POST /api/auth/register`
- **Auth required**: None
- **Rate limit**: Global IP rate limit
- **Request Body**:
```json
{
  "userName": "danger_user",
  "email": "danger@exposeit.com",
  "password": "DangerPassword123!"
}
```
- **Success (201 Created)**:
```json
{
  "message": "Registration Successful!"
}
```
- **Errors**:
  - `400 Bad Request`: Validation failure or username/email already taken.

#### `POST /api/auth/login`
- **Auth required**: None
- **Rate limits**:
  - Per-IP: 100 attempts / 15 minutes.
  - Per-(IP + User): 10 failed attempts / 15 minutes.
  - **Reset**: Successful authentication immediately clears the per-user counter.
  - Exceeding limit returns `429 Too Many Requests` with `Retry-After` header.
- **Request Body**:
```json
{
  "userName": "danger_user",
  "password": "DangerPassword123!"
}
```
- **Success (200 OK)**:
  - Sets `access_token` and `refresh_token` cookies.
```json
{
  "userName": "danger_user",
  "role": "USER"
}
```
- **Errors**:
  - `401 Unauthorized`: Bad credentials (`"Invalid username or password"`).
  - `429 Too Many Requests`: Too many failed login attempts.

#### `POST /api/auth/refresh`
- **Auth required**: `refresh_token` cookie required.
- **Success (200 OK)**:
  - Sets fresh `access_token` cookie.
```json
{
  "message": "Token refreshed successfully"
}
```
- **Errors**:
  - `401 Unauthorized`: Expired or invalid refresh token.

#### `POST /api/auth/logout`
- **Auth required**: None (idempotent)
- **Success (200 OK)**: Clears both cookies (`Max-Age=0`).
```json
{
  "message": "Logged out successfully"
}
```

#### `GET /api/auth/me`
- **Auth required**: `access_token` cookie
- **Success (200 OK)**:
```json
{
  "userName": "danger_user",
  "role": "USER"
}
```
- **Errors**: `401 Unauthorized`

---

### 3.2 Posts (`/api/posts`)

#### `POST /api/posts`
- **Auth required**: `access_token` cookie
- **Rate limit**: Per-user `ratelimit:post:create:{username}`: 5 creations / 1 minute (returns 429 on 6th).
- **Request Body**:
```json
{
  "title": "Pothole on Main Road",
  "description": "Severe road damage near market",
  "latitude": 30.7699,
  "longitude": 76.5756,
  "categories": ["INFRASTRUCTURE"]
}
```
- **Allowed Categories**: `OTHER`, `PUBLIC_TRANSPORT`, `GARBAGE`, `WATER_SUPPLY`, `EDUCATION`, `CORRUPTION`, `INFRASTRUCTURE`.
- **Success (201 Created)**:
```json
{
  "id": "6aa741b3-ebad-476d-b820-ab06684a2ac9",
  "title": "Pothole on Main Road",
  "description": "Severe road damage near market",
  "latitude": 30.7699,
  "longitude": 76.5756,
  "state": "IN-PB",
  "stateName": "Punjab",
  "categories": ["INFRASTRUCTURE"],
  "mediaFiles": [],
  "likes": 0,
  "commentCount": 0,
  "likedByMe": false,
  "authorName": "danger_user",
  "createdAt": "2026-10-29T05:12:15.968424Z"
}
```
- **Errors**:
  - `400 Bad Request`: Missing mandatory lat/lon, invalid category enum, title out of bounds, or location outside India (`Location must be within India`).
  - `429 Too Many Requests`: Spam limit exceeded.

#### `GET /api/posts/{id}`
- **Auth required**: `access_token` cookie
- **Success (200 OK)**:
```json
{
  "id": "6aa741b3-ebad-476d-b820-ab06684a2ac9",
  "title": "Pothole on Main Road",
  "description": "Severe road damage near market",
  "latitude": 30.7699,
  "longitude": 76.5756,
  "state": "IN-PB",
  "stateName": "Punjab",
  "categories": ["INFRASTRUCTURE"],
  "mediaFiles": [],
  "likes": 0,
  "commentCount": 0,
  "likedByMe": false,
  "authorName": "danger_user",
  "createdAt": "2026-10-29T05:12:15.968424Z"
}
```
- **Errors**:
  - `404 Not Found`: Post ID does not exist (`Post not found with ID: <id>`).

#### `DELETE /api/posts/{id}`
- **Auth required**: `access_token` cookie (Author only)
- **Behavior**: Cascades deletion in Postgres (`likes`, `comments`, `media`, `categories`), deletes Elasticsearch document and Redis like counter key.
- **Success (204 No Content)**: Empty body.
- **Errors**:
  - `403 Forbidden`: Authenticated user is not the author.
  - `404 Not Found`: Post does not exist.

#### `GET /api/posts` (Unified Feed)
- **Auth required**: `access_token` cookie
- **Query Params** (all optional, combinable):
  - `q`: Search string (<= 100 chars, trimmed; blank = ignored). Multi-match on `title^3` + `description` with fuzziness `AUTO`.
  - `categories`: Repeated or comma-separated `PostCategory` values ("any of"). Unknown value -> 400.
  - `state`: One `IndianState` ISO 3166-2:IN code (e.g. `IN-PB`). Unknown code -> 400.
  - `lat`, `lon`: Center coordinates for geo-search (-90 to 90, -180 to 180). Must provide both or neither (else 400).
  - `radiusKm`: Search radius in km (0.1 to 100, default 10.0).
  - `sort`: `latest`, `top`, or `relevance`. `relevance` requires `q` (else 400). Defaults to `relevance` if `q` present, else `latest`.
  - `page`: Page index (default 0, >= 0).
  - `size`: Page size (default 20, 1 <= size <= 50). Window `(page + 1) * size <= 10000`.
- **Success (200 OK)**: Returns `PagedResponse<PostResponse>` hydrated from Postgres (`likes`, `commentCount`, `likedByMe`, `state`, `stateName`).

#### `GET /api/posts/trending` *(Deprecated, kept for compatibility)*
- **Auth required**: `access_token` cookie
- **Query Params**: `page` (default 0), `size` (default 20, max 50).
- **Behavior**: Delegates to unified feed with `sort=top`.
- **Success (200 OK)**: Returns `PagedResponse<PostResponse>`.

#### `GET /api/posts/latest` *(Deprecated, kept for compatibility)*
- **Auth required**: `access_token` cookie
- **Query Params**: `page` (default 0), `size` (default 20, max 50).
- **Behavior**: Delegates to unified feed with `sort=latest`.
- **Success (200 OK)**: Returns `PagedResponse<PostResponse>`.

#### `GET /api/posts/nearby` (Alias: `/api/posts/nearby/trending`) *(Deprecated, kept for compatibility)*
- **Auth required**: `access_token` cookie
- **Query Params**: `lat`, `lon`, `radiusKm` (default 10.0), `page`, `size`.
- **Behavior**: Delegates to unified feed with `lat`, `lon`, `radiusKm`, `sort=latest`.
- **Success (200 OK)**: Returns `PagedResponse<PostResponse>`.

#### `GET /api/posts/filter` *(Deprecated, kept for compatibility)*
- **Auth required**: `access_token` cookie
- **Query Params**: `categories` (Set of enum names), `page`, `size`.
- **Behavior**: Delegates to unified feed with `categories`, `sort=latest`.
- **Success (200 OK)**: Returns `PagedResponse<PostResponse>`.

#### `GET /api/posts/search` *(Deprecated, kept for compatibility)*
- **Auth required**: `access_token` cookie
- **Query Params**: `keyword` (1 to 100 chars), `page`, `size`.
- **Behavior**: Delegates to unified feed with `q={keyword}`, `sort=relevance`.
- **Success (200 OK)**: Returns `PagedResponse<PostResponse>`.

---

### 3.3 States Summary (`/api/states`)

#### `GET /api/states`
- **Auth required**: `access_token` cookie
- **Behavior**: Returns array of all 36 Indian states and UTs with current post counts, sorted alphabetically by name. Counts aggregated from Postgres (`GROUP BY state`) and cached in-memory for 60 seconds.
- **Success (200 OK)**:
```json
[
  {
    "code": "IN-AN",
    "name": "Andaman and Nicobar Islands",
    "postCount": 0
  },
  {
    "code": "IN-AP",
    "name": "Andhra Pradesh",
    "postCount": 4
  },
  ...
  {
    "code": "IN-WB",
    "name": "West Bengal",
    "postCount": 12
  }
]
```

---

### 3.3 Likes (`/api/posts/{postId}/likes`)

- **Rate limit**: `ratelimit:like:{username}`: 60 actions / 1 minute (returns 429 on 61st).
- **`POST /api/posts/{postId}/likes`**:
  - **Success (201 Created)**: Returns `{ id, postId, userId, createdAt }`. Idempotent (ON CONFLICT DO NOTHING).
- **`DELETE /api/posts/{postId}/likes`**:
  - **Success (204 No Content)**: Unlikes post.
- **`GET /api/posts/{postId}/likes/status`**:
  - **Success (200 OK)**: Returns `{"liked": true, "likeCount": 1}`.

---

### 3.4 Comments (`/api/posts/{postId}/comments`)

- **Validation**: `page >= 0`, `1 <= size <= 50`, `(page + 1) * size <= 10000`. Violations return `400 Bad Request`.
- **Rate limit**: 15 comments / 1 minute.
- **`GET /api/posts/{postId}/comments`**: Returns root comments as `PagedResponse<CommentResponse>`.
- **`POST /api/posts/{postId}/comments`**: Creates root comment (`201 Created`).
- **`POST /api/posts/{postId}/comments/{commentId}/replies`**: Creates reply (`201 Created`).
- **`GET /api/posts/{postId}/comments/{commentId}/replies`**: Paged replies (`200 OK`).
- **`DELETE /api/posts/{postId}/comments/{commentId}`**: Soft-deletes comment (or hard-deletes if leaf).

---

### 3.5 Users (`/api/users`)

#### `GET /api/users/{userName}`
- **Auth required**: `access_token` cookie
- **Behavior**: Case-insensitive lookup. **Never exposes email, role, or password hash.**
- **Success (200 OK)**:
```json
{
  "userName": "danger_user",
  "createdAt": "2026-10-29T05:08:04.100751Z",
  "postCount": 5
}
```
- **Errors**:
  - `404 Not Found`: User does not exist (`User not found: <userName>`).

#### `GET /api/users/{userName}/posts`
- **Auth required**: `access_token` cookie
- **Query Params**: `page` (default 0), `size` (default 20, max 50). Window capped.
- **Success (200 OK)**:
```json
{
  "content": [
    {
      "id": "544b2546-f009-4a3a-afa8-1ae4aac05b8b",
      "title": "Spam check",
      "description": "Testing rate limit",
      "latitude": 30.7,
      "longitude": 76.5,
      "categories": ["OTHER"],
      "mediaFiles": [],
      "likes": 0,
      "commentCount": 0,
      "likedByMe": false,
      "authorName": "danger_user",
      "createdAt": "2026-10-29T05:13:40.609476Z"
    }
  ],
  "number": 0,
  "size": 2,
  "totalElements": 5,
  "totalPages": 3,
  "last": false
}
```

---

## 4. Frontend Implementation Guidance

1. **Token Refresh Loop Prevention**:
   Never attempt refresh on auth endpoints (`/auth/login`, `/auth/register`, `/auth/refresh`, `/auth/logout`). Check current pathname before redirecting on unrecoverable session to prevent redirect loops.
2. **Handling 429 Too Many Requests**:
   Read the `Retry-After` header (seconds) and surface a user-friendly countdown timer. The backend CORS configuration exposes `Retry-After` via `Access-Control-Expose-Headers: Retry-After` so cross-origin browser clients (e.g., `http://localhost:3000`) can read it directly from `response.headers['retry-after']`.
3. **Data Consistency**:
   - `likes`, `commentCount`, and `likedByMe` are hydrated from Postgres (single source of truth) during feed hydration.
   - Post counts in user profile and search results are eventually consistent via Elasticsearch indexing and background reconciliation jobs.

