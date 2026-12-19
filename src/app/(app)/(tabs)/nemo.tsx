import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { useEffect, useRef, useState } from 'react';
import {
  Image,
  Keyboard,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import {
  KeyboardChatScrollView,
  KeyboardStickyView,
  type KeyboardChatScrollViewRef,
} from 'react-native-keyboard-controller';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { GradientBg } from '../../../components/Gradient';
import { Nemo, type Mood } from '../../../components/Nemo';
import { sendChatMessage } from '../../../lib/api';
import { latestConversation, recentMessages } from '../../../lib/data/chat';
import { colors, fonts, radius, space } from '../../../lib/theme';

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  mood?: Mood;
  suggestions?: string[];
}

const STARTERS = [
  'How much did I spend this month?',
  'Am I on track with my budget?',
  'What are my savings goals looking like?',
];

let nextId = 1;

export default function NemoChat() {
  const insets = useSafeAreaInsets();
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [inputFocused, setInputFocused] = useState(false);
  const [kbOpen, setKbOpen] = useState(false);
  const [composerH, setComposerH] = useState(0);

  // Track keyboard state so the chat scroll padding can match the composer.
  // (Layout changes here are safe — the scroll view is a sibling of the input.)
  useEffect(() => {
    const show = Keyboard.addListener('keyboardDidShow', () => setKbOpen(true));
    const hide = Keyboard.addListener('keyboardDidHide', () => setKbOpen(false));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [mood, setMood] = useState<Mood>('happy');
  const listRef = useRef<KeyboardChatScrollViewRef>(null);

  // Height the composer (input + chips + error) occupies above the screen bottom.
  const tabBarClearance = Math.max(insets.bottom, 12) + 4 + 62 + space.sm;
  // Bottom room so the latest message always ends just above the composer:
  // closed → composer sits tabBarClearance up; open → keyboard lift covers it.
  const listBottomPad = kbOpen ? 5 + composerH : tabBarClearance + composerH;

  // Keep the newest message pinned when messages arrive.
  useEffect(() => {
    listRef.current?.scrollToEnd({ animated: true });
  }, [messages.length, sending]);

  // Restore the last conversation (most recent ~10 messages) on open
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const conv = await latestConversation();
        if (!conv || cancelled) return;
        const rows = await recentMessages(conv.id, 10);
        if (cancelled || rows.length === 0) return;
        setConversationId(conv.id);
        setMessages(
          rows.map((m) => ({
            id: m.id,
            role: m.role,
            text: m.content,
            mood: m.role === 'assistant' ? (m.mood ?? undefined) : undefined,
          }))
        );
        const lastMood = [...rows].reverse().find((m) => m.role === 'assistant' && m.mood)?.mood;
        if (lastMood) setMood(lastMood);
      } catch {
        // history is best-effort — a fresh chat still works without it
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const lastSuggestions =
    [...messages].reverse().find((m) => m.role === 'assistant' && m.suggestions?.length)?.suggestions ?? [];

  async function send(text: string) {
    const trimmed = text.trim();
    if (!trimmed || sending) return;
    setInput('');
    setError(null);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);

    const userMsg: ChatMessage = { id: `u${nextId++}`, role: 'user', text: trimmed };
    setMessages((prev) => [...prev, userMsg]);
    setSending(true);
    setMood('thinking');

    try {
      const res = await sendChatMessage(conversationId, trimmed);
      setConversationId(res.conversationId);
      setMood(res.mood);
      setMessages((prev) => [
        ...prev,
        {
          id: `a${nextId++}`,
          role: 'assistant',
          text: res.reply,
          mood: res.mood,
          suggestions: res.suggestions,
        },
      ]);
    } catch (e) {
      setMood('worried');
      setError(e instanceof Error ? e.message : 'Something went wrong');
      setMessages((prev) => prev.filter((m) => m.id !== userMsg.id));
      setInput(trimmed); // put the message back so they can retry
    } finally {
      setSending(false);
    }
  }

  return (
    <View style={styles.screen}>
      {/* Compact gradient header with live Nemo */}
      <View style={styles.hero}>
        <GradientBg glowPosition="top-right" />
        <View style={[styles.heroInner, { paddingTop: insets.top + space.md }]}>
          <Nemo size={72} mood={mood} />
          <View style={styles.heroText}>
            <Text style={styles.title}>Nemo</Text>
            <Text style={styles.subtitle}>Ask me anything about your money</Text>
          </View>
        </View>
      </View>

      {/* Chat area — scroll view extends to the screen bottom; the composer
          floats above it, so KeyboardChatScrollView can lift content with the
          keyboard animation and keep the latest message visible. */}
      <View style={styles.chat}>
        <KeyboardChatScrollView
          ref={listRef}
          style={styles.chatScroll}
          contentContainerStyle={[styles.list, { paddingBottom: listBottomPad }]}
        >
          {messages.length === 0 ? (
            <View style={styles.empty}>
              <Text style={styles.emptyTitle}>How can I help?</Text>
              <Text style={styles.emptySub}>
                I can see your income, spending, budgets and goals — ask away.
              </Text>
              <View style={styles.starters}>
                {STARTERS.map((s) => (
                  <Pressable key={s} style={styles.starter} onPress={() => send(s)}>
                    <Text style={styles.starterText}>{s}</Text>
                  </Pressable>
                ))}
              </View>
            </View>
          ) : (
            <>
              {messages.map((item) =>
                item.role === 'user' ? (
                  <View key={item.id} style={styles.userRow}>
                    <View style={styles.userBubble}>
                      <Text style={styles.userText}>{item.text}</Text>
                    </View>
                  </View>
                ) : (
                  <View key={item.id} style={styles.botRow}>
                    <View style={styles.botAvatar}>
                      <NemoAvatar />
                    </View>
                    <View style={styles.botBubble}>
                      <Text style={styles.botText}>{item.text}</Text>
                    </View>
                  </View>
                )
              )}
              {sending ? (
                <View style={styles.botRow}>
                  <View style={styles.botAvatar}>
                    <NemoAvatar />
                  </View>
                  <View style={styles.botBubble}>
                    <Text style={styles.botText}>…</Text>
                  </View>
                </View>
              ) : null}
            </>
          )}
        </KeyboardChatScrollView>

        {/* Composer overlay: marginBottom lifts it above the tab bar when the
            keyboard is closed; offset.opened cancels most of that lift when
            the keyboard is up, leaving a ~5px gap. All metrics are constant —
            layout changes on keyboard events are what blurred the input. */}
        <KeyboardStickyView
          offset={{ closed: 0, opened: tabBarClearance - 5 }}
          style={[styles.composer, { marginBottom: tabBarClearance }]}
        >
          <View onLayout={(e) => setComposerH(e.nativeEvent.layout.height)}>
            {error ? <Text style={styles.error}>{error}</Text> : null}

            {/* Follow-up suggestions */}
            {lastSuggestions.length > 0 && !sending ? (
              <View style={styles.suggestions}>
                {lastSuggestions.map((s) => (
                  <Pressable key={s} style={styles.chip} onPress={() => send(s)}>
                    <Text style={styles.chipText}>{s}</Text>
                  </Pressable>
                ))}
              </View>
            ) : null}

            <View style={styles.inputBar}>
              <View style={[styles.inputPill, inputFocused && styles.inputPillFocused]}>
                <TextInput
                  style={styles.input}
                  value={input}
                  onChangeText={setInput}
                  placeholder="Message"
                  placeholderTextColor={colors.muted}
                  multiline
                  maxLength={2000}
                  onFocus={() => setInputFocused(true)}
                  onBlur={() => setInputFocused(false)}
                />
              </View>
              <Pressable
                style={styles.sendBtn}
                onPress={() => (input.trim() ? send(input) : setError('Voice messages coming soon'))}
                disabled={sending}
              >
                <Ionicons
                  name={input.trim() ? 'send' : 'mic'}
                  size={input.trim() ? 18 : 20}
                  color={colors.card}
                />
              </Pressable>
            </View>
          </View>
        </KeyboardStickyView>
      </View>
    </View>
  );
}

function NemoAvatar() {
  // Static mascot for message rows (the animated <Nemo> lives in the header)
  return (
    <Image
      source={require('../../../assets/CheerfulNemo.png')}
      style={styles.avatarImg}
      resizeMode="contain"
    />
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  hero: { overflow: 'hidden', paddingBottom: space.lg },
  heroInner: {
    paddingHorizontal: space.margin,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
  },
  heroText: { gap: 2, flexShrink: 1 },
  title: { fontFamily: fonts.headline, fontSize: 22, color: colors.card },
  subtitle: { fontFamily: fonts.body, fontSize: 13, color: colors.primaryContainer },
  chat: { flex: 1, backgroundColor: colors.bg },
  chatScroll: { flex: 1 },
  list: { padding: space.margin, gap: space.sm, flexGrow: 1, justifyContent: 'flex-end' },
  empty: { alignItems: 'center', gap: space.sm, paddingVertical: space.xl },
  emptyTitle: { fontFamily: fonts.title, fontSize: 18, color: colors.text },
  emptySub: { fontFamily: fonts.body, fontSize: 13, color: colors.mutedText, textAlign: 'center', maxWidth: 280 },
  starters: { gap: space.xs, marginTop: space.sm, alignSelf: 'stretch' },
  starter: {
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: space.md,
    paddingVertical: space.sm + 2,
  },
  starterText: { fontFamily: fonts.body, fontSize: 13, color: colors.primaryText },
  userRow: { flexDirection: 'row', justifyContent: 'flex-end' },
  userBubble: {
    backgroundColor: colors.primary,
    borderRadius: radius.lg,
    borderBottomRightRadius: radius.sm,
    paddingHorizontal: space.md,
    paddingVertical: space.sm + 2,
    maxWidth: '82%',
  },
  userText: { fontFamily: fonts.body, fontSize: 14, lineHeight: 20, color: colors.card },
  botRow: { flexDirection: 'row', alignItems: 'flex-end', gap: space.xs },
  botAvatar: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  avatarImg: { width: 26, height: 26 },
  botBubble: {
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.lg,
    borderBottomLeftRadius: radius.sm,
    paddingHorizontal: space.md,
    paddingVertical: space.sm + 2,
    maxWidth: '82%',
  },
  botText: { fontFamily: fonts.body, fontSize: 14, lineHeight: 20, color: colors.text },
  suggestions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: space.xs,
    paddingHorizontal: space.margin,
    paddingBottom: space.xs,
  },
  chip: {
    backgroundColor: colors.primaryTint,
    borderRadius: radius.pill,
    paddingHorizontal: space.md,
    paddingVertical: space.xs + 2,
  },
  chipText: { fontFamily: fonts.label, fontSize: 12, color: colors.primaryTintText },
  error: {
    fontFamily: fonts.body,
    fontSize: 12,
    color: colors.dangerText,
    textAlign: 'center',
    paddingBottom: space.xs,
  },
  composer: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
  },
  inputBar: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: space.sm,
    paddingHorizontal: space.margin,
    paddingTop: space.sm,
    backgroundColor: colors.bg,
  },
  inputPill: {
    flex: 1,
    justifyContent: 'center',
    backgroundColor: colors.card,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: space.md,
    minHeight: 46,
  },
  inputPillFocused: {
    borderColor: colors.primary,
    borderWidth: 1.5,
  },
  input: {
    fontFamily: fonts.body,
    fontSize: 14,
    color: colors.text,
    paddingVertical: 11,
    maxHeight: 110,
  },
  sendBtn: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
