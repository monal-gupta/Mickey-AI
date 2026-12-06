import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { AvatarActivityState, AvatarExpression } from '../types/avatar';
import type {
  AudioPlaybackState,
  ChatConversationError,
  ChatMessage,
} from '../types/chat';
import type { LanguageCode } from '../types/language';
import { createWelcomeMessage } from '../services/demoAssistant';
import {
  AssistantApiError,
  fetchConversationMessages,
  sendAssistantMessage,
  type AssistantHistoryTurn,
} from '../services/apiClient';
import { useAppContext } from '../context/AppContext';
import { useLocalStorage } from './useLocalStorage';
import { useSpeechRecognition } from './useSpeechRecognition';

function createConversationId(): string {
  return `conv-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

function buildHistoryPayload(turns: ChatMessage[]): AssistantHistoryTurn[] {
  return turns
    .filter((msg) => !msg.id.startsWith('welcome-') && msg.content.trim().length > 0)
    .slice(-24)
    .map((msg) => ({
      role: msg.role,
      content: msg.content,
    }));
}

export function useConversation() {
  const {
    activeLanguage,
    settings,
    updateSettings,
    addHistoryEntry,
    refreshHistory,
    speech,
  } = useAppContext();

  const [conversationId, setConversationId] = useLocalStorage<string>(
    'mickey-ai-active-conv-id-v1',
    createConversationId(),
  );
  const [messages, setMessages] = useLocalStorage<ChatMessage[]>(
    'mickey-ai-active-messages-v1',
    [createWelcomeMessage(activeLanguage)],
  );

  const [isLoading, setIsLoading] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [error, setError] = useState<ChatConversationError | null>(null);
  const [lastExpression, setLastExpression] = useState<AvatarExpression>('warm');
  const [lastUserSpeech, setLastUserSpeech] = useState('');
  const [isSubtitleFaded, setIsSubtitleFaded] = useState(false);
  const [activeSubtitle, setActiveSubtitle] = useState<string>(() => {
    const lastAssistant = [...messages].reverse().find((m) => m.role === 'assistant');
    return lastAssistant?.content ?? createWelcomeMessage(activeLanguage).content;
  });

  const messagesRef = useRef<ChatMessage[]>(messages);
  messagesRef.current = messages;

  const sendMessageRef = useRef<(rawText: string) => Promise<void>>(async () => {});

  const recognition = useSpeechRecognition({
    language: activeLanguage,
    continuousMode: true,
    isAvatarSpeaking: speech.status === 'speaking',
    silenceTimeoutMs: 1300,
    onBeforeStart: () => {
      speech.stop();
    },
    onFinalTranscript: (transcript) => {
      void sendMessageRef.current(transcript);
    },
  });

  // Echo guard: pause mic when speech starts and resume automatically once speech ends
  const { pauseForTTS, resumeAfterTTS } = recognition;
  const prevSpeechStatusRef = useRef(speech.status);
  useEffect(() => {
    const prev = prevSpeechStatusRef.current;
    prevSpeechStatusRef.current = speech.status;

    if (speech.status === 'speaking') {
      pauseForTTS();
    } else if (prev === 'speaking' && speech.status === 'idle') {
      resumeAfterTTS();
    }
  }, [pauseForTTS, resumeAfterTTS, speech.status]);

  // Update welcome greeting only if user hasn't started chatting yet;
  // mid-conversation language switches preserve existing messages intact.
  useEffect(() => {
    setMessages((prev) => {
      if (prev.length === 1 && prev[0].id.startsWith('welcome-')) {
        const refreshed = createWelcomeMessage(activeLanguage);
        setActiveSubtitle(refreshed.content);
        return [refreshed];
      }
      return prev;
    });
  }, [activeLanguage, setMessages]);

  // Strict live avatar state priority: listening > thinking > speaking > idle
  const avatarState: AvatarActivityState = recognition.isListening
    ? 'listening'
    : isLoading
      ? 'thinking'
      : speech.status === 'speaking'
        ? 'speaking'
        : 'idle';

  const avatarExpression: AvatarExpression = recognition.isListening
    ? 'attentive'
    : isLoading
      ? 'thinking'
      : speech.status === 'speaking'
        ? lastExpression
        : 'warm';

  const subtitleSource: 'You' | 'Mickey' =
    recognition.isListening || (isLoading && Boolean(lastUserSpeech)) ? 'You' : 'Mickey';

  const displaySubtitle = recognition.isListening
    ? recognition.interimTranscript
      ? recognition.interimTranscript
      : 'Listening for your voice...'
    : isLoading && lastUserSpeech
      ? lastUserSpeech
      : activeSubtitle;

  // Smoothly fade out live subtitles 3 seconds after speech/turn activity finishes
  useEffect(() => {
    if (recognition.isListening || isLoading || speech.status === 'speaking') {
      setIsSubtitleFaded(false);
      return;
    }

    setIsSubtitleFaded(false);
    const fadeTimer = window.setTimeout(() => {
      setIsSubtitleFaded(true);
    }, 3000);

    return () => window.clearTimeout(fadeTimer);
  }, [activeSubtitle, isLoading, recognition.isListening, speech.status]);

  const executeAssistantRequest = useCallback(
    async (textToSend: string, priorTurns: ChatMessage[]) => {
      speech.stop();
      setIsLoading(true);
      setError(null);
      setLastUserSpeech(textToSend);
      setIsSubtitleFaded(false);
      setActiveSubtitle('Mickey is thinking about your message...');

      try {
        const result = await sendAssistantMessage({
          message: textToSend,
          language: activeLanguage,
          conversationId,
          history: buildHistoryPayload(priorTurns),
        });

        if (result.conversationId && result.conversationId !== conversationId) {
          setConversationId(result.conversationId);
        }

        const assistantMessage: ChatMessage = {
          id: result.id,
          conversationId: result.conversationId,
          role: 'assistant',
          content: result.content,
          language: activeLanguage,
          detectedLanguage: result.detectedLanguage,
          timestamp: new Date(result.createdAt).toLocaleTimeString([], {
            hour: '2-digit',
            minute: '2-digit',
          }),
          expression: result.avatarExpression,
          model: result.model ?? undefined,
          isDemo: result.isDemoResponse,
        };

        setMessages((prev) => [...prev, assistantMessage]);
        setLastExpression(result.avatarExpression);
        setActiveSubtitle(result.content);

        if (settings.autoSpeakReplies && !isMuted && speech.isSupported) {
          speech.speak(result.content, {
            messageId: assistantMessage.id,
            language: result.detectedLanguage ?? activeLanguage,
            rate: settings.speakingRate,
            onStart: () => recognition.pauseForTTS(),
            onEnd: () => recognition.resumeAfterTTS(),
          });
        }

        addHistoryEntry({
          id: result.conversationId,
          kind: 'conversation',
          title: textToSend.length > 48 ? `${textToSend.slice(0, 45).trimEnd()}...` : textToSend,
          language: result.detectedLanguage ?? activeLanguage,
          preview: result.content,
          messageCount: priorTurns.filter((m) => !m.id.startsWith('welcome-')).length + 2,
          updatedAt: 'Just now',
          isSampleData: false,
          snippetMessages: [
            { speaker: 'You', text: textToSend },
            { speaker: 'Mickey', text: result.content },
          ],
        });

        void refreshHistory();
      } catch (err) {
        const apiError =
          err instanceof AssistantApiError
            ? err
            : new AssistantApiError(
                'Something went wrong while reaching Mickey. Please click Retry.',
                500,
                'unexpected_error',
                true,
              );

        setError({
          message: apiError.message,
          code: apiError.code,
          retryable: apiError.retryable,
          failedText: textToSend,
        });
        setActiveSubtitle(apiError.message);
      } finally {
        setIsLoading(false);
      }
    },
    [
      activeLanguage,
      addHistoryEntry,
      conversationId,
      isMuted,
      refreshHistory,
      setConversationId,
      setMessages,
      settings.autoSpeakReplies,
      settings.speakingRate,
      speech,
    ],
  );

  const sendMessage = useCallback(
    async (rawText: string) => {
      const trimmed = rawText.trim();
      if (!trimmed || isLoading) return;

      const priorTurns = messagesRef.current;
      const userMessage: ChatMessage = {
        id: `user-${Date.now()}`,
        conversationId,
        role: 'user',
        content: trimmed,
        language: activeLanguage,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        isDemo: false,
      };

      setMessages((prev) => [...prev, userMessage]);
      await executeAssistantRequest(trimmed, priorTurns);
    },
    [activeLanguage, conversationId, executeAssistantRequest, isLoading, setMessages],
  );

  sendMessageRef.current = sendMessage;

  const retryLastMessage = useCallback(async () => {
    if (!error || isLoading) return;
    const currentTurns = messagesRef.current;
    const lastTurn = currentTurns[currentTurns.length - 1];
    const priorTurns =
      lastTurn && lastTurn.role === 'user' && lastTurn.content === error.failedText
        ? currentTurns.slice(0, -1)
        : currentTurns;

    await executeAssistantRequest(error.failedText, priorTurns);
  }, [error, executeAssistantRequest, isLoading]);

  const dismissError = useCallback(() => {
    setError(null);
  }, []);

  const loadConversation = useCallback(
    async (targetConversationId: string) => {
      if (isLoading) return;
      const stored = await fetchConversationMessages(targetConversationId);
      if (!stored || stored.length === 0) return;

      speech.stop();
      setError(null);
      setConversationId(targetConversationId);
      const loadedMessages: ChatMessage[] = stored.map((turn) => ({
        id: turn.id,
        conversationId: targetConversationId,
        role: turn.role,
        content: turn.content,
        language: turn.language_code,
        detectedLanguage: turn.language_code,
        timestamp: new Date(turn.created_at).toLocaleTimeString([], {
          hour: '2-digit',
          minute: '2-digit',
        }),
        expression: 'warm',
        isDemo: false,
      }));
      setMessages(loadedMessages);
      const lastAssistant = [...loadedMessages].reverse().find((m) => m.role === 'assistant');
      if (lastAssistant) setActiveSubtitle(lastAssistant.content);
    },
    [isLoading, setConversationId, setMessages, speech],
  );

  const playLatestReply = useCallback(() => {
    const lastAssistant = [...messagesRef.current].reverse().find((m) => m.role === 'assistant');
    if (!lastAssistant) return;
    speech.speak(lastAssistant.content, {
      messageId: lastAssistant.id,
      language: lastAssistant.detectedLanguage ?? lastAssistant.language,
      rate: settings.speakingRate,
    });
  }, [settings.speakingRate, speech]);

  const speakSpecificMessage = useCallback(
    (text: string, messageId: string, language: LanguageCode) => {
      speech.speak(text, {
        messageId,
        language,
        rate: settings.speakingRate,
      });
    },
    [settings.speakingRate, speech],
  );

  const toggleMute = useCallback(() => {
    setIsMuted((prev) => {
      const nextMuted = !prev;
      if (nextMuted) {
        speech.stop();
      }
      return nextMuted;
    });
  }, [speech]);

  const toggleSubtitles = useCallback(() => {
    updateSettings({ showSubtitles: !settings.showSubtitles });
  }, [settings.showSubtitles, updateSettings]);

  const setPlaybackRate = useCallback(
    (rate: number) => {
      updateSettings({ speakingRate: rate });
    },
    [updateSettings],
  );

  const clearConversation = useCallback(
    (languageOverride?: LanguageCode) => {
      speech.stop();
      if (recognition.isListening) {
        recognition.stopListening();
      }
      setError(null);
      setConversationId(createConversationId());
      const welcome = createWelcomeMessage(languageOverride ?? activeLanguage);
      setMessages([welcome]);
      setLastExpression('warm');
      setActiveSubtitle(welcome.content);
    },
    [activeLanguage, recognition, setConversationId, setMessages, speech],
  );

  const playback: AudioPlaybackState = useMemo(
    () => ({
      status: speech.status,
      isPlaying: speech.status === 'speaking',
      isPaused: speech.status === 'paused',
      isMuted,
      playbackRate: settings.speakingRate,
      activeMessageId: speech.activeMessageId,
      activeVoiceLabel: speech.selectedVoice
        ? `${speech.selectedVoice.name} (${speech.selectedVoice.lang})`
        : null,
      isSupported: speech.isSupported,
      availabilityNotice: speech.availabilityNotice,
    }),
    [
      isMuted,
      settings.speakingRate,
      speech.activeMessageId,
      speech.availabilityNotice,
      speech.isSupported,
      speech.selectedVoice,
      speech.status,
    ],
  );

  return {
    conversationId,
    messages,
    avatarState,
    avatarExpression,
    mouthOpenness: speech.mouthOpenness,
    lipSyncFrame: speech.lipSyncFrame,
    playback,
    activeSubtitle: displaySubtitle,
    subtitleSource,
    isSubtitleFaded,
    toggleSubtitles,
    isMicListening: recognition.isListening,
    isHandsFreeActive: recognition.isHandsFreeActive,
    isMicSupported: recognition.isSupported,
    interimTranscript: recognition.interimTranscript,
    micError: recognition.errorMessage,
    micLocaleNote: recognition.localeNote,
    dismissMicError: recognition.dismissMicError,
    toggleMic: recognition.toggleListening,
    isLoading,
    error,
    sendMessage,
    retryLastMessage,
    dismissError,
    loadConversation,
    playLatestReply,
    speakSpecificMessage,
    pauseSpeech: speech.pause,
    resumeSpeech: speech.resume,
    stopSpeech: speech.stop,
    toggleMute,
    setPlaybackRate,
    clearConversation,
  };
}
