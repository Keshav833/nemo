import express, { type Request, type Response, type NextFunction } from 'express';
import cors from 'cors';
import { rateLimit, ipKeyGenerator } from 'express-rate-limit';
import { z } from 'zod';
import { config } from './config';
import { authClient, userClient } from './supabase';
import { buildFinancialData } from './context';
import { buildSystemPrompt } from './prompt';
import { generateNemoReply, type ChatMessage } from './ai';

const app = express();

// ---------- middleware ----------
app.use(cors()); // open for now — tighten to app origins before production
app.use(express.json({ limit: '10kb' })); // chat bodies are tiny; cap hard

// Request log: method/path/status/duration only — never tokens or bodies.
app.use((req: Request, res: Response, next: NextFunction) => {
  const start = Date.now();
  res.on('finish', () => {
    console.log(`${req.method} ${req.path} ${res.statusCode} ${Date.now() - start}ms`);
  });
  next();
});

app.get('/health', (_req, res) => {
  res.json({ ok: true });
});

// ---------- auth: verify the Supabase access token ----------
interface AuthedRequest extends Request {
  userId?: string;
  accessToken?: string;
}

async function requireAuth(req: AuthedRequest, res: Response, next: NextFunction) {
  const header = req.headers.authorization;
  const token = header?.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) {
    res.status(401).json({ error: 'Missing Authorization bearer token' });
    return;
  }
  try {
    const { data, error } = await authClient.auth.getUser(token);
    if (error || !data.user) {
      res.status(401).json({ error: 'Invalid or expired session' });
      return;
    }
    req.userId = data.user.id;
    req.accessToken = token;
    next();
  } catch {
    res.status(401).json({ error: 'Invalid or expired session' });
  }
}

// 20 chat requests/minute per signed-in user
const chatLimiter = rateLimit({
  windowMs: 60_000,
  limit: 20,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  keyGenerator: (req) => (req as AuthedRequest).userId ?? ipKeyGenerator(req.ip ?? ''),
  handler: (_req, res) => {
    res.status(429).json({ error: 'Too many messages — please slow down and try again in a minute.' });
  },
});

// ---------- POST /chat ----------
const chatSchema = z.object({
  conversationId: z.string().min(1).max(100).optional(),
  message: z.string().min(1).max(2000),
});

app.post('/chat', requireAuth, chatLimiter, async (req: AuthedRequest, res: Response) => {
  // Tracks which stage failed so console.error can name it — never logs
  // tokens, keys or message contents.
  let step = 'validate';
  try {
    const parsed = chatSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid request', details: parsed.error.issues.map((i) => i.message) });
      return;
    }
    const { conversationId, message } = parsed.data;
    const userId = req.userId as string;
    const token = req.accessToken as string;
    const supabase = userClient(token); // RLS applies to every query below

    step = 'conversation';
    // c. Resolve the conversation (RLS-scoped: users can only see their own)
    let convId = conversationId;
    if (convId) {
      const { data: conv, error } = await supabase
        .from('conversations')
        .select('id')
        .eq('id', convId)
        .maybeSingle();
      if (error) throw new Error(`conversation lookup: ${error.message}`);
      if (!conv) {
        res.status(404).json({ error: 'Conversation not found' });
        return;
      }
    } else {
      const title = message.slice(0, 40);
      const { data: conv, error } = await supabase
        .from('conversations')
        .insert({ user_id: userId, title })
        .select('id')
        .single();
      if (error) throw new Error(`conversation insert: ${error.message}`);
      convId = conv.id;
    }

    step = 'user-message';
    // d. Store the user's message
    const { error: userMsgErr } = await supabase.from('messages').insert({
      conversation_id: convId,
      user_id: userId,
      role: 'user',
      content: message,
    });
    if (userMsgErr) throw new Error(`message insert: ${userMsgErr.message}`);

    step = 'context';
    // e+f. Financial context (computed in code) + recent history
    const [financialData, historyRows] = await Promise.all([
      buildFinancialData(supabase, userId),
      supabase
        .from('messages')
        .select('role, content')
        .eq('conversation_id', convId)
        .order('created_at', { ascending: false })
        .limit(20),
    ]);
    if (historyRows.error) throw new Error(`history load: ${historyRows.error.message}`);

    const history: ChatMessage[] = (historyRows.data ?? [])
      .slice()
      .reverse() // chronological
      .filter((m) => m.role === 'user' || m.role === 'assistant')
      .map((m) => ({ role: m.role as 'user' | 'assistant', content: String(m.content) }));

    step = 'ai';
    // g. Ask the model (Gemini)
    const systemPrompt = buildSystemPrompt(financialData);
    const { reply, mood, suggestions } = await generateNemoReply(systemPrompt, history, message);

    step = 'assistant-message';
    // h. Persist assistant reply + bump conversation timestamp.
    // Try with `mood` first; if the column doesn't exist in this schema, retry without it.
    let asstErr = (
      await supabase.from('messages').insert({
        conversation_id: convId,
        user_id: userId,
        role: 'assistant',
        content: reply,
        mood,
      })
    ).error;
    if (asstErr) {
      console.warn(`assistant insert with mood failed (${asstErr.message}); retrying without mood`);
      asstErr = (
        await supabase.from('messages').insert({
          conversation_id: convId,
          user_id: userId,
          role: 'assistant',
          content: reply,
        })
      ).error;
    }
    if (asstErr) throw new Error(`assistant message insert: ${asstErr.message}`);

    step = 'conversation-update';
    await supabase
      .from('conversations')
      .update({ updated_at: new Date().toISOString() })
      .eq('id', convId);

    res.json({ conversationId: convId, reply, mood, suggestions });
  } catch (err) {
    const detail = err instanceof Error ? err.message : 'Unknown error';
    // Never leak internals to the client; log step + detail server-side only.
    console.error(`POST /chat failed [${step}]:`, detail);
    const isUpstream = /gemini|anthropic|fetch|network|ECONN|5\d\d/i.test(detail);
    res.status(isUpstream ? 502 : 500).json({
      error: isUpstream ? 'The AI service is unavailable right now — please try again.' : 'Something went wrong — please try again.',
    });
  }
});

// ---------- graceful errors ----------
app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
  // body-parser errors (e.g. >10kb JSON) land here
  const status = (err as { status?: number }).status ?? 500;
  if (status === 413) {
    res.status(413).json({ error: 'Request too large' });
    return;
  }
  console.error('Unhandled error:', err.message);
  res.status(status >= 400 && status < 600 ? status : 500).json({ error: 'Something went wrong — please try again.' });
});

app.listen(config.port, () => {
  console.log(`Nemo API listening on http://localhost:${config.port}`);
});
