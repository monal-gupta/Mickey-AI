import { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  PanelRightClose,
  PanelRightOpen,
  RotateCcw,
  Sparkles,
  X,
} from 'lucide-react';
import { useAppContext } from '../context/AppContext';
import { useConversation } from '../hooks/useConversation';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import { HumanAvatar } from '../components/avatar/HumanAvatar';
import { ChatMessageList } from '../components/chat/ChatMessageList';
import { ChatComposer } from '../components/chat/ChatComposer';
import { ConversationHistoryPanel } from '../components/chat/ConversationHistoryPanel';
import { AudioPlaybackControls } from '../components/voice/AudioPlaybackControls';
import { LanguageSelector } from '../components/common/LanguageSelector';
import { DemoNotice } from '../components/common/DemoNotice';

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
    isMicListening,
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

  const [showSidePanel, setShowSidePanel] = useState(true);
  const [testLipsActive, setTestLipsActive] = useState(false);
  const [avatarDiag, setAvatarDiag] = useState({ morphMeshCount: 0, mouthValue: 0 });

  useEffect(() => {
    if (!testLipsActive) return;
    const timer = window.setTimeout(() => setTestLipsActive(false), 3000);
    return () => window.clearTimeout(timer);
  }, [testLipsActive]);

  const handleDiagnostics = useCallback(
    (info: { morphMeshCount: number; mouthValue: number }) => {
      setAvatarDiag(info);
    },
    [],
  );

  const effectiveAvatarState = testLipsActive ? 'speaking' : avatarState;
  const effectiveMouthOpenness = testLipsActive ? Math.max(mouthOpenness, 0.78) : mouthOpenness;

  return (
    <div className="mx-auto max-w-6xl space-y-5 px-4 py-6 sm:px-6 lg:px-8">
      {/* Top Bar */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[var(--ink-primary)]">
            Talk with Mickey
          </h1>
          <p className="mt-1 text-sm text-[var(--ink-secondary)]">
            Speak or write naturally—switch languages anytime without losing your conversation.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="w-56 sm:w-64">
            <LanguageSelector
              compact
              value={activeLanguage}
              onChange={setActiveLanguage}
              label="Conversation language"
            />
          </div>
          <button
            type="button"
            onClick={() => setShowSidePanel((prev) => !prev)}
            aria-expanded={showSidePanel}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full border border-[var(--border-control)] bg-[var(--bg-surface)] px-3.5 py-1.5 text-xs font-semibold text-[var(--ink-primary)] hover:bg-[var(--bg-surface-soft)] cursor-pointer"
          >
            {showSidePanel ? (
              <>
                <PanelRightClose className="h-4 w-4" aria-hidden="true" />
                <span>Hide Panel</span>
              </>
            ) : (
              <>
                <PanelRightOpen className="h-4 w-4" aria-hidden="true" />
                <span>History &amp; Ideas</span>
              </>
            )}
          </button>
        </div>
      </div>

      <DemoNotice
        tone={backendStatus.aiConnected ? 'sage' : 'lavender'}
        title={
          backendStatus.aiConnected
            ? 'Live Gemini Chat + Browser Voice & 3D Lip-Sync Active'
            : 'Voice & Chat Ready (Start Backend on Port 8000)'
        }
        message={
          backendStatus.aiConnected
            ? 'Mickey responds in real time via Gemini, speaks with your browser female voice, listens via your microphone, and animates mouth vowels from speech boundaries and cadence.'
            : 'Start the FastAPI backend on port 8000 for live Gemini replies. Browser voice playback and speech recognition are ready right in this tab.'
        }
      />

      {/* Main Conversational Stage + History Panel */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-stretch">
        {/* Left/Main Area: Avatar Stage + Chat Thread */}
        <div
          className={`flex flex-col gap-5 ${
            showSidePanel ? 'lg:col-span-8' : 'lg:col-span-12'
          }`}
        >
          {/* Dedicated 3D Avatar Stage */}
          <section
            aria-label="Mickey virtual companion avatar"
            className="flex flex-col items-center gap-4 rounded-[1.75rem] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 sm:p-6 shadow-[var(--shadow-card)]"
          >
            <div className="flex w-full flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--ink-secondary)]">
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                <span>
                  {settings.avatarRenderer === 'three-stage-preview'
                    ? '3D Avatar • Boundary & Cadence Lip-Sync'
                    : '2D Editorial Portrait Fallback'}
                </span>
              </span>

              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-full bg-[var(--bg-surface-soft)] px-2.5 py-1 text-[11px] font-medium text-[var(--ink-secondary)] border border-[var(--border-subtle)]">
                  State: {effectiveAvatarState} &bull; Morphs: {avatarDiag.morphMeshCount} &bull; Mouth: {avatarDiag.mouthValue.toFixed(2)}
                </span>
                <button
                  type="button"
                  onClick={() => setTestLipsActive(true)}
                  disabled={testLipsActive}
                  className="rounded-full border border-[var(--border-control)] bg-[var(--tint-lavender)]/60 px-2.5 py-1 text-[11px] font-semibold text-[#40343A] hover:bg-[var(--tint-lavender)] disabled:opacity-60 cursor-pointer"
                >
                  {testLipsActive ? 'Testing Lips...' : 'Test Lips (3s)'}
                </button>
                <span className="rounded-full bg-[var(--bg-surface-soft)] px-3 py-1 text-[11px] font-medium text-[var(--ink-secondary)] border border-[var(--border-subtle)]">
                  {settings.autoSpeakReplies && !playback.isMuted
                    ? 'Auto-Speak On'
                    : 'Auto-Speak Muted'}
                </span>
              </div>
            </div>

            <HumanAvatar
              state={effectiveAvatarState}
              expression={avatarExpression}
              rendererMode={settings.avatarRenderer}
              enableIdleMotion={settings.avatarIdleMotion}
              audioLevel={effectiveMouthOpenness}
              mouthOpenness={effectiveMouthOpenness}
              lipSyncFrame={lipSyncFrame}
              onDiagnostics={handleDiagnostics}
              subtitleText={settings.showSubtitles ? activeSubtitle : undefined}
              size="md"
            />

            <div className="w-full max-w-xl">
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
          </section>

          {/* Conversation Thread, Error Alert & Composer */}
          <section
            aria-label="Conversation transcript and composer"
            className="flex min-h-[420px] flex-col rounded-[1.75rem] border border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] shadow-[var(--shadow-card)]"
          >
            <ChatMessageList
              messages={messages}
              isThinking={isLoading}
              speakingMessageId={playback.isPlaying ? playback.activeMessageId : null}
              isSpeechSupported={playback.isSupported}
              onSpeakMessage={speakSpecificMessage}
              onStopSpeaking={stopSpeech}
            />

            {error && (
              <div
                role="alert"
                className="mx-3 mb-3 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#DFABB9] bg-[#F5DDE5] px-4 py-3 text-sm text-[#5E2438] sm:mx-4"
              >
                <div className="flex items-start gap-2.5">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                  <p className="leading-relaxed">{error.message}</p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {error.retryable && (
                    <button
                      type="button"
                      onClick={() => void retryLastMessage()}
                      disabled={isLoading}
                      className="inline-flex min-h-[34px] items-center gap-1.5 rounded-full bg-[#40343A] px-3.5 py-1 text-xs font-semibold text-[#FFFFFF] hover:bg-[#2E2429] disabled:opacity-50 cursor-pointer"
                    >
                      <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Retry</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={dismissError}
                    aria-label="Dismiss error alert"
                    className="inline-flex min-h-[34px] min-w-[34px] items-center justify-center rounded-full border border-[#CFA0AE] bg-[#FFFFFF]/70 text-[#5E2438] hover:bg-[#FFFFFF] cursor-pointer"
                  >
                    <X className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              </div>
            )}

            <ChatComposer
              onSend={(text) => void sendMessage(text)}
              isBusy={isLoading}
              isMicActive={isMicListening}
              onToggleMic={toggleMic}
              interimTranscript={interimTranscript}
              micError={micError}
              onDismissMicError={dismissMicError}
              micLocaleNote={micLocaleNote}
              isMicSupported={isMicSupported}
              enterToSend={settings.enterToSend}
            />
          </section>
        </div>

        {/* Right Conversation History & Starters Panel */}
        {showSidePanel && (
          <div className="lg:col-span-4">
            <ConversationHistoryPanel
              items={historyItems}
              onQuickPrompt={(prompt) => void sendMessage(prompt)}
              onSelectThread={(convId) => void loadConversation(convId)}
              onClearConversation={() => clearConversation()}
            />
          </div>
        )}
      </div>
    </div>
  );
}
