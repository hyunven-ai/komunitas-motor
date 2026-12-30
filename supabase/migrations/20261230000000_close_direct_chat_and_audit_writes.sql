-- The site writes chat messages and audit entries on the server, with the service role, after it
-- has checked mutes, locked channels, slow mode and the staff role. These policies let any
-- signed-in member skip those checks by writing to the tables directly, for example to restore
-- a message that a moderator removed or to add a false audit entry.
DROP POLICY IF EXISTS "Authenticated users can insert messages if not banned" ON public.chat_messages;
DROP POLICY IF EXISTS "Users can update own messages" ON public.chat_messages;
DROP POLICY IF EXISTS "Authenticated users can insert audit logs" ON public.audit_logs;
