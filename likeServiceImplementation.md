# Like Service — Implementation Plan (ExposeIT)

*Companion document to `ExposeIT-Handbook.md`. Follows the same layering rules, naming conventions, and "Postgres is truth" philosophy already established in the Post and Authentication modules.*

---

## 1. Where this fits in the existing architecture

Per §4 of the handbook, ExposeIT uses feature-based packaging with one module per capability. `Like` becomes a new sibling module — same tier as `Post`, not a sub-package of it:

```
com.exposeit
 ├── Authentication
 ├── User
 ├── Post
 ├── Like            ← new
 ├── Config
 └── ExposeItApplication
```

Per your rule #9, `Like` depends **downward** on `Post` only to confirm a post exists (a single `existsById` check) — it never touches Post's Elasticsearch documents, categories, or geohashing logic. Nothing in `Post` depends on `Like`.

---

## 2. Folder / package structure

```
com.exposeit.Like
 ├── controller/
 │    └── LikeController.java
 ├── dto/
 │    ├── LikeResponse.java
 │    └── LikeStatusResponse.java
 ├── entity/
 │    └── Like.java
 ├── repository/
 │    └── LikeRepository.java
 ├── service/
 │    └── LikeService.java
 ├── exception/
 │    ├── PostNotFoundException.java
 │    └── LikeAlreadyExistsException.java
 ├── event/
 │    ├── LikeEvent.java                     (record — also doubles as the Spring ApplicationEvent, published as-is)
 │    ├── LikeEventType.java                 (enum: LIKED / UNLIKED)
 │    ├── LikeEventListener.java     (@TransactionalEventListener, AFTER_COMMIT → Kafka)
 │    └── publisher/
 │         ├── LikeEventPublisher.java   (interface — abstraction, rule #8)
 │         └── KafkaLikeEventPublisher.java
 ├── consumer/
 │    ├── RedisLikeConsumer.java
 │    └── ElasticsearchLikeConsumer.java
 └── config/
      └── LikeKafkaConfig.java          (topic bean, producer factory)

com.exposeit.Config
 └── kafka/
      ├── KafkaProducerConfig.java       (shared producer factory/template beans)
      └── KafkaConsumerConfig.java       (shared consumer factory, error handling)
```

**Consumers live inside `Like` for now.** A "generic Cache module" and "generic Search module" would be the right shape once `comment-events`, `follow-events`, etc. also need Redis/ES updates — but building that split today, before a second domain exists to justify it, is speculative generality. Keep `RedisLikeConsumer` / `ElasticsearchLikeConsumer` as plain `Like`-owned classes and extract them into shared modules later if and when a second event-consuming domain actually shows up. Nothing about the interface (`LikeEventPublisher`) or the topic contract changes when you do that extraction, so it costs you nothing to defer it.

---

## 3. Database schema

```sql
CREATE TABLE likes (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    post_id     UUID NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
    user_id     UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    created_at  TIMESTAMP NOT NULL DEFAULT now(),

    CONSTRAINT uq_like_post_user UNIQUE (post_id, user_id)
);

CREATE INDEX idx_likes_post_id ON likes (post_id);
CREATE INDEX idx_likes_user_id ON likes (user_id);
```

Notes:
- `ON DELETE CASCADE` — if a post or user is hard-deleted, orphaned likes disappear automatically. Consistent with UUID-everywhere (rule from §8 of the handbook).
- `idx_likes_post_id` is what makes `SELECT COUNT(*) FROM likes WHERE post_id = ?` cheap — this is your reconciliation source of truth for like counts (see §11).
- No `updated_at` — a like is either present or absent; there's no partial state to update.

---

## 4. Entity design

```java
@Entity
@Table(name = "likes", uniqueConstraints = @UniqueConstraint(columnNames = {"post_id", "user_id"}))
public class Like {

    @Id
    @GeneratedValue
    private UUID id;

    @Column(name = "post_id", nullable = false)
    private UUID postId;

    @Column(name = "user_id", nullable = false)
    private UUID userId;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt;

    // getters/setters only — no behavior, per §8 golden rule
}
```

Deliberately **not** using `@ManyToOne` relationships to `Post`/`User` entities. A like is a high-write, high-volume join table — pulling in full JPA entity graphs for every like/unlike is unnecessary overhead and couples `Like` to `Post`'s entity internals more tightly than rule #9 wants. Plain UUID foreign keys plus the DB-level `REFERENCES` constraint gives you referential integrity without the coupling.

---

## 5. DTOs

```java
// Response after a successful like
public record LikeResponse(
    UUID id,
    UUID postId,
    UUID userId,
    Instant createdAt
) {}

// Response for "has this user liked this post, and how many likes total"
public record LikeStatusResponse(
    boolean liked,
    long likeCount
) {}
```

No `LikeRequest` DTO — `postId` comes from the path, `userId` comes from the JWT principal (same pattern as `PostService.createPost(request, username)` resolving the author from the authenticated principal, not the request body). Never trust a client-supplied `userId`.

---

## 6. Controller endpoints

Base path: `/api/posts/{postId}/likes` — nested under posts, since a like has no identity independent of its post, matching resource-oriented convention from §11.

| Method | Path | Auth | Returns |
|---|---|---|---|
| POST | `/api/posts/{postId}/likes` | Required | `201` + `LikeResponse` (or existing `LikeResponse` if already liked — see §17 idempotency) |
| DELETE | `/api/posts/{postId}/likes` | Required | `204` (idempotent — see §17) |
| GET | `/api/posts/{postId}/likes/status` | Required | `200` + `LikeStatusResponse` |

```java
@RestController
@RequestMapping("/api/posts/{postId}/likes")
public class LikeController {

    private final LikeService likeService;

    @PostMapping
    public ResponseEntity<LikeResponse> like(@PathVariable UUID postId,
                                              @AuthenticationPrincipal UserDetails principal) {
        LikeResponse response = likeService.likePost(postId, principal.getUsername());
        return ResponseEntity.status(HttpStatus.CREATED).body(response);
    }

    @DeleteMapping
    public ResponseEntity<Void> unlike(@PathVariable UUID postId,
                                        @AuthenticationPrincipal UserDetails principal) {
        likeService.unlikePost(postId, principal.getUsername());
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/status")
    public ResponseEntity<LikeStatusResponse> status(@PathVariable UUID postId,
                                                       @AuthenticationPrincipal UserDetails principal) {
        return ResponseEntity.ok(likeService.getStatus(postId, principal.getUsername()));
    }
}
```

Note this stays thin — no repository calls, no Kafka calls, no Redis calls in the controller. Just HTTP in/out, matching the "fat controller" anti-pattern warning in §13.

---

## 7. Service layer

```java
@Service
public class LikeService {

    private final LikeRepository likeRepository;
    private final PostRepository postRepository;      // read-only dependency, rule #9
    private final UserRepository userRepository;
    private final ApplicationEventPublisher applicationEventPublisher;

    @Transactional
    public LikeResponse likePost(UUID postId, String username) {
        if (!postRepository.existsById(postId)) {
            throw new PostNotFoundException(postId);
        }
        User user = userRepository.findByUserName(username)
                .orElseThrow(() -> new UsernameNotFoundException(username));

        try {
            Like like = new Like();
            like.setPostId(postId);
            like.setUserId(user.getId());
            like.setCreatedAt(Instant.now());
            Like saved = likeRepository.save(like);

            // published to Spring's local event bus now; actually forwarded to
            // Kafka only after this transaction commits — see §10
            applicationEventPublisher.publishEvent(new LikeEvent(
                UUID.randomUUID(), postId, user.getId(),
                LikeEventType.LIKED, Instant.now()));

            return new LikeResponse(saved.getId(), postId, user.getId(), saved.getCreatedAt());

        } catch (DataIntegrityViolationException e) {
            // unique constraint hit — user already liked this post.
            // Treat as idempotent success rather than an error (see §17).
            Like existing = likeRepository.findByPostIdAndUserId(postId, user.getId())
                    .orElseThrow(() -> e); // extremely unlikely race; rethrow if truly not found
            return new LikeResponse(existing.getId(), postId, user.getId(), existing.getCreatedAt());
        }
    }

    @Transactional
    public void unlikePost(UUID postId, String username) {
        User user = userRepository.findByUserName(username)
                .orElseThrow(() -> new UsernameNotFoundException(username));

        int deleted = likeRepository.deleteByPostIdAndUserId(postId, user.getId());

        if (deleted > 0) {
            applicationEventPublisher.publishEvent(new LikeEvent(
                UUID.randomUUID(), postId, user.getId(),
                LikeEventType.UNLIKED, Instant.now()));
        }
        // deleted == 0 → nothing to do; DELETE is idempotent, not an error (see §17)
    }

    @Transactional(readOnly = true)
    public LikeStatusResponse getStatus(UUID postId, String username) {
        User user = userRepository.findByUserName(username)
                .orElseThrow(() -> new UsernameNotFoundException(username));
        boolean liked = likeRepository.existsByPostIdAndUserId(postId, user.getId());
        long count = likeRepository.countByPostId(postId);
        return new LikeStatusResponse(liked, count);
    }
}
```

A note on `getStatus`: `countByPostId` hitting Postgres directly is fine at low-to-medium scale, and it's always *correct* (source of truth). Once traffic grows, swap the count portion to read from the Redis cache-aside key populated by the consumer (§9) and fall back to Postgres only on a cache miss — without changing the method signature or the controller at all. That swap point is exactly why the service layer exists.

---

## 8. Repository layer

```java
public interface LikeRepository extends JpaRepository<Like, UUID> {
    Optional<Like> findByPostIdAndUserId(UUID postId, UUID userId);
    boolean existsByPostIdAndUserId(UUID postId, UUID userId);
    long countByPostId(UUID postId);

    @Modifying
    int deleteByPostIdAndUserId(UUID postId, UUID userId);
}
```

Straightforward Spring Data derived queries — no custom `@Query` needed for this table shape. `deleteByPostIdAndUserId` returning `int` (rows affected) is what makes the unlike flow idempotent without an extra `existsBy` check first.

---

## 9. Event model

A single event shape carries both actions, distinguished by type — this keeps the topic schema simple and lets consumers apply one increment/decrement logic path instead of two separate event classes:

```java
public record LikeEvent(
    UUID eventId,        // unique per event — the idempotency key for consumers
    UUID postId,
    UUID userId,
    LikeEventType type,   // LIKED or UNLIKED
    Instant occurredAt
) {}

public enum LikeEventType { LIKED, UNLIKED }
```

`eventId` is not optional — it's the field every consumer uses to detect and drop a duplicate delivery (Kafka's at-least-once default means every consumer *will* eventually see a redelivery; §12 covers this).

---

## 10. Event publisher abstraction

Rule #8: `LikeService` never imports anything from `org.springframework.kafka`. It only knows about a publisher interface:

```java
public interface LikeEventPublisher {
    void publish(LikeEvent event);
}
```

```java
@Component
public class KafkaLikeEventPublisher implements LikeEventPublisher {

    private static final String TOPIC = "like-events";
    private final KafkaTemplate<String, LikeEvent> kafkaTemplate;

    @Override
    public void publish(LikeEvent event) {
        // key = postId → all events for one post land on the same partition,
        // guaranteeing per-post ordering for the Redis/ES consumers.
        kafkaTemplate.send(TOPIC, event.postId().toString(), event)
            .whenComplete((result, ex) -> {
                if (ex != null) {
                    log.error("Failed to publish LikeEvent {} for post {}",
                        event.eventId(), event.postId(), ex);
                }
            });
    }
}
```

**The flow is now:**

```
LikeService
    ↓
ApplicationEventPublisher.publishEvent(LikeEvent)
    ↓
LikeEventListener   (@TransactionalEventListener, AFTER_COMMIT)
    ↓
LikeEventPublisher   (interface)
    ↓
Kafka
```

`LikeService` publishes `LikeEvent` straight onto Spring's own local event bus — no wrapper class needed, since `LikeEvent` is just a plain object and Spring's `ApplicationEventPublisher` can publish any object as an event. A single listener, scoped by type, picks it up only once the transaction has committed and forwards it to Kafka:

```java
@Component
@RequiredArgsConstructor
public class LikeEventListener {

    private final LikeEventPublisher likeEventPublisher;

    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    public void onLikeEvent(LikeEvent event) {
        likeEventPublisher.publish(event);
    }
}
```

That's it — one listener method handles both `LIKED` and `UNLIKED`, since they're the same event type distinguished by `event.type()`. No `LikePersistedEventWrapper`, no `LikeRemovedEventWrapper`, no second listener method.

**Why this earns its place over a direct publish call:** `@TransactionalEventListener(phase = AFTER_COMMIT)` guarantees the Kafka publish physically cannot fire until the surrounding transaction has actually committed — not "the repository call succeeded," but the commit itself. That closes the timing gap a direct in-method `publish()` call has (where the call fires a beat before Spring's proxy finalizes the commit). It's what makes design decision #3 ("persist first, publish second") an enforced guarantee rather than something that happens to be true most of the time. The cost is one listener class and one extra hop through Spring's event bus — small, and worth it given you've already gone through the trade-off and decided the guarantee matters here.

One behavior worth knowing: if the transaction rolls back for any reason after `publishEvent()` is called (e.g. a later step in a larger transaction fails), `AFTER_COMMIT` simply never fires — the event is silently dropped, which is exactly the desired behavior; you never want a Kafka event for a like that didn't actually persist.

---

## 11. Kafka producer configuration

```yaml
spring:
  kafka:
    bootstrap-servers: localhost:9092
    producer:
      acks: all
      properties:
        enable.idempotence: true
        max.in.flight.requests.per.connection: 5
        retries: 5
      key-serializer: org.apache.kafka.common.serialization.StringSerializer
      value-serializer: org.springframework.kafka.support.serializer.JsonSerializer
```

```java
@Configuration
public class LikeKafkaConfig {

    @Bean
    public NewTopic likeEventsTopic() {
        return TopicBuilder.name("like-events")
                .partitions(6)
                .replicas(1)          // bump to 3 in a real multi-broker cluster
                .build();
    }
}
```

- `enable.idempotence: true` + `acks: all` prevents the *producer* from creating duplicate messages on retry after a network blip — this is a different guarantee from consumer-side dedup, which is deliberately deferred for now (§12/§17).
- 6 partitions gives you headroom to scale consumer instances later without a topic re-creation; partition key is `postId` (§10), so ordering per post is preserved regardless of partition count.
- Per rule #10, this topic is `like-events` only — `comment-events`, `post-events`, etc. get their own topics and their own `NewTopic` beans when those modules exist.

---

## 12. Kafka consumers

Two independent consumer groups, so a slow or failing Elasticsearch write never blocks Redis updates (and vice versa):

**Redis consumer** (`com.exposeit.Like.consumer.RedisLikeConsumer`):

```java
@Component
public class RedisLikeConsumer {

    private final StringRedisTemplate redisTemplate;

    @KafkaListener(topics = "like-events", groupId = "redis-like-consumer")
    public void handle(LikeEvent event) {
        String countKey = "post:" + event.postId() + ":likeCount";
        if (event.type() == LikeEventType.LIKED) {
            redisTemplate.opsForValue().increment(countKey);
        } else {
            // floor at zero defensively — never let a race produce a negative display count
            Long newVal = redisTemplate.opsForValue().decrement(countKey);
            if (newVal != null && newVal < 0) {
                redisTemplate.opsForValue().set(countKey, "0");
            }
        }
    }
}
```

**Elasticsearch consumer** (`com.exposeit.Like.consumer.ElasticsearchLikeConsumer`):

```java
@Component
public class ElasticsearchLikeConsumer {

    private final ElasticsearchOperations elasticsearchOperations;

    @KafkaListener(topics = "like-events", groupId = "es-like-consumer")
    public void handle(LikeEvent event) {
        int delta = event.type() == LikeEventType.LIKED ? 1 : -1;

        // Painless script increments the field in place — no read-modify-write race
        UpdateQuery updateQuery = UpdateQuery.builder(event.postId().toString())
                .withScript("ctx._source.likes = Math.max(0, ctx._source.likes + params.delta)")
                .withParams(Map.of("delta", delta))
                .build();

        elasticsearchOperations.update(updateQuery, IndexCoordinates.of("posts"));
    }
}
```

Both consumers currently have no dedup protection against Kafka's at-least-once redelivery — a message replayed after a consumer rebalance or restart *will* double-count. That's a deliberate simplification for MVP, not an oversight: it only bites you on the (fairly rare) redelivery case, the increment/decrement script above is at least atomic per-message so it never *corrupts* data, only occasionally over/under-counts by one, and the reconciliation job in §14 corrects any drift anyway. If duplicate-count bugs actually show up in practice, the fix is additive: add an `eventId`-keyed dedup check (e.g. `SETNX processed:{consumerName}:{eventId}` in Redis with a TTL) at the top of each `handle()` method — same shape either consumer would use, just not built until there's a real reason to.

**Error handling for both consumers:** configured centrally, not per-listener —

```java
@Configuration
public class KafkaConsumerConfig {

    @Bean
    public DefaultErrorHandler errorHandler(KafkaTemplate<Object, Object> template) {
        var recoverer = new DeadLetterPublishingRecoverer(template,
            (record, ex) -> new TopicPartition(record.topic() + ".DLT", record.partition()));

        var backOff = new ExponentialBackOff(1000L, 2.0);
        backOff.setMaxInterval(30_000L);

        return new DefaultErrorHandler(recoverer, backOff);
    }
}
```

Transient errors (Redis/ES momentarily unreachable) retry with exponential backoff; after retries are exhausted, the message goes to `like-events.DLT` instead of blocking the partition indefinitely or silently dropping data. A DLT consumer/alert is a fair thing to leave as a manual-review step at your current scale rather than building auto-remediation for it yet.

---

## 13. Redis update strategy

Two distinct pieces of Redis state, both purely derived (rule from §10 — Redis holds nothing that can't be rebuilt from Postgres):

1. **`post:{postId}:likeCount`** — a plain integer counter, updated by the consumer above. Read by `GET /likes/status` once you migrate that read off Postgres, and by any future feed/trending endpoint that wants a fast count without hitting Postgres or ES.
2. **Trending sets** (future, once `GET /api/posts/trending` needs to be fast at scale) — a sorted set `trending:global` with `postId` as member and like count as score, updated with `ZINCRBY` in the same consumer method. This lets trending reads become `ZREVRANGE` instead of an Elasticsearch sort-by-likes query, if that ever becomes the bottleneck. Not needed on day one — the existing ES-based trending query in `PostService.getGlobalTrending` is fine until you have a measured reason to change it (§13 anti-pattern: premature optimization).

Neither key ever gets written to directly by `LikeService` — only by the Kafka consumer. That boundary is what keeps Redis honestly a cache rather than a second source of truth.

---

## 14. Elasticsearch indexing strategy

`PostDocument` (already indexed by `PostService.createPost`, per §12.3 of the handbook) gains no new fields — it already has a `likes` field, since `PostResponse`/`Post` expose `likes: Integer`. The Like module doesn't create a new index; it partially updates the existing `posts` index via the script-based increment shown in §12, which:

- avoids a read-then-write race (two concurrent likes on the same post won't lose an increment, since the script executes atomically inside ES)
- keeps `GET /api/posts/trending`'s "sorted by likes desc" query correct without `PostService` or `Post` module needing to know anything about the Like module

**Reconciliation job** (recommended before this goes to production traffic): a scheduled task, independent of the event stream, that periodically recomputes `SELECT post_id, COUNT(*) FROM likes GROUP BY post_id` from Postgres and does a corrective bulk update against both Redis and Elasticsearch for any post where the cached count has drifted from the source of truth. This is what makes "eventually consistent" actually resolve to *consistent* rather than silently drifting forever if a message is ever lost outside the DLT's reach. It also incidentally gives real use to the existing `PostRepository.updateLikeCount` stub mentioned in §12.3 of the handbook, if you choose to also denormalize a `likes` column onto `Post` itself.

---

## 15. Error handling

Consistent with the status code table in §11 of the handbook:

| Scenario | Status | Notes |
|---|---|---|
| Post doesn't exist | `404` | `PostNotFoundException` → `@ExceptionHandler` |
| Like a post already liked | `201` (or `200`) | Idempotent success, not an error — see §16 |
| Unlike a post not liked | `204` | Idempotent success, not an error — see §16 |
| User from JWT no longer exists | `401` | Matches the existing convention from `PostService.createPost` |
| Kafka publish fails | `201` still returned to client | The like is durable in Postgres regardless; publish failure is logged, never surfaced to the caller as a failure (see §20 for the outbox-based long-term fix) |

Add to the existing global exception handler (or create one now if it doesn't exist yet) rather than a `Like`-specific one — one `@ControllerAdvice` for the whole app, per the "never duplicate a service" spirit in §13.

---

## 16. Transaction boundaries

- `likePost` and `unlikePost` are each a single `@Transactional` boundary covering exactly one write: the Postgres insert/delete. Nothing else happens inside that transaction — the call to `applicationEventPublisher.publishEvent(...)` only queues the event on Spring's local bus; it does not touch Kafka.
- The actual Kafka publish is deliberately **outside** the transaction, gated by `@TransactionalEventListener(phase = AFTER_COMMIT)` (§10). Kafka is not a resource that participates in the Postgres transaction, and trying to make it one (e.g. via a distributed/XA transaction) would be exactly the kind of complexity that isn't earned yet at this scale — `AFTER_COMMIT` gets you the ordering guarantee without that cost.
- There's still a real, small window where a like is committed to Postgres but the process crashes before the `AFTER_COMMIT` callback runs — that's an accepted trade-off given rule #4 (Redis/ES are eventually consistent), and it's exactly the gap the outbox pattern in §20 closes if it's ever worth the added infrastructure.

---

## 17. Idempotency

Two layers are in place today, a third is deferred:

1. **Database** — the `UNIQUE(post_id, user_id)` constraint (rule #7) is the ultimate backstop. Even if two requests race past an application-level check, Postgres rejects the second insert. This is the layer that actually matters most — it's what prevents a duplicate *row*, not just a duplicate event.
2. **Producer** — `enable.idempotence: true` (§11) prevents the Kafka client itself from creating duplicate messages on retry.
3. **Consumer dedup — deferred.** There's no `eventId`-based dedup check in the consumers right now (§12). Kafka's at-least-once delivery means a redelivered message can cause a double increment/decrement in Redis or Elasticsearch. This is accepted for MVP because (a) it only affects a *derived cache count*, never the source of truth in Postgres, and (b) the reconciliation job in §14 corrects it. Add `eventId`-keyed dedup to a consumer only once you've actually observed drift that the reconciliation job isn't catching fast enough for your needs.

**On the `LikeAlreadyExistsException` question:** the plan above treats "like an already-liked post" as a successful no-op response rather than a `409`. That matches how most feed UIs work (tapping an already-filled heart icon shouldn't error) — but if your product wants `409 Conflict` instead so the frontend can distinguish "new like" from "already liked," that's a one-line change: catch `DataIntegrityViolationException`, throw `LikeAlreadyExistsException`, map it to `409` in the exception handler. Worth deciding based on what the frontend needs, not on backend convenience.

---

## 18. Unlike flow — full path

```
Client
  → DELETE /api/posts/{postId}/likes
  → LikeController.unlike()
  → LikeService.unlikePost(postId, username)
       @Transactional:
         → UserRepository.findByUserName()
         → LikeRepository.deleteByPostIdAndUserId()   [rows affected: 0 or 1]
         → if rows affected > 0:
              ApplicationEventPublisher.publishEvent(UNLIKED event)
       (transaction commits)
  ← 204 No Content

  [AFTER_COMMIT, async from the HTTP response]
  LikeEventListener.onLikeEvent()
    → LikeEventPublisher.publish(UNLIKED event)
    → Kafka topic "like-events" (partition = hash(postId))
         ├── redis-like-consumer group   → DECR post:{postId}:likeCount (floor 0)
         └── es-like-consumer group      → script update: likes -= 1 (floor 0) on posts/{postId}
```

Note the client gets `204` back **before** Redis/ES are updated — this is intentional and matches rule #4. The response confirms "your unlike is durable," not "every downstream system has caught up yet."

---

## 19. Sequence diagrams

**Like flow:**

```
Client          LikeController      LikeService        Postgres        EventBridge      Kafka         Consumers(Redis/ES)
  │  POST /likes      │                    │                │                │              │                  │
  ├───────────────────>│                    │                │                │              │                  │
  │                    ├───likePost()──────>│                │                │              │                  │
  │                    │                    ├──existsById()──>│                │              │                  │
  │                    │                    │<───true─────────┤                │              │                  │
  │                    │                    ├──save(Like)────>│                │              │                  │
  │                    │                    │<───saved────────┤                │              │                  │
  │                    │                    ├──publishEvent()───────────────────>│              │                  │
  │                    │                    │  [tx commits]   │                │              │                  │
  │                    │<──LikeResponse─────┤                │                │              │                  │
  │<───201 Created─────┤                    │                │                │              │                  │
  │                    │                    │                │                ├──publish()──>│                  │
  │                    │                    │                │                │              ├──deliver────────>│
  │                    │                    │                │                │              │        (increment counters)
```

**Unlike flow:** identical shape, with `deleteByPostIdAndUserId` in place of `save`, and a conditional publish only when a row was actually deleted (§18).

---

## 20. Future scalability considerations

- **Partition scaling**: `like-events` starts at 6 partitions; bump partition count (never shrink) as consumer throughput needs grow. Partition key stays `postId`, so no reshuffling of ordering guarantees is needed for existing data.
- **Separate consumer groups per downstream** (already in this plan) means Redis and ES scale independently — you can run more `es-like-consumer` instances than `redis-like-consumer` instances if ES updates are the slower path.
- **Transactional outbox pattern**: `AFTER_COMMIT` (§10) already closes the "publish before commit finalizes" gap, but there's still a narrower one left: a process crash between the commit finishing and the `AFTER_COMMIT` callback actually running means a committed like that never makes it to Kafka. At meaningful scale, replace the event-bus hop with an `outbox` table written in the *same* transaction as the `likes` insert, and a separate poller/CDC process (e.g. Debezium) that reads the outbox and publishes to Kafka. This removes that remaining gap entirely at the cost of infrastructure complexity — not worth building until you have evidence of lost events being an actual problem (§13 anti-pattern: premature optimization).
- **Consumer-side dedup**: add `eventId`-keyed dedup (e.g. `SETNX` in Redis) to `RedisLikeConsumer` and `ElasticsearchLikeConsumer` once redelivery-caused drift is something you've actually observed rather than something theoretically possible. Same shape in both consumers — a few lines each.
- **Reconciliation job** (§14) becomes more valuable, not less, as scale grows — it's your safety net regardless of which publish strategy or dedup strategy you use.
- **Rate limiting**: like/unlike toggling is a classic abuse vector (bot-driven engagement farming). A Redis-backed token bucket (e.g. Bucket4j) per user is a natural fit here since Redis is already in the stack.
- **Sharded counters**: if any single post can go viral enough that `INCR` on one Redis key becomes a bottleneck (rare, but real at platform scale), split the counter into N sub-keys (`post:{id}:likeCount:{shard}`) and sum on read. Not needed until you have a specific post proving it's needed.
- **Schema evolution**: once `LikeEvent` needs a new field, having it as a JSON-serialized record (rather than Avro/Protobuf) makes ad-hoc field addition painless short-term, but consider a schema registry (Confluent Schema Registry or similar) once more than one team/service consumes these events — JSON gives you no compile-time or runtime contract enforcement between producer and consumer versions.
- **Read-side denormalization**: if `GET /likes/status` becomes a hot path, consider a Redis Bloom filter or per-user "liked post IDs" set (`user:{id}:likedPosts`) for O(1) membership checks instead of a Postgres round-trip — but only once you've measured that this endpoint is actually a bottleneck.

---

## 21. Best practices this plan follows (and why)

- **Write-through-DB, async-fan-out-via-events** is the same pattern Twitter/X and Instagram use at a conceptual level for likes/favorites: the write path stays boring and strongly consistent (single-row insert with a unique constraint), while everything expensive or slow (search indexing, counters, trending, notifications) happens asynchronously off an event stream.
- **Partition key = entity ID (postId), not eventId** — this is the standard trick for giving you ordering guarantees exactly where you need them (all events for one post processed in order) without needing global ordering (which would kill your throughput).
- **Idempotent consumers over exactly-once transactions** — building true exactly-once semantics across Kafka + Redis + Elasticsearch is expensive and rarely worth it. Right now the consumers aren't dedup'd (deferred per §12/§17), but the design leaves room to add `eventId`-based idempotent handling cheaply once it's actually needed — that's the standard pattern most production systems land on instead of chasing exactly-once.
- **Dead-letter topics over silent drops or infinite retry** — a message that can't be processed after reasonable backoff should be visible (in a DLT) for a human to look at, not silently discarded or allowed to block a partition forever.
- **Everything downstream of Postgres is rebuildable** — this is the single most load-bearing invariant in the whole design (and already stated as your rule #1/#4). It's what lets you treat Redis and Elasticsearch outages as "temporarily degraded," not "data loss."