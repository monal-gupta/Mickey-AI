import { useCallback, useEffect, useRef, useState } from 'react';
import type { AvatarActivityState, AvatarExpression } from '../types/avatar';
import type { AudioPlaybackState, ChatMessage } from '../types/chat';
import type { LanguageCode } from '../types/language';
import { createWelcomeMessage, generateDemoReply } from '../services/demoAssistant';
import { useAppContext } from '../context/AppContext';

export function useDemoConversation() {
  const { activeLanguage, settings, addHistoryEntry } = useAppContext();
  const [messages, setMessages] = useState<ChatMessage[]>(() => [
    createWelcomeMessage(activeLanguage),
  ]);
  const [avatarState, setAvatarState] = useState<AvatarActivityState>('idle');
  const [avatarExpression, setAvatarExpression] = useState<AvatarExpression>('warm');
  const [audioLevel, setAudioLevel] = useState(0);
  const [playback, setPlayback] = useState<AudioPlaybackState>({
    status: 'idle',
    isPlaying: false,
    isPaused: false,
    isMuted: false,
    playbackRate: settings.speakingRate,
    activeMessageId: null,
    activeVoiceLabel: null,
    isSupported: false,
    availabilityNotice: null,
  });
  const [activeSubtitle, setActiveSubtitle] = useState<string>(
    createWelcomeMessage(activeLanguage).content,
  );
  const [isMicDemoActive, setIsMicDemoActive] = useState(false);

  const timersRef = useRef<number[]>([]);

  const clearTimers = useCallback(() => {
    timersRef.current.forEach((id) => window.clearTimeout(id));
    timersRef.current = [];
  }, []);

  useEffect(() => {
    return () => clearTimers();
  }, [clearTimers]);

  // Keep welcome message greeting updated if the user hasn't started chatting yet
  useEffect(() => {
    setMessages((prev) => {
      if (prev.length === 1 && prev[0].id.startsWith('welcome-')) {
        const refreshed = createWelcomeMessage(activeLanguage);
        setActiveSubtitle(refreshed.content);
        return [refreshed];
      }
      return prev;
    });
  }, [activeLanguage]);

  // Gentle voice amplitude ripple while in simulated speaking state
  useEffect(() => {
    if (avatarState !== 'speaking') {
      setAudioLevel(0);
      return;
    }
    const interval = window.setInterval(() => {
      setAudioLevel(0.25 + Math.random() * 0.65);
    }, 130);
    return () => window.clearInterval(interval);
  }, [avatarState]);

  const sendMessage = useCallback(
    async (rawText: string) => {
      const trimmed = rawText.trim();
      if (!trimmed || avatarState === 'thinking') return;

      clearTimers();
      setIsMicDemoActive(false);

      const userMessage: ChatMessage = {
        id: `user-${Date.now()}`,
        role: 'user',
        content: trimmed,
        language: activeLanguage,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        isDemo: true,
      };

      setMessages((prev) => [...prev, userMessage]);
      setAvatarState('thinking');
      setAvatarExpression('thinking');
      setActiveSubtitle('Mickey is thinking about your message...');

      const replyPromise = generateDemoReply(trimmed, activeLanguage);

      const thinkTimer = window.setTimeout(async () => {
        const reply = await replyPromise;
        setMessages((prev) => [...prev, reply]);
        setAvatarState('speaking');
        setAvatarExpression(reply.expression ?? 'warm');
        setActiveSubtitle(reply.content);
        setPlayback((prev) => ({
          ...prev,
          isPlaying: !prev.isMuted,
          activeMessageId: reply.id,
        }));

        addHistoryEntry({
          id: `session-${userMessage.id}`,
          kind: 'conversation',
          title: trimmed.length > 44 ? `${trimmed.slice(0, 44)}...` : trimmed,
          language: reply.detectedLanguage ?? activeLanguage,
          preview: reply.content,
          messageCount: messages.length + 2,
          updatedAt: 'Just now (This session)',
          durationLabel: 'Demo',
          isSampleData: false,
          snippetMessages: [
            { speaker: 'You', text: trimmed },
            { speaker: 'Mickey', text: reply.content },
          ],
        });

        const speakDuration = Math.min(4800, Math.max(2200, reply.content.length * 28));
        const idleTimer = window.setTimeout(() => {
          setAvatarState('idle');
          setAvatarExpression('warm');
          setPlayback((prev) => ({ ...prev, isPlaying: false }));
        }, speakDuration);
        timersRef.current.push(idleTimer);
      }, 850);

      timersRef.current.push(thinkTimer);
    },
    [activeLanguage, addHistoryEntry, avatarState, clearTimers, messages.length],
  );

  const toggleMicDemo = useCallback(() => {
    clearTimers();
    setIsMicDemoActive((prev) => {
      const next = !prev;
      if (next) {
        setAvatarState('listening');
        setAvatarExpression('attentive');
        setActiveSubtitle(
          'Listening preview active — microphone speech recognition will connect in Phase 2.',
        );
      } else {
        setAvatarState('idle');
        setAvatarExpression('warm');
        const lastAssistant = [...messages].reverse().find((m) => m.role === 'assistant');
        if (lastAssistant) setActiveSubtitle(lastAssistant.content);
      }
      return next;
    });
  }, [clearTimers, messages]);

  const togglePlayback = useCallback(() => {
    setPlayback((prev) => {
      const nextPlaying = !prev.isPlaying;
      if (nextPlaying) {
        setAvatarState('speaking');
        setAvatarExpression('warm');
      } else if (avatarState === 'speaking') {
        setAvatarState('idle');
      }
      return { ...prev, isPlaying: nextPlaying };
    });
  }, [avatarState]);

  const toggleMute = useCallback(() => {
    setPlayback((prev) => ({ ...prev, isMuted: !prev.isMuted, isPlaying: false }));
  }, []);

  const setPlaybackRate = useCallback((rate: number) => {
    setPlayback((prev) => ({ ...prev, playbackRate: rate }));
  }, []);

  const clearConversation = useCallback(
    (languageOverride?: LanguageCode) => {
      clearTimers();
      setIsMicDemoActive(false);
      const welcome = createWelcomeMessage(languageOverride ?? activeLanguage);
      setMessages([welcome]);
      setAvatarState('idle');
      setAvatarExpression('warm');
      setActiveSubtitle(welcome.content);
      setPlayback((prev) => ({ ...prev, isPlaying: false, activeMessageId: welcome.id }));
    },
    [activeLanguage, clearTimers],
  );

  return {
    messages,
    avatarState,
    setAvatarState,
    avatarExpression,
    audioLevel,
    playback,
    activeSubtitle,
    isMicDemoActive,
    sendMessage,
    toggleMicDemo,
    togglePlayback,
    toggleMute,
    setPlaybackRate,
    clearConversation,
  };
}
