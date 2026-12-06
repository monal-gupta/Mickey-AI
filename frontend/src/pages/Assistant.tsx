import { useCallback, useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import {
  AlertCircle,
  Captions,
  CaptionsOff,
  History,
  Mic,
  MicOff,
  RotateCcw,
  Send,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { useAppContext } from '../context/AppContext';
import { useConversation } from '../hooks/useConversation';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import { AvatarStatusPill } from '../components/avatar/AvatarStatusPill';
import { HumanAvatar } from '../components/avatar/HumanAvatar';
import type { AvatarDiagnostics } from '../types/avatar';
import { ChatMessageList } from '../components/chat/ChatMessageList';
import { ChatComposer } from '../components/chat/ChatComposer';
import { ConversationHistoryPanel } from '../components/chat/ConversationHistoryPanel';
import { AudioPlaybackControls } from '../components/voice/AudioPlaybackControls';
import { LanguageSelector } from '../components/common/LanguageSelector';

const MOUTH_INDEX_STORAGE_KEY = 'mickey-ai-morph-mouth-index-v1';
const BLINK_INDEX_STORAGE_KEY = 'mickey-ai-morph-blink-index-v1';

function readStoredMorphIndex(storageKey: string): number | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(storageKey);
    if (raw === null) return null;
    const parsed = Number.parseInt(raw, 10);
    return Number.isFinite(parsed) && parsed >= 0 ? parsed : null;
  } catch {
    return null;
  }
}

function writeStoredMorphIndex(storageKey: string, index: number): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(storageKey, String(index));
  } catch {
    // Ignore storage errors
  }
}

export function Assistant() {
  useDocumentTitle('Talk with Mickey');
  const { activeLanguage, setActiveLanguage, settings, historyItems, backendStatus } =
    useAppContext();
  const {
    messages,
    avatarState,
    avatarExpression,
    mouthOpenness,
    lipSyncFrame,
    playback,
    activeSubtitle,
    subtitleSource,
    isSubtitleFaded,
    toggleSubtitles,
    isMicListening,
    isHandsFreeActive,
    isMicSupported,
    interimTranscript,
    micError,
    micLocaleNote,
    dismissMicError,
    toggleMic,
    isLoading,
    error,
    sendMessage,
    retryLastMessage,
    dismissError,
    loadConversation,
    playLatestReply,
    speakSpecificMessage,
    pauseSpeech,
    resumeSpeech,
    stopSpeech,
    toggleMute,
    setPlaybackRate,
    clearConversation,
  } = useConversation();

  const [showHistoryDrawer, setShowHistoryDrawer] = useState(false);
  const [testLipsActive, setTestLipsActive] = useState(false);
  const [testBlinkTrigger, setTestBlinkTrigger] = useState(0);
  const [mouthIndex, setMouthIndex] = useState<number | null>(() =>
    readStoredMorphIndex(MOUTH_INDEX_STORAGE_KEY),
  );
  const [blinkIndex, setBlinkIndex] = useState<number | null>(() =>
    readStoredMorphIndex(BLINK_INDEX_STORAGE_KEY),
  );
  const [avatarDiag, setAvatarDiag] = useState<AvatarDiagnostics>({
    morphMeshCount: 0,
    morphTargetCount: 0,
    mouthValue: 0,
    autoMouthIndex: null,
    autoBlinkIndex: null,
    morphTargets: [],
  });
  const [quickText, setQuickText] = useState('');
  const lastCompositionEndRef = useRef<number | null>(null);

  useEffect(() => {
    if (!testLipsActive) return;
    const timer = window.setTimeout(() => setTestLipsActive(false), 3000);
    return () => window.clearTimeout(timer);
  }, [testLipsActive]);

  useEffect(() => {
    if (avatarDiag.morphTargetCount <= 0) return;
    const maxIdx = avatarDiag.morphTargetCount - 1;

    if (mouthIndex === null && avatarDiag.autoMouthIndex !== null) {
      const clamped = Math.max(0, Math.min(maxIdx, avatarDiag.autoMouthIndex));
      setMouthIndex(clamped);
      writeStoredMorphIndex(MOUTH_INDEX_STORAGE_KEY, clamped);
    } else if (mouthIndex !== null && mouthIndex > maxIdx) {
      setMouthIndex(maxIdx);
      writeStoredMorphIndex(MOUTH_INDEX_STORAGE_KEY, maxIdx);
    }

    if (blinkIndex === null && avatarDiag.autoBlinkIndex !== null) {
      const clamped = Math.max(0, Math.min(maxIdx, avatarDiag.autoBlinkIndex));
      setBlinkIndex(clamped);
      writeStoredMorphIndex(BLINK_INDEX_STORAGE_KEY, clamped);
    } else if (blinkIndex !== null && blinkIndex > maxIdx) {
      setBlinkIndex(maxIdx);
      writeStoredMorphIndex(BLINK_INDEX_STORAGE_KEY, maxIdx);
    }
  }, [
    avatarDiag.autoBlinkIndex,
    avatarDiag.autoMouthIndex,
    avatarDiag.morphTargetCount,
    blinkIndex,
    mouthIndex,
  ]);

  const handleDiagnostics = useCallback((info: AvatarDiagnostics) => {
    setAvatarDiag((prev) => {
      if (
        prev.morphMeshCount === info.morphMeshCount &&
        prev.morphTargetCount === info.morphTargetCount &&
        prev.autoMouthIndex === info.autoMouthIndex &&
        prev.autoBlinkIndex === info.autoBlinkIndex &&
        Math.abs(prev.mouthValue - info.mouthValue) < 0.005
      ) {
        return prev;
      }
      return info;
    });
  }, []);

  const maxMorphIndex = Math.max(0, (avatarDiag.morphTargetCount || 41) - 1);
  const activeMouthIndex = mouthIndex ?? avatarDiag.autoMouthIndex ?? 0;
  const activeBlinkIndex = blinkIndex ?? avatarDiag.autoBlinkIndex ?? 0;

  const adjustMouthIndex = (delta: number) => {
    const next = Math.max(0, Math.min(maxMorphIndex, activeMouthIndex + delta));
    setMouthIndex(next);
    writeStoredMorphIndex(MOUTH_INDEX_STORAGE_KEY, next);
  };

  const adjustBlinkIndex = (delta: number) => {
    const next = Math.max(0, Math.min(maxMorphIndex, activeBlinkIndex + delta));
    setBlinkIndex(next);
    writeStoredMorphIndex(BLINK_INDEX_STORAGE_KEY, next);
  };

  const effectiveAvatarState = testLipsActive ? 'speaking' : avatarState;
  const effectiveMouthOpenness = testLipsActive ? Math.max(mouthOpenness, 0.78) : mouthOpenness;
  const isMicEngaged = isHandsFreeActive || isMicListening;

  const handleQuickSubmit = (event: FormEvent) => {
    event.preventDefault();
    const trimmed = quickText.trim();
    if (!trimmed || isLoading) return;
    setQuickText('');
    void sendMessage(trimmed);
  };

  const handleQuickKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key !== 'Enter') return;
    const nativeEvt = event.nativeEvent as unknown as {
      isComposing?: boolean;
      keyCode?: number;
      timeStamp?: number;
    };
    if (nativeEvt.isComposing || nativeEvt.keyCode === 229) {
      event.preventDefault();
      return;
    }
    if (
      lastCompositionEndRef.current !== null &&
      typeof nativeEvt.timeStamp === 'number' &&
      Math.abs(nativeEvt.timeStamp - lastCompositionEndRef.current) < 50
    ) {
      event.preventDefault();
      return;
    }
  };

  return (
    <div className="relative h-[calc(100dvh-4.25rem)] min-h-[560px] w-full overflow-hidden">
      {/* Full-Viewport 3D Avatar Face-to-Face Stage */}
      <div aria-label="Mickey 3D virtual companion stage" className="absolute inset-0">
        <HumanAvatar
          fullStage
          state={effectiveAvatarState}
          isSpeaking={testLipsActive || playback.isPlaying}
          expression={avatarExpression}
          rendererMode={settings.avatarRenderer}
          enableIdleMotion={settings.avatarIdleMotion}
          audioLevel={effectiveMouthOpenness}
          mouthOpenness={effectiveMouthOpenness}
          lipSyncFrame={lipSyncFrame}
          mouthMorphIndex={mouthIndex}
          blinkMorphIndex={blinkIndex}
          testBlinkTrigger={testBlinkTrigger}
          onDiagnostics={handleDiagnostics}
          isMicMuted={!isHandsFreeActive}
        />
      </div>

      {/* Top Subtle Overlay Bar */}
      <div className="pointer-events-none absolute inset-x-0 top-0 z-20 flex flex-wrap items-start justify-between gap-2 p-3 sm:p-5">
        <div className="pointer-events-auto flex flex-wrap items-center gap-2">
          <AvatarStatusPill
            state={effectiveAvatarState}
            personaMode="companion"
            isMicMuted={!isHandsFreeActive}
          />
          <div className="inline-flex flex-wrap items-center gap-2 rounded-full border border-[var(--border-subtle)] bg-white/85 px-3 py-1 text-[11px] font-medium text-[var(--ink-secondary)] shadow-2xs backdrop-blur-sm">
            <span>
              Morphs: {avatarDiag.morphMeshCount} &bull; Mouth: {avatarDiag.mouthValue.toFixed(2)}
            </span>
            <span className="h-3 w-px bg-[var(--border-subtle)]" aria-hidden="true" />
            <span className="inline-flex items-center gap-1">
              <span>Mouth #</span>
              <button
                type="button"
                onClick={() => adjustMouthIndex(-1)}
                disabled={activeMouthIndex <= 0}
                aria-label="Decrease mouth morph index"
                className="inline-flex h-4 w-4 items-center justify-center rounded bg-black/5 text-[11px] font-bold text-[#40343A] hover:bg-[var(--tint-lavender)] disabled:opacity-40 cursor-pointer"
              >
                -
              </button>
              <span className="min-w-[1.25rem] text-center font-mono font-semibold text-[#40343A]">
                {activeMouthIndex}
              </span>
              <button
                type="button"
                onClick={() => adjustMouthIndex(1)}
                disabled={activeMouthIndex >= maxMorphIndex}
                aria-label="Increase mouth morph index"
                className="inline-flex h-4 w-4 items-center justify-center rounded bg-black/5 text-[11px] font-bold text-[#40343A] hover:bg-[var(--tint-lavender)] disabled:opacity-40 cursor-pointer"
              >
                +
              </button>
            </span>
            <span className="h-3 w-px bg-[var(--border-subtle)]" aria-hidden="true" />
            <span className="inline-flex items-center gap-1">
              <span>Blink #</span>
              <button
                type="button"
                onClick={() => adjustBlinkIndex(-1)}
                disabled={activeBlinkIndex <= 0}
                aria-label="Decrease blink morph index"
                className="inline-flex h-4 w-4 items-center justify-center rounded bg-black/5 text-[11px] font-bold text-[#40343A] hover:bg-[var(--tint-lavender)] disabled:opacity-40 cursor-pointer"
              >
                -
              </button>
              <span className="min-w-[1.25rem] text-center font-mono font-semibold text-[#40343A]">
                {activeBlinkIndex}
              </span>
              <button
                type="button"
                onClick={() => adjustBlinkIndex(1)}
                disabled={activeBlinkIndex >= maxMorphIndex}
                aria-label="Increase blink morph index"
                className="inline-flex h-4 w-4 items-center justify-center rounded bg-black/5 text-[11px] font-bold text-[#40343A] hover:bg-[var(--tint-lavender)] disabled:opacity-40 cursor-pointer"
              >
                +
              </button>
            </span>
          </div>
          <button
            type="button"
            onClick={() => setTestLipsActive(true)}
            disabled={testLipsActive}
            className="rounded-full border border-[var(--border-control)] bg-white/85 px-2.5 py-1 text-[11px] font-semibold text-[#40343A] shadow-2xs backdrop-blur-sm hover:bg-[var(--tint-lavender)] disabled:opacity-60 cursor-pointer"
          >
            {testLipsActive ? 'Testing Lips...' : 'Test Lips (3s)'}
          </button>
          <button
            type="button"
            onClick={() => setTestBlinkTrigger((prev) => prev + 1)}
            className="rounded-full border border-[var(--border-control)] bg-white/85 px-2.5 py-1 text-[11px] font-semibold text-[#40343A] shadow-2xs backdrop-blur-sm hover:bg-[var(--tint-lavender)] cursor-pointer"
          >
            Test Blink
          </button>
          {!backendStatus.aiConnected && (
            <span className="rounded-full border border-[#DFABB9] bg-[#F5DDE5]/90 px-2.5 py-1 text-[11px] font-medium text-[#5E2438] backdrop-blur-sm">
              Backend offline (port 8000)
            </span>
          )}
        </div>

        <div className="pointer-events-auto flex flex-wrap items-center gap-2">
          <div className="w-44 sm:w-52 rounded-full bg-white/80 backdrop-blur-sm">
            <LanguageSelector
              compact
              value={activeLanguage}
              onChange={setActiveLanguage}
              label="Conversation language"
            />
          </div>
          <button
            type="button"
            onClick={toggleMute}
            aria-label={playback.isMuted ? 'Unmute Mickey voice' : 'Mute Mickey voice'}
            title={playback.isMuted ? 'Unmute Mickey voice' : 'Mute Mickey voice'}
            className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-[var(--border-control)] bg-white/85 text-[var(--ink-primary)] shadow-2xs backdrop-blur-sm hover:bg-white cursor-pointer"
          >
            {playback.isMuted ? (
              <VolumeX className="h-4 w-4 text-[#783C51]" aria-hidden="true" />
            ) : (
              <Volume2 className="h-4 w-4" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      {/* Floating Error / Mic Notice Toast */}
      {(error || micError) && (
        <div className="pointer-events-auto absolute bottom-36 left-1/2 z-20 w-[min(92vw,38rem)] -translate-x-1/2 space-y-2">
          {micError && (
            <div
              role="alert"
              className="flex items-center justify-between gap-2 rounded-2xl border border-[#DFABB9] bg-[#F5DDE5]/95 px-4 py-2.5 text-xs sm:text-sm text-[#5E2438] shadow-md backdrop-blur-md"
            >
              <span>{micError}</span>
              <button
                type="button"
                onClick={dismissMicError}
                aria-label="Dismiss microphone notice"
                className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full hover:bg-white/70 cursor-pointer"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          )}
          {error && (
            <div
              role="alert"
              className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#DFABB9] bg-[#F5DDE5]/95 px-4 py-2.5 text-xs sm:text-sm text-[#5E243A] shadow-md backdrop-blur-md"
            >
              <div className="flex items-center gap-2">
                <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{error.message}</span>
              </div>
              <div className="flex items-center gap-1.5">
                {error.retryable && (
                  <button
                    type="button"
                    onClick={() => void retryLastMessage()}
                    disabled={isLoading}
                    className="inline-flex items-center gap-1 rounded-full bg-[#40343A] px-3 py-1 text-xs font-semibold text-white hover:bg-[#2E2429] cursor-pointer"
                  >
                    <RotateCcw className="h-3 w-3" aria-hidden="true" />
                    <span>Retry</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={dismissError}
                  aria-label="Dismiss error alert"
                  className="inline-flex h-7 w-7 items-center justify-center rounded-full hover:bg-white/70 cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Cinema-Style Toggleable Live Subtitles Overlay */}
      {settings.showSubtitles && activeSubtitle && (
        <div
          aria-live="polite"
          className={`pointer-events-none absolute bottom-24 left-1/2 z-20 w-[min(92vw,42rem)] -translate-x-1/2 transition-all duration-500 ${
            isSubtitleFaded ? 'translate-y-1 opacity-0' : 'translate-y-0 opacity-100'
          }`}
        >
          <div className="rounded-2xl border border-white/15 bg-[#2A2025]/80 px-5 py-3 text-center text-sm sm:text-[15px] leading-relaxed text-white shadow-xl backdrop-blur-md">
            <span
              className={`mr-1.5 font-semibold ${
                subtitleSource === 'You' ? 'text-[#CBE8D6]' : 'text-[#F5DDE5]'
              }`}
            >
              {subtitleSource}:
            </span>
            <span>{activeSubtitle}</span>
          </div>
        </div>
      )}

      {/* Minimal Floating Bottom Control Bar */}
      <div className="pointer-events-auto absolute bottom-4 left-1/2 z-20 w-[min(95vw,44rem)] -translate-x-1/2">
        <form
          onSubmit={handleQuickSubmit}
          className="flex items-center gap-2 rounded-full border border-white/70 bg-white/88 px-2.5 py-1.5 shadow-xl backdrop-blur-md"
        >
          {/* Single Hands-Free Mic Mute / Unmute Toggle */}
          <button
            type="button"
            onClick={toggleMic}
            disabled={!isMicSupported || isLoading}
            aria-pressed={isMicEngaged}
            aria-label={isMicEngaged ? 'Mute hands-free microphone' : 'Unmute hands-free microphone'}
            title={isMicEngaged ? 'Hands-free mic active (click to mute)' : 'Mic muted (click for hands-free)'}
            className={`inline-flex h-10 shrink-0 items-center gap-2 rounded-full px-3.5 text-xs sm:text-sm font-semibold transition-all cursor-pointer disabled:opacity-45 ${
              isMicEngaged
                ? 'bg-[#DDEBE2] text-[#264733] ring-2 ring-[#8FBF9F]'
                : 'bg-[var(--bg-surface-soft)] text-[var(--ink-primary)] hover:bg-[var(--tint-lavender)]/45 border border-[var(--border-control)]'
            }`}
          >
            {isMicEngaged ? (
              <>
                <Mic className="h-4 w-4 animate-pulse" aria-hidden="true" />
                <span className="hidden sm:inline">
                  {isMicListening ? 'Listening' : 'Hands-Free'}
                </span>
                {isMicListening && (
                  <span className="inline-flex items-end gap-0.5 h-3" aria-hidden="true">
                    <span className="voice-wave-bar w-0.5 h-2 rounded-full bg-current" style={{ animationDelay: '0ms' }} />
                    <span className="voice-wave-bar w-0.5 h-3 rounded-full bg-current" style={{ animationDelay: '150ms' }} />
                    <span className="voice-wave-bar w-0.5 h-2 rounded-full bg-current" style={{ animationDelay: '300ms' }} />
                  </span>
                )}
              </>
            ) : (
              <>
                <MicOff className="h-4 w-4" aria-hidden="true" />
                <span className="hidden sm:inline">Mic Muted</span>
              </>
            )}
          </button>

          {/* Compact Inline Text Input (Stays Face-to-Face, Zero Redirect) */}
          <input
            type="text"
            value={quickText}
            onChange={(e) => setQuickText(e.target.value)}
            onKeyDown={handleQuickKeyDown}
            onCompositionEnd={(e) => {
              lastCompositionEndRef.current = e.nativeEvent.timeStamp;
            }}
            placeholder={
              interimTranscript
                ? `Hearing: "${interimTranscript}"`
                : 'Speak hands-free or type a message to Mickey...'
            }
            aria-label="Message to Mickey"
            className="min-w-0 flex-1 bg-transparent px-2 py-1.5 text-sm text-[var(--ink-primary)] placeholder:text-[var(--ink-secondary)]/85 focus:outline-none"
          />

          <button
            type="submit"
            disabled={!quickText.trim() || isLoading}
            aria-label="Send message"
            className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[var(--accent-brand-solid)] text-[var(--accent-brand-text)] transition-colors hover:bg-[var(--accent-brand-solid-hover)] disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
          >
            <Send className="h-4 w-4" aria-hidden="true" />
          </button>

          {/* Subtitles (CC) On / Off Toggle */}
          <button
            type="button"
            onClick={toggleSubtitles}
            aria-pressed={settings.showSubtitles}
            aria-label={settings.showSubtitles ? 'Turn subtitles off' : 'Turn subtitles on'}
            title={settings.showSubtitles ? 'Subtitles On (CC)' : 'Subtitles Off'}
            className={`inline-flex h-10 shrink-0 items-center gap-1 rounded-full border px-3 text-xs font-semibold transition-colors cursor-pointer ${
              settings.showSubtitles
                ? 'border-[#C5B1E3] bg-[var(--tint-lavender)] text-[#40343A]'
                : 'border-[var(--border-control)] bg-[var(--bg-surface-soft)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
            }`}
          >
            {settings.showSubtitles ? (
              <Captions className="h-4 w-4" aria-hidden="true" />
            ) : (
              <CaptionsOff className="h-4 w-4" aria-hidden="true" />
            )}
            <span>CC</span>
          </button>

          {/* Discreet Optional Chat History Drawer Button */}
          <button
            type="button"
            onClick={() => setShowHistoryDrawer(true)}
            aria-expanded={showHistoryDrawer}
            aria-label="Open chat history drawer"
            title="Chat history & voice controls"
            className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[var(--border-control)] bg-[var(--bg-surface-soft)] text-[var(--ink-primary)] hover:bg-[var(--tint-cream)] cursor-pointer"
          >
            <History className="h-4 w-4" aria-hidden="true" />
          </button>
        </form>
      </div>

      {/* Optional Slide-Over Chat & History Drawer (Closed by Default, Never Auto-Opened) */}
      {showHistoryDrawer && (
        <div className="fixed inset-0 z-40 flex justify-end bg-black/25 backdrop-blur-[1px]">
          <button
            type="button"
            aria-label="Close history drawer backdrop"
            onClick={() => setShowHistoryDrawer(false)}
            className="flex-1 cursor-default"
          />
          <aside
            aria-label="Conversation transcript and history drawer"
            className="flex h-full w-full max-w-md flex-col border-l border-[var(--border-subtle)] bg-[var(--bg-surface)] shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-[var(--border-subtle)] px-4 py-3">
              <div>
                <h2 className="font-display text-lg font-semibold text-[var(--ink-primary)]">
                  Conversation &amp; History
                </h2>
                <p className="text-xs text-[var(--ink-secondary)]">
                  Transcripts, audio controls &amp; saved threads
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowHistoryDrawer(false)}
                aria-label="Close drawer"
                className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] text-[var(--ink-primary)] hover:bg-[var(--tint-blush)]/50 cursor-pointer"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div className="border-b border-[var(--border-subtle)] p-3">
              <AudioPlaybackControls
                playback={playback}
                onPlay={playLatestReply}
                onPause={pauseSpeech}
                onResume={resumeSpeech}
                onStop={stopSpeech}
                onToggleMute={toggleMute}
                onRateChange={setPlaybackRate}
              />
            </div>

            <div className="flex min-h-0 flex-1 flex-col bg-[var(--bg-surface-soft)]">
              <ChatMessageList
                messages={messages}
                isThinking={isLoading}
                speakingMessageId={playback.isPlaying ? playback.activeMessageId : null}
                isSpeechSupported={playback.isSupported}
                onSpeakMessage={speakSpecificMessage}
                onStopSpeaking={stopSpeech}
              />

              <ChatComposer
                onSend={(text) => void sendMessage(text)}
                isBusy={isLoading}
                isMicActive={isMicEngaged}
                onToggleMic={toggleMic}
                interimTranscript={interimTranscript}
                micError={micError}
                onDismissMicError={dismissMicError}
                micLocaleNote={micLocaleNote}
                isMicSupported={isMicSupported}
                enterToSend={settings.enterToSend}
              />
            </div>

            <div className="max-h-56 overflow-y-auto border-t border-[var(--border-subtle)] p-3">
              <ConversationHistoryPanel
                items={historyItems}
                onQuickPrompt={(prompt) => {
                  void sendMessage(prompt);
                  setShowHistoryDrawer(false);
                }}
                onSelectThread={(convId) => void loadConversation(convId)}
                onClearConversation={() => clearConversation()}
              />
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}
