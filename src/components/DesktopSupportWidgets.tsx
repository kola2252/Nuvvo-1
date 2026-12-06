import React, { useState, useRef, useEffect, useCallback, useMemo } from 'react';
import { useApp } from '../context/AppContext';
import { getStoredAuthToken } from '../config/authConfig';
import { getActiveAuthToken } from '../utils/supabase/client';
import {
  X,
  Send,
  Bot,
  Minimize2,
  Trash2,
  Plus,
  History,
  Globe,
  Check,
  AlertTriangle,
  MessageSquare,
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import WhatsAppSupportFab from './WhatsAppSupportFab';

export type AiChatLanguageMode = 'auto' | 'en' | 'te' | 'hi' | 'te-en' | 'custom';

interface AiChatLanguagePref {
  mode: AiChatLanguageMode;
  customLanguage: string;
}

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
}

interface ChatSession {
  id: string;
  title: string;
  createdAt: string;
  updatedAt: string;
  messages: ChatMessage[];
}

type ConfirmAction =
  | { type: 'delete_one'; sessionId: string; title: string }
  | { type: 'clear_all' }
  | null;

const WELCOME_MESSAGE = (): ChatMessage => ({
  id: `msg_welcome_${Date.now()}`,
  role: 'assistant',
  content:
    "👋 Hello! I'm Nuvvo AI, your personal culinary assistant. Ask me in English, తెలుగు, Romanized Telugu, हिन्दी, or any language about Biryanis, live order tracking, coupons, or franchises!",
  timestamp: new Date().toISOString(),
});

const createFreshSession = (initialMessages?: ChatMessage[]): ChatSession => {
  const now = new Date().toISOString();
  return {
    id: `chat_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    title: 'New Chat',
    createdAt: now,
    updatedAt: now,
    messages: initialMessages && initialMessages.length > 0 ? initialMessages : [WELCOME_MESSAGE()],
  };
};

const deriveSessionTitle = (messages: ChatMessage[]): string => {
  const firstUser = messages.find(m => m.role === 'user' && m.content.trim());
  if (!firstUser) return 'New Chat';
  const clean = firstUser.content.trim().replace(/\s+/g, ' ');
  return clean.length > 36 ? `${clean.slice(0, 36)}…` : clean;
};

const LANGUAGE_OPTIONS: Array<{
  mode: AiChatLanguageMode;
  label: string;
  shortLabel: string;
  hint: string;
}> = [
  { mode: 'auto', label: 'Auto Detect', shortLabel: 'Auto', hint: 'Matches your input language (EN / TE / Romanized TE / HI)' },
  { mode: 'en', label: 'English', shortLabel: 'EN', hint: 'Replies in English' },
  { mode: 'te', label: 'Telugu (తెలుగు)', shortLabel: 'తెలుగు', hint: 'Understands Telugu & Romanized Telugu, replies in తెలుగు' },
  { mode: 'hi', label: 'Hindi (हिन्दी)', shortLabel: 'हिन्दी', hint: 'Replies in हिन्दी' },
  { mode: 'te-en', label: 'Telugu-English Mixed', shortLabel: 'TE+EN', hint: 'Natural Tenglish (Telugu + English blend)' },
  { mode: 'custom', label: 'Custom Language', shortLabel: 'Custom', hint: 'Type any preferred language manually' },
];

const DEFAULT_LANG_PREF: AiChatLanguagePref = { mode: 'auto', customLanguage: '' };

function DesktopSupportWidgets() {
  const { clickToWhatsAppSupport, user, cart, currentPage } = useApp();
  const [hasBottomMenuBar, setHasBottomMenuBar] = useState(false);

  useEffect(() => {
    const handler = (e: Event) => {
      const detail = (e as CustomEvent<{ active?: boolean }>).detail;
      setHasBottomMenuBar(Boolean(detail?.active));
    };
    window.addEventListener('nuvvo:restaurant-menu-state', handler as EventListener);
    return () => window.removeEventListener('nuvvo:restaurant-menu-state', handler as EventListener);
  }, []);

  const userScopeKey = useMemo(() => {
    if (user?.id) return `uid_${String(user.id).trim()}`;
    if (user?.phone) return `ph_${String(user.phone).trim()}`;
    if (user?.email) return `em_${String(user.email).trim().toLowerCase()}`;
    return 'guest';
  }, [user?.id, user?.phone, user?.email]);

  const sessionsStorageKey = `nuvvo_ai_chat_v2_${userScopeKey}`;
  const langStorageKey = `nuvvo_ai_chat_lang_${userScopeKey}`;

  const [isOpen, setIsOpen] = useState(false);
  const [showHistoryPanel, setShowHistoryPanel] = useState(false);
  const [showLangPanel, setShowLangPanel] = useState(false);
  const [confirmAction, setConfirmAction] = useState<ConfirmAction>(null);
  const [actionBusy, setActionBusy] = useState(false);
  const [statusError, setStatusError] = useState('');

  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);

  const [sessions, setSessions] = useState<ChatSession[]>([]);
  const [activeSessionId, setActiveSessionId] = useState<string>('');
  const [langPref, setLangPref] = useState<AiChatLanguagePref>(DEFAULT_LANG_PREF);
  const [customLangDraft, setCustomLangDraft] = useState('');
  const [customLangError, setCustomLangError] = useState('');

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const loadedScopeRef = useRef<string>('');

  const resolveToken = useCallback(async (): Promise<string> => {
    try {
      const stored = getStoredAuthToken();
      if (stored) return stored;
      const active = await getActiveAuthToken();
      return active || '';
    } catch {
      return '';
    }
  }, []);

  const persistLocalState = useCallback(
    (nextSessions: ChatSession[], nextActiveId: string, nextLang?: AiChatLanguagePref) => {
      try {
        localStorage.setItem(
          sessionsStorageKey,
          JSON.stringify({ sessions: nextSessions, activeSessionId: nextActiveId })
        );
        if (nextLang) {
          localStorage.setItem(langStorageKey, JSON.stringify(nextLang));
        }
      } catch {
        // ignore storage quota errors
      }
    },
    [sessionsStorageKey, langStorageKey]
  );

  // Load scoped AI chat history & independent AI language preference on mount or account switch
  useEffect(() => {
    let cancelled = false;
    loadedScopeRef.current = userScopeKey;

    const loadInitial = async () => {
      setStatusError('');
      setConfirmAction(null);

      // 1. Load local scoped preferences & sessions first for instant UI
      let localLang: AiChatLanguagePref = DEFAULT_LANG_PREF;
      try {
        const rawLang = localStorage.getItem(langStorageKey);
        if (rawLang) {
          const parsedLang = JSON.parse(rawLang);
          if (parsedLang && typeof parsedLang.mode === 'string') {
            localLang = {
              mode: LANGUAGE_OPTIONS.some(o => o.mode === parsedLang.mode)
                ? parsedLang.mode
                : 'auto',
              customLanguage: String(parsedLang.customLanguage || '').trim(),
            };
          }
        }
      } catch {}

      let localSessions: ChatSession[] = [];
      let localActiveId = '';
      try {
        const rawStore = localStorage.getItem(sessionsStorageKey);
        if (rawStore) {
          const parsed = JSON.parse(rawStore);
          if (Array.isArray(parsed?.sessions)) {
            localSessions = parsed.sessions
              .filter((s: any) => s && typeof s === 'object' && s.id)
              .map((s: any) => ({
                ...s,
                id: String(s.id),
                title: String(s.title || 'New Chat'),
                createdAt: String(s.createdAt || new Date().toISOString()),
                updatedAt: String(s.updatedAt || s.createdAt || new Date().toISOString()),
                messages: Array.isArray(s.messages) ? s.messages.filter((m: any) => m && m.role && typeof m.content === 'string') : [WELCOME_MESSAGE()],
              }));
            localActiveId = String(parsed.activeSessionId || '');
          }
        } else {
          // One-time safe migration from legacy unscoped nuvvo_support_chat if any real messages exist
          const legacyRaw = localStorage.getItem('nuvvo_support_chat');
          if (legacyRaw) {
            const legacyMsgs = JSON.parse(legacyRaw);
            if (Array.isArray(legacyMsgs) && legacyMsgs.some((m: any) => m?.role === 'user')) {
              const cleanLegacy = legacyMsgs.filter((m: any) => m && m.role && typeof m.content === 'string');
              const migrated = createFreshSession(cleanLegacy);
              migrated.title = deriveSessionTitle(cleanLegacy);
              localSessions = [migrated];
              localActiveId = migrated.id;
            }
          }
        }
      } catch {}

      if (localSessions.length === 0) {
        const fresh = createFreshSession();
        localSessions = [fresh];
        localActiveId = fresh.id;
      } else if (!localSessions.some(s => s.id === localActiveId)) {
        localActiveId = localSessions[0].id;
      }

      if (!cancelled) {
        setLangPref(localLang);
        setCustomLangDraft(localLang.customLanguage || '');
        setSessions(localSessions);
        setActiveSessionId(localActiveId);
      }

      // 2. If authenticated, hydrate strictly from authorized server storage
      const token = await resolveToken();
      if (!token || userScopeKey === 'guest' || cancelled) return;

      try {
        const res = await fetch('/api/ai-chat/sessions', {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (!res.ok || cancelled) return;
        const data = await res.json();
        if (!data?.success || cancelled) return;

        if (data.languagePref && typeof data.languagePref.mode === 'string') {
          const srvLang: AiChatLanguagePref = {
            mode: LANGUAGE_OPTIONS.some(o => o.mode === data.languagePref.mode)
              ? data.languagePref.mode
              : 'auto',
            customLanguage: String(data.languagePref.customLanguage || '').trim(),
          };
          setLangPref(srvLang);
          setCustomLangDraft(srvLang.customLanguage || '');
          try {
            localStorage.setItem(langStorageKey, JSON.stringify(srvLang));
          } catch {}
        }

        if (Array.isArray(data.sessions)) {
          const normalizedSrvSessions: ChatSession[] = data.sessions
            .filter((s: any) => s && typeof s === 'object' && s.id)
            .map((s: any) => ({
              ...s,
              id: String(s.id),
              title: String(s.title || 'New Chat'),
              createdAt: String(s.createdAt || new Date().toISOString()),
              updatedAt: String(s.updatedAt || s.createdAt || new Date().toISOString()),
              messages: Array.isArray(s.messages) ? s.messages.filter((m: any) => m && m.role && typeof m.content === 'string') : [WELCOME_MESSAGE()],
            }));
          if (normalizedSrvSessions.length > 0) {
            const srvActive = normalizedSrvSessions.some((s: ChatSession) => s.id === data.activeSessionId)
              ? data.activeSessionId
              : normalizedSrvSessions[0].id;
            setSessions(normalizedSrvSessions);
            setActiveSessionId(srvActive);
            persistLocalState(normalizedSrvSessions, srvActive);
          } else {
            // Server store explicitly has 0 conversations (e.g. cleared or fresh user):
            // Ensure deleted chats never resurrect from stale local cache.
            const fresh = createFreshSession();
            setSessions([fresh]);
            setActiveSessionId(fresh.id);
            persistLocalState([fresh], fresh.id);
          }
        }
      } catch {
        // Non-fatal offline fallback preserves local scoped sessions
      }
    };

    loadInitial();

    return () => {
      cancelled = true;
    };
  }, [userScopeKey, sessionsStorageKey, langStorageKey, resolveToken, persistLocalState]);

  const activeSession = useMemo(() => {
    const found = sessions.find(s => s.id === activeSessionId) || sessions[0] || createFreshSession();
    return {
      ...found,
      messages: Array.isArray(found?.messages) ? found.messages : [],
    };
  }, [sessions, activeSessionId]);

  const messages = activeSession.messages;

  // Auto scroll to bottom on new messages
  useEffect(() => {
    if (isOpen && !showHistoryPanel) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages.length, loading, isOpen, showHistoryPanel]);

  const syncSessionToServer = useCallback(
    async (session: ChatSession, activeId: string) => {
      if (userScopeKey === 'guest') return;
      const token = await resolveToken();
      if (!token) return;
      try {
        await fetch('/api/ai-chat/sessions', {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ session, activeSessionId: activeId }),
        });
      } catch {
        // Ignore transient sync failures; next message or refresh reconciles
      }
    },
    [userScopeKey, resolveToken]
  );

  const handleApplyLanguage = async (nextMode: AiChatLanguageMode, customText?: string) => {
    setCustomLangError('');
    setStatusError('');

    const cleanCustom = nextMode === 'custom' ? String(customText ?? customLangDraft).trim() : '';

    if (nextMode === 'custom') {
      if (cleanCustom.length < 2 || /^[\d\W_]+$/.test(cleanCustom)) {
        setCustomLangError('Please enter a valid language name (e.g., Tamil, Kannada, Spanish).');
        return;
      }
    }

    const nextPref: AiChatLanguagePref = { mode: nextMode, customLanguage: cleanCustom };
    setLangPref(nextPref);
    persistLocalState(sessions, activeSessionId, nextPref);

    if (nextMode !== 'custom') {
      setShowLangPanel(false);
    }

    if (userScopeKey !== 'guest') {
      const token = await resolveToken();
      if (token) {
        try {
          const res = await fetch('/api/ai-chat/language', {
            method: 'PUT',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${token}`,
            },
            body: JSON.stringify(nextPref),
          });
          if (!res.ok) {
            const errJson = await res.json().catch(() => ({}));
            if (errJson?.error) setCustomLangError(errJson.error);
          } else if (nextMode === 'custom') {
            setShowLangPanel(false);
          }
        } catch {
          if (nextMode === 'custom') setShowLangPanel(false);
        }
      } else if (nextMode === 'custom') {
        setShowLangPanel(false);
      }
    } else if (nextMode === 'custom') {
      setShowLangPanel(false);
    }
  };

  const handleNewChat = async () => {
    setStatusError('');
    setConfirmAction(null);
    setShowHistoryPanel(false);
    const fresh = createFreshSession();
    const nextSessions = [fresh, ...sessions].slice(0, 50);
    setSessions(nextSessions);
    setActiveSessionId(fresh.id);
    persistLocalState(nextSessions, fresh.id);
    await syncSessionToServer(fresh, fresh.id);
  };

  const handleSelectSession = (id: string) => {
    setActiveSessionId(id);
    setShowHistoryPanel(false);
    setConfirmAction(null);
    persistLocalState(sessions, id);
  };

  const executeConfirmedDelete = async () => {
    if (!confirmAction || actionBusy) return;
    setActionBusy(true);
    setStatusError('');

    try {
      const token = userScopeKey !== 'guest' ? await resolveToken() : '';

      if (confirmAction.type === 'delete_one') {
        const targetId = confirmAction.sessionId;

        if (token) {
          const res = await fetch(`/api/ai-chat/sessions/${encodeURIComponent(targetId)}`, {
            method: 'DELETE',
            headers: { Authorization: `Bearer ${token}` },
          });
          if (!res.ok) {
            const errData = await res.json().catch(() => ({}));
            throw new Error(errData?.error || 'Could not delete conversation from server.');
          }
        }

        localStorage.removeItem('nuvvo_support_chat');
        const remaining = sessions.filter(s => s.id !== targetId);
        let nextSessions = remaining;
        let nextActiveId = activeSessionId === targetId ? (remaining[0]?.id || '') : activeSessionId;

        if (nextSessions.length === 0) {
          const fresh = createFreshSession();
          nextSessions = [fresh];
          nextActiveId = fresh.id;
        }

        setSessions(nextSessions);
        setActiveSessionId(nextActiveId);
        persistLocalState(nextSessions, nextActiveId);
        setConfirmAction(null);
      } else if (confirmAction.type === 'clear_all') {
        if (token) {
          const res = await fetch('/api/ai-chat/sessions', {
            method: 'DELETE',
            headers: { Authorization: `Bearer ${token}` },
          });
          if (!res.ok) {
            const errData = await res.json().catch(() => ({}));
            throw new Error(errData?.error || 'Could not clear chat history from server.');
          }
        }

        localStorage.removeItem('nuvvo_support_chat');
        const fresh = createFreshSession([
          {
            id: `msg_welcome_cleared_${Date.now()}`,
            role: 'assistant',
            content: 'Chat history cleared! How can I assist you today?',
            timestamp: new Date().toISOString(),
          },
        ]);
        const nextSessions = [fresh];
        setSessions(nextSessions);
        setActiveSessionId(fresh.id);
        persistLocalState(nextSessions, fresh.id);
        setConfirmAction(null);
        setShowHistoryPanel(false);
      }
    } catch (err: any) {
      setStatusError(err?.message || 'Failed to delete chat history. Please try again.');
    } finally {
      setActionBusy(false);
    }
  };

  const handleSendMessage = async (textToSend?: string) => {
    const text = (textToSend || input).trim();
    if (!text || loading) return;

    setStatusError('');
    if (!textToSend) {
      setInput('');
    }

    const nowIso = new Date().toISOString();
    const newUserMessage: ChatMessage = {
      id: `msg_u_${Date.now()}`,
      role: 'user',
      content: text,
      timestamp: nowIso,
    };

    const currentSession = activeSession;
    const updatedMessagesAfterUser = [...currentSession.messages, newUserMessage];
    const updatedSessionAfterUser: ChatSession = {
      ...currentSession,
      title:
        currentSession.title === 'New Chat'
          ? deriveSessionTitle(updatedMessagesAfterUser)
          : currentSession.title,
      updatedAt: nowIso,
      messages: updatedMessagesAfterUser,
    };

    const sessionsAfterUser = sessions.some(s => s.id === updatedSessionAfterUser.id)
      ? sessions.map(s => (s.id === updatedSessionAfterUser.id ? updatedSessionAfterUser : s))
      : [updatedSessionAfterUser, ...sessions];

    setSessions(sessionsAfterUser);
    setActiveSessionId(updatedSessionAfterUser.id);
    persistLocalState(sessionsAfterUser, updatedSessionAfterUser.id);
    setLoading(true);

    try {
      const response = await fetch('/api/chatbot', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: text,
          history: updatedMessagesAfterUser.slice(-11, -1).map(m => ({ role: m.role, content: m.content })),
          languageMode: langPref.mode,
          customLanguage: langPref.customLanguage,
        }),
      });

      if (!response.ok) {
        throw new Error('Chatbot response error');
      }

      const data = await response.json();
      const botTime = new Date().toISOString();
      const newBotMessage: ChatMessage = {
        id: `msg_b_${Date.now()}`,
        role: 'assistant',
        content:
          data.response ||
          'I am processing your request. Please ask another question or tap WhatsApp support!',
        timestamp: botTime,
      };

      const finalSession: ChatSession = {
        ...updatedSessionAfterUser,
        updatedAt: botTime,
        messages: [...updatedMessagesAfterUser, newBotMessage],
      };

      setSessions(prev => {
        const next = prev.map(s => (s.id === finalSession.id ? finalSession : s));
        persistLocalState(next, finalSession.id);
        return next;
      });

      await syncSessionToServer(finalSession, finalSession.id);
    } catch {
      const fbTime = new Date().toISOString();
      const fallbackContent =
        langPref.mode === 'custom' && langPref.customLanguage
          ? `Honest notice: Network is currently offline, so "${langPref.customLanguage}" translation cannot be reached right now. Please reconnect or select Auto Detect, English, Telugu, Hindi, or Telugu-English Mixed.`
          : langPref.mode === 'te'
          ? 'నెట్‌వర్క్ కనెక్షన్ తాత్కాలికంగా ఆగింది. దయచేసి మళ్ళీ ప్రయత్నించండి లేదా WhatsApp సపోర్ట్ ద్వారా సంప్రదించండి.'
          : langPref.mode === 'hi'
          ? 'नेटवर्क कनेक्शन अस्थायी रूप से उपलब्ध नहीं है। कृपया पुनः प्रयास करें या WhatsApp सहायता का उपयोग करें।'
          : langPref.mode === 'te-en'
          ? 'Network konchem slow ga undi. Please malli try cheyandi ledha kindha unna WhatsApp button tap cheyandi!'
          : "I'm experiencing a quick connection delay. Please try again or tap the green WhatsApp icon for 24/7 support.";

      const fallbackBotMsg: ChatMessage = {
        id: `msg_fb_${Date.now()}`,
        role: 'assistant',
        content: fallbackContent,
        timestamp: fbTime,
      };

      const finalSession: ChatSession = {
        ...updatedSessionAfterUser,
        updatedAt: fbTime,
        messages: [...updatedMessagesAfterUser, fallbackBotMsg],
      };

      setSessions(prev => {
        const next = prev.map(s => (s.id === finalSession.id ? finalSession : s));
        persistLocalState(next, finalSession.id);
        return next;
      });
    } finally {
      setLoading(false);
    }
  };

  const activeLangOption =
    LANGUAGE_OPTIONS.find(o => o.mode === langPref.mode) || LANGUAGE_OPTIONS[0];
  const activeLangBadge =
    langPref.mode === 'custom' && langPref.customLanguage
      ? langPref.customLanguage.slice(0, 12)
      : activeLangOption.shortLabel;

  const presetQueries = [
    '📍 Where is my order?',
    '🔥 Best Biryani recommendations?',
    '🍛 Naa order ekkada undi?',
    '🎟️ Is there a discount coupon?',
  ];

  const savedConversationCount = sessions.filter(s =>
    s.messages.some(m => m.role === 'user')
  ).length;

  return (
    <>
      {/* Unified AI Chatbot & Highlighted WhatsApp Support Dock */}
      <div
        id="desktop-support-action-dock"
        className={`fixed right-2.5 sm:right-4 z-[85] flex flex-col items-end gap-2 pointer-events-auto transition-all duration-200 ${
          hasBottomMenuBar && Array.isArray(cart) && cart.length > 0
            ? 'bottom-[calc(var(--nuvvo-bottom-nav-height,68px)+128px)]'
            : hasBottomMenuBar || (currentPage === 'home' && Array.isArray(cart) && cart.length > 0)
            ? 'bottom-[calc(var(--nuvvo-bottom-nav-height,68px)+76px)]'
            : currentPage === 'cart'
            ? 'bottom-[calc(var(--nuvvo-bottom-nav-height,68px)+84px)]'
            : 'bottom-[calc(var(--nuvvo-bottom-nav-height,68px)+14px)]'
        }`}
      >
        <button
          type="button"
          onClick={() => setIsOpen(prev => !prev)}
          className={`inline-flex h-9 sm:h-10 items-center justify-center gap-1.5 px-2.5 sm:px-3.5 rounded-full shadow-xl border-2 border-white dark:border-zinc-900 transition-all duration-200 hover:scale-105 active:scale-95 cursor-pointer relative group ${
            isOpen
              ? 'bg-zinc-900 text-white'
              : 'bg-purple-600 hover:bg-purple-700 dark:bg-purple-700 text-white'
          }`}
          title={isOpen ? 'Close Chatbot' : 'AI Assistant Chatbot'}
          aria-label={isOpen ? 'Close Chatbot' : 'AI Assistant Chatbot'}
          id="desktop-ai-chatbot-btn"
        >
          {isOpen ? (
            <>
              <X className="w-4 h-4 shrink-0" />
              <span className="text-[11px] font-black tracking-wide whitespace-nowrap">Close AI</span>
            </>
          ) : (
            <>
              <Bot className="w-4 h-4 shrink-0" />
              <span className="text-[11px] font-black tracking-wide whitespace-nowrap">
                <span className="sm:hidden">AI</span>
                <span className="hidden sm:inline">AI Chat</span>
              </span>
              <span className="hidden sm:inline-block bg-amber-500 text-amber-950 text-[8.5px] font-black px-1.5 py-0.5 rounded-full leading-none">
                AI
              </span>
            </>
          )}
        </button>

        <WhatsAppSupportFab inline />
      </div>

      {/* Interactive Chatbot Window Overlay */}
      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 30 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 30 }}
            transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
            id="desktop-support-chatbot-window"
            className="fixed bottom-[calc(var(--nuvvo-bottom-nav-height,68px)+12px)] right-3 sm:right-6 z-[110] flex flex-col w-[calc(100vw-24px)] sm:w-[420px] h-[540px] max-h-[calc(100dvh-var(--nuvvo-bottom-nav-height,68px)-24px)] bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-850 rounded-3xl shadow-2xl overflow-hidden transition-all duration-200"
          >
            {/* Header */}
            <div className="bg-gradient-to-r from-purple-700 to-indigo-800 dark:from-purple-900 dark:to-zinc-900 px-3.5 py-3 text-white flex items-center justify-between gap-2 border-b border-purple-500/10">
              <div className="flex items-center gap-2 min-w-0">
                <div className="w-8 h-8 rounded-full relative shrink-0 bg-black p-0.5 border border-amber-400/40 shadow-sm flex items-center justify-center">
                  <img
                    src="/nuvvo-logo.png"
                    alt="Nuvvo Logo"
                    className="w-full h-full object-contain rounded-full"
                    referrerPolicy="no-referrer"
                  />
                  <span className="absolute bottom-0 right-0 w-2 h-2 bg-emerald-400 rounded-full border border-purple-900" />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <h3 className="text-xs sm:text-sm font-black tracking-wide uppercase truncate">
                      Nuvvo AI
                    </h3>
                    <span className="text-[8px] bg-amber-500 text-amber-950 font-black px-1.5 py-0.5 rounded uppercase tracking-wider font-mono shrink-0">
                      {activeLangBadge}
                    </span>
                  </div>
                  <p className="text-[9.5px] text-purple-200 font-mono truncate">
                    Culinary Assistant
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={handleNewChat}
                  data-testid="ai-new-chat-btn"
                  title="New Chat"
                  className="inline-flex items-center gap-1 px-2 py-1.5 bg-white/10 hover:bg-white/20 active:scale-95 rounded-lg text-[10px] font-bold text-white transition cursor-pointer"
                >
                  <Plus className="w-3 h-3" />
                  <span>New</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowHistoryPanel(prev => !prev);
                    setShowLangPanel(false);
                  }}
                  data-testid="ai-history-toggle-btn"
                  title="Chat History"
                  className={`inline-flex items-center gap-1 px-2 py-1.5 rounded-lg text-[10px] font-bold transition cursor-pointer active:scale-95 ${
                    showHistoryPanel
                      ? 'bg-amber-400 text-zinc-900'
                      : 'bg-white/10 hover:bg-white/20 text-purple-100'
                  }`}
                >
                  <History className="w-3 h-3" />
                  <span>{savedConversationCount || sessions.length}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowLangPanel(prev => !prev);
                    setShowHistoryPanel(false);
                  }}
                  data-testid="ai-lang-toggle-btn"
                  title="AI Chat Language Settings"
                  className={`p-1.5 rounded-lg transition cursor-pointer active:scale-95 ${
                    showLangPanel
                      ? 'bg-amber-400 text-zinc-900'
                      : 'bg-white/10 hover:bg-white/20 text-purple-100'
                  }`}
                >
                  <Globe className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setConfirmAction({ type: 'clear_all' })
                  }
                  data-testid="ai-clear-all-btn"
                  title="Clear All Chat History"
                  className="p-1.5 bg-white/10 hover:bg-rose-500/80 active:scale-95 rounded-lg text-purple-100 hover:text-white transition cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setIsOpen(false)}
                  title="Minimize Chat"
                  className="p-1.5 bg-white/10 hover:bg-white/20 active:scale-95 rounded-lg text-purple-100 hover:text-white transition cursor-pointer"
                >
                  <Minimize2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* Inline Status Error Notice */}
            {statusError && (
              <div className="px-3.5 py-2 bg-rose-50 dark:bg-rose-950/40 border-b border-rose-200 dark:border-rose-800 flex items-center justify-between gap-2 text-[11px] text-rose-700 dark:text-rose-300 font-semibold">
                <span className="truncate">{statusError}</span>
                <button
                  type="button"
                  onClick={() => setStatusError('')}
                  className="text-rose-500 hover:text-rose-700 font-bold shrink-0 cursor-pointer"
                >
                  ✕
                </button>
              </div>
            )}

            {/* In-App Delete Confirmation Banner (Safe on Desktop, Mobile & Android APK) */}
            {confirmAction && (
              <div
                data-testid="ai-delete-confirm-banner"
                className="p-3 bg-rose-50 dark:bg-rose-950/60 border-b border-rose-200 dark:border-rose-800 space-y-2"
              >
                <div className="flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
                  <div className="text-[11px] text-rose-900 dark:text-rose-100 leading-snug">
                    <p className="font-black">
                      {confirmAction.type === 'clear_all'
                        ? 'Clear all AI chat history?'
                        : `Delete "${confirmAction.title}"?`}
                    </p>
                    <p className="text-[10px] text-rose-700 dark:text-rose-300 mt-0.5">
                      {confirmAction.type === 'clear_all'
                        ? 'This permanently removes all your saved AI conversations. Your account, orders, and app settings will not be affected.'
                        : 'This conversation will be permanently deleted from your chat history.'}
                    </p>
                  </div>
                </div>
                <div className="flex items-center justify-end gap-2">
                  <button
                    type="button"
                    disabled={actionBusy}
                    onClick={() => setConfirmAction(null)}
                    data-testid="ai-delete-cancel-btn"
                    className="px-3 py-1 rounded-lg bg-white dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 text-[10.5px] font-bold text-zinc-700 dark:text-zinc-200 cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    disabled={actionBusy}
                    onClick={executeConfirmedDelete}
                    data-testid="ai-delete-confirm-btn"
                    className="px-3 py-1 rounded-lg bg-rose-600 hover:bg-rose-700 disabled:opacity-60 text-white text-[10.5px] font-black cursor-pointer"
                  >
                    {actionBusy
                      ? 'Deleting...'
                      : confirmAction.type === 'clear_all'
                      ? 'Clear All Chats'
                      : 'Delete Chat'}
                  </button>
                </div>
              </div>
            )}

            {/* AI Chat Language Settings Drawer */}
            {showLangPanel && (
              <div
                data-testid="ai-lang-settings-panel"
                className="p-3 bg-indigo-50/70 dark:bg-zinc-800/90 border-b border-indigo-200 dark:border-zinc-700 space-y-2.5 max-h-[65%] overflow-y-auto"
              >
                <div className="flex items-center justify-between">
                  <div>
                    <h4 className="text-xs font-black text-zinc-900 dark:text-zinc-50 flex items-center gap-1.5">
                      <Globe className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
                      <span>AI Chat Language</span>
                    </h4>
                    <p className="text-[10px] text-zinc-500 dark:text-zinc-400">
                      Independent of App & Admin languages. Saved for your account.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowLangPanel(false)}
                    className="text-xs font-bold text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 px-1.5 cursor-pointer"
                  >
                    ✕
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-1.5">
                  {LANGUAGE_OPTIONS.map(opt => {
                    const selected = langPref.mode === opt.mode;
                    return (
                      <button
                        key={opt.mode}
                        type="button"
                        data-testid={`ai-lang-option-${opt.mode}`}
                        onClick={() => {
                          if (opt.mode === 'custom') {
                            setLangPref(prev => ({ ...prev, mode: 'custom' }));
                            setCustomLangError('');
                          } else {
                            handleApplyLanguage(opt.mode);
                          }
                        }}
                        className={`px-2.5 py-2 rounded-xl border text-left transition flex items-center justify-between gap-1.5 cursor-pointer ${
                          selected
                            ? 'bg-purple-600 text-white border-purple-600 shadow-sm'
                            : 'bg-white dark:bg-zinc-900 text-zinc-800 dark:text-zinc-100 border-slate-200 dark:border-zinc-700 hover:border-purple-400'
                        }`}
                      >
                        <span className="text-[10.5px] font-bold truncate">{opt.label}</span>
                        {selected && <Check className="w-3 h-3 shrink-0" />}
                      </button>
                    );
                  })}
                </div>

                {langPref.mode === 'custom' && (
                  <div className="space-y-1.5 pt-1">
                    <label className="block text-[10px] font-bold text-zinc-700 dark:text-zinc-300">
                      Enter Preferred Language
                    </label>
                    <div className="flex items-center gap-1.5">
                      <input
                        type="text"
                        value={customLangDraft}
                        onChange={e => {
                          setCustomLangDraft(e.target.value);
                          setCustomLangError('');
                        }}
                        placeholder="e.g., Tamil, Kannada, Spanish..."
                        data-testid="ai-custom-lang-input"
                        className="flex-1 bg-white dark:bg-zinc-900 border border-slate-300 dark:border-zinc-600 rounded-xl px-2.5 py-1.5 text-[11px] text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-purple-500"
                      />
                      <button
                        type="button"
                        data-testid="ai-custom-lang-apply-btn"
                        onClick={() => handleApplyLanguage('custom', customLangDraft)}
                        className="px-3 py-1.5 bg-purple-600 hover:bg-purple-700 text-white text-[10.5px] font-black rounded-xl cursor-pointer shrink-0"
                      >
                        Apply
                      </button>
                    </div>
                    {customLangError && (
                      <p className="text-[10px] text-rose-600 dark:text-rose-400 font-semibold">
                        {customLangError}
                      </p>
                    )}
                  </div>
                )}

                <p className="text-[10px] text-indigo-700 dark:text-indigo-300 font-medium">
                  Active: {activeLangOption.hint}
                </p>
              </div>
            )}

            {/* Chat History Drawer */}
            {showHistoryPanel ? (
              <div
                data-testid="ai-history-panel"
                className="flex-1 overflow-y-auto p-3.5 bg-slate-50 dark:bg-zinc-950/30 space-y-2.5"
              >
                <div className="flex items-center justify-between pb-1 border-b border-slate-200 dark:border-zinc-800">
                  <div>
                    <h4 className="text-xs font-black text-zinc-900 dark:text-zinc-50">
                      Your AI Conversations ({sessions.length})
                    </h4>
                    <p className="text-[10px] text-zinc-500 dark:text-zinc-400">
                      Private to your account
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={handleNewChat}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-purple-600 hover:bg-purple-700 text-white text-[10px] font-bold cursor-pointer"
                    >
                      <Plus className="w-3 h-3" />
                      New Chat
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmAction({ type: 'clear_all' })}
                      data-testid="ai-history-clear-all-btn"
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 border border-rose-200 dark:border-rose-800 text-[10px] font-bold cursor-pointer"
                    >
                      <Trash2 className="w-3 h-3" />
                      Clear All
                    </button>
                  </div>
                </div>

                {sessions.map(sess => {
                  const isActive = sess.id === activeSession.id;
                  const msgCount = sess.messages.length;
                  return (
                    <div
                      key={sess.id}
                      data-testid={`ai-history-item-${sess.id}`}
                      className={`p-2.5 rounded-2xl border flex items-center justify-between gap-2 transition ${
                        isActive
                          ? 'bg-purple-50 dark:bg-purple-950/30 border-purple-300 dark:border-purple-700'
                          : 'bg-white dark:bg-zinc-900 border-slate-200 dark:border-zinc-800 hover:border-purple-300'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => handleSelectSession(sess.id)}
                        className="flex items-start gap-2 min-w-0 flex-1 text-left cursor-pointer"
                      >
                        <MessageSquare className="w-3.5 h-3.5 text-purple-600 dark:text-purple-400 shrink-0 mt-0.5" />
                        <div className="min-w-0">
                          <p className="text-[11px] font-bold text-zinc-900 dark:text-zinc-100 truncate">
                            {sess.title || 'New Chat'}
                          </p>
                          <p className="text-[9.5px] text-zinc-500 dark:text-zinc-400">
                            {msgCount} {msgCount === 1 ? 'message' : 'messages'} ·{' '}
                            {new Date(sess.updatedAt || sess.createdAt).toLocaleDateString()}
                          </p>
                        </div>
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setConfirmAction({
                            type: 'delete_one',
                            sessionId: sess.id,
                            title: sess.title || 'New Chat',
                          })
                        }
                        data-testid={`ai-delete-chat-${sess.id}`}
                        title="Delete this chat"
                        aria-label={`Delete ${sess.title || 'chat'}`}
                        className="p-1.5 rounded-lg text-zinc-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition shrink-0 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  );
                })}
              </div>
            ) : (
              /* Active Conversation Stream */
              <div className="flex-1 overflow-y-auto p-4 space-y-3.5 bg-slate-50 dark:bg-zinc-950/20 scrollbar-none">
                {messages.map(m => {
                  const isBot = m.role === 'assistant';
                  return (
                    <div
                      key={m.id}
                      className={`flex gap-2 max-w-[85%] ${
                        isBot ? 'mr-auto text-left' : 'ml-auto flex-row-reverse text-right'
                      }`}
                    >
                      {isBot && (
                        <div className="w-7 h-7 bg-purple-100 dark:bg-purple-950/40 text-purple-600 dark:text-purple-400 rounded-full flex items-center justify-center shrink-0 text-xs font-bold font-mono">
                          🤖
                        </div>
                      )}
                      <div className="space-y-0.5">
                        <div
                          className={`text-[11.5px] p-3 rounded-2xl leading-relaxed whitespace-pre-wrap ${
                            isBot
                              ? 'bg-white dark:bg-zinc-850 text-zinc-800 dark:text-zinc-100 border border-slate-100 dark:border-zinc-800/50 rounded-tl-none shadow-sm'
                              : 'bg-purple-600 text-white rounded-tr-none shadow-md shadow-purple-500/10'
                          }`}
                        >
                          {m.content}
                        </div>
                        <span className="text-[8.5px] text-zinc-400 dark:text-zinc-500 font-mono block px-1.5">
                          {new Date(m.timestamp).toLocaleTimeString([], {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </span>
                      </div>
                    </div>
                  );
                })}

                {loading && (
                  <div className="flex gap-2 max-w-[85%] mr-auto text-left">
                    <div className="w-7 h-7 bg-purple-100 dark:bg-purple-950/40 text-purple-600 dark:text-purple-400 rounded-full flex items-center justify-center shrink-0 text-xs">
                      🤖
                    </div>
                    <div className="bg-white dark:bg-zinc-850 text-zinc-800 dark:text-zinc-100 p-3 rounded-2xl rounded-tl-none shadow-sm border border-slate-100 dark:border-zinc-800/50 flex items-center gap-1.5">
                      <span className="w-1.5 h-1.5 bg-purple-500 rounded-full animate-bounce delay-75" />
                      <span className="w-1.5 h-1.5 bg-purple-500 rounded-full animate-bounce delay-150" />
                      <span className="w-1.5 h-1.5 bg-purple-500 rounded-full animate-bounce delay-300" />
                    </div>
                  </div>
                )}
                <div ref={messagesEndRef} />
              </div>
            )}

            {/* Quick Presets Prompt Chips */}
            {!showHistoryPanel && (
              <div className="px-3 py-2 border-t border-slate-100 dark:border-zinc-850 bg-white dark:bg-zinc-900 space-y-1">
                <div className="flex items-center justify-between">
                  <span className="text-[8px] font-black text-zinc-400 dark:text-zinc-500 uppercase tracking-widest font-mono">
                    Suggested Questions
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowLangPanel(prev => !prev)}
                    className="text-[9px] font-bold text-purple-600 dark:text-purple-400 hover:underline cursor-pointer"
                  >
                    Lang: {activeLangBadge}
                  </button>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {presetQueries.map(q => (
                    <button
                      key={q}
                      type="button"
                      onClick={() => handleSendMessage(q.replace(/^[^\w\u0C00-\u0C7F\u0900-\u097F]+/, ''))}
                      className="px-2 py-1 bg-slate-50 hover:bg-purple-50 dark:bg-zinc-850 dark:hover:bg-purple-950/20 text-zinc-650 dark:text-zinc-350 hover:text-purple-700 dark:hover:text-purple-400 border border-slate-150 dark:border-zinc-800 rounded-xl text-[9.5px] font-extrabold cursor-pointer transition-all active:scale-95 whitespace-nowrap"
                    >
                      {q}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Support deep-link helper bar */}
            <div className="px-4 py-1.5 bg-emerald-500/10 dark:bg-emerald-500/5 border-t border-b border-emerald-500/20 flex items-center justify-between text-[9.5px] text-zinc-650 dark:text-zinc-400">
              <span className="flex items-center gap-1 font-medium">
                <span className="w-1.5 h-1.5 bg-emerald-500 rounded-full animate-pulse shrink-0" />
                WhatsApp Food Bookings & Support
              </span>
              <button
                type="button"
                onClick={() => clickToWhatsAppSupport('Food Booking / Support Assistance Request!')}
                className="text-emerald-600 dark:text-emerald-400 font-extrabold flex items-center gap-0.5 hover:underline cursor-pointer"
              >
                Chat on WhatsApp ↗
              </button>
            </div>

            {/* Input Bar */}
            <form
              onSubmit={e => {
                e.preventDefault();
                handleSendMessage();
              }}
              className="p-3 bg-white dark:bg-zinc-900 flex items-center gap-2 border-t border-slate-100 dark:border-zinc-850"
            >
              <input
                type="text"
                placeholder="Ask Nuvvo AI (English / తెలుగు / हिन्दी)..."
                value={input}
                onChange={e => setInput(e.target.value)}
                className="flex-1 bg-slate-50 dark:bg-zinc-850 text-zinc-850 dark:text-zinc-100 rounded-2xl px-3.5 py-2.5 border border-slate-100 dark:border-zinc-800 text-[11px] font-medium focus:outline-none focus:border-purple-500 transition-colors"
                id="chatbot-message-input"
              />
              <button
                type="submit"
                disabled={!input.trim() || loading}
                className="p-2.5 bg-purple-600 hover:bg-purple-700 disabled:bg-slate-100 dark:disabled:bg-zinc-800 text-white disabled:text-zinc-400 rounded-2xl transition shadow-md hover:shadow-purple-500/15 cursor-pointer disabled:cursor-not-allowed shrink-0 active:scale-95"
                id="chatbot-submit-btn"
              >
                <Send className="w-3.5 h-3.5" />
              </button>
            </form>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}

export default React.memo(DesktopSupportWidgets);
