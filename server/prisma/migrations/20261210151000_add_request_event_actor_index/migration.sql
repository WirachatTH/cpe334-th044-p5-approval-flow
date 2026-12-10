-- What a reviewer decided, by time: for the summary (F-09) and the decided requests (F-08). Additive; the previous
-- release runs unchanged with it.
CREATE INDEX "request_event_actor_id_created_at_idx" ON "request_event"("actor_id", "created_at");
