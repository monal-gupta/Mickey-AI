import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import type { AppSettings, ThemeSurface } from '../types/settings';
import type { LanguageCode } from '../types/language';
import type {
  InterviewAnswerEntry,
  InterviewConfig,
  InterviewEvaluationReport,
} from '../types/interview';
import type { HistoryItem } from '../types/history';
import { SAMPLE_HISTORY_ITEMS } from '../services/demoHistory';
import {
  checkBackendHealth,
  fetchHistoryEntries,
  type BackendHealthStatus,
} from '../services/apiClient';
import { useLocalStorage } from '../hooks/useLocalStorage';
import {
  useSpeechSynthesis,
  type SpeechSynthesisController,
} from '../hooks/useSpeechSynthesis';

const DEFAULT_SETTINGS: AppSettings = {
  preferredLanguage: 'auto',
  autoDetectLanguage: true,
  hinglishNaturalBlend: true,
  voicePersona: 'warm-friendly',
  preferredVoiceURI: 'auto',
  speakingRate: 1,
  autoSpeakReplies: true,
  micSensitivityPreview: 72,
  avatarRenderer: 'three-stage-preview',
  avatarIdleMotion: true,
  avatarWarmExpressions: true,
  themeSurface: 'warm-cream',
  themeAccent: 'lavender',
  typographyScale: 'comfortable',
  showSubtitles: true,
  enterToSend: true,
  saveLocalDemoHistory: true,
};

const DEFAULT_INTERVIEW_CONFIG: InterviewConfig = {
  interviewType: 'Technical',
  jobRolePreset: 'Software Developer Intern',
  customJobRole: '',
  difficulty: 'Intermediate',
  experienceLevel: 'Student / Fresher',
  numQuestions: 5,
  language: 'en',
  durationMinutes: 20,
};

interface AppContextValue {
  settings: AppSettings;
  updateSettings: (patch: Partial<AppSettings>) => void;
  resetSettings: () => void;
  activeLanguage: LanguageCode;
  setActiveLanguage: (code: LanguageCode) => void;
  interviewConfig: InterviewConfig;
  setInterviewConfig: (config: InterviewConfig) => void;
  interviewAnswers: InterviewAnswerEntry[];
  setInterviewAnswers: (answers: InterviewAnswerEntry[]) => void;
  activeInterviewReport: InterviewEvaluationReport | null;
  setActiveInterviewReport: (report: InterviewEvaluationReport | null) => void;
  savedInterviewReports: InterviewEvaluationReport[];
  saveInterviewReportLocal: (report: InterviewEvaluationReport) => void;
  deleteInterviewReportLocal: (reportId: string) => void;
  historyItems: HistoryItem[];
  addHistoryEntry: (item: HistoryItem) => void;
  removeLocalHistoryEntry: (id: string) => void;
  refreshHistory: () => Promise<void>;
  backendStatus: BackendHealthStatus;
  speech: SpeechSynthesisController;
}

const AppContext = createContext<AppContextValue | null>(null);

function syncColorSchemeMeta(surface: ThemeSurface) {
  if (typeof document === 'undefined') return;
  const meta = document.querySelector('meta[name="color-scheme"]');
  const schemeValue =
    surface === 'evening-cocoa' ? 'dark' : surface === 'system' ? 'light dark' : 'light';
  if (meta) {
    meta.setAttribute('content', schemeValue);
  }
  try {
    if (surface === 'system') {
      window.localStorage.setItem('mickey-color-scheme', 'light dark');
    } else {
      window.localStorage.setItem('mickey-color-scheme', schemeValue);
    }
  } catch {
    // Ignore storage errors
  }
}

export function AppProvider({ children }: { children: ReactNode }) {
  const [settings, setSettings] = useLocalStorage<AppSettings>(
    'mickey-ai-settings-v1',
    DEFAULT_SETTINGS,
  );

  // One-time upgrade for Day 2 (3D avatar default) and Day 3 (female auto-voice defaults)
  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      const migrated2 = window.localStorage.getItem('mickey-ai-day2-3d-default-v1');
      if (!migrated2) {
        window.localStorage.setItem('mickey-ai-day2-3d-default-v1', '1');
        setSettings((prev) => ({ ...prev, avatarRenderer: 'three-stage-preview' }));
      }
      const migrated3 = window.localStorage.getItem('mickey-ai-day3-voice-defaults-v1');
      if (!migrated3) {
        window.localStorage.setItem('mickey-ai-day3-voice-defaults-v1', '1');
        setSettings((prev) => ({
          ...prev,
          preferredVoiceURI: prev.preferredVoiceURI || 'auto',
          autoSpeakReplies: true,
        }));
      }
      const migratedCC = window.localStorage.getItem('mickey-ai-cc-default-v1');
      if (!migratedCC) {
        window.localStorage.setItem('mickey-ai-cc-default-v1', '1');
        setSettings((prev) => ({
          ...prev,
          showSubtitles: true,
        }));
      }
    } catch {
      // Ignore storage restrictions
    }
  }, [setSettings]);

  const [interviewConfig, setInterviewConfig] = useLocalStorage<InterviewConfig>(
    'mickey-ai-interview-config-v1',
    DEFAULT_INTERVIEW_CONFIG,
  );
  const normalizedInterviewConfig = useMemo<InterviewConfig>(
    () => ({
      ...DEFAULT_INTERVIEW_CONFIG,
      ...interviewConfig,
      experienceLevel: interviewConfig.experienceLevel ?? 'Student / Fresher',
      numQuestions: interviewConfig.numQuestions ?? 5,
    }),
    [interviewConfig],
  );
  const [interviewAnswers, setInterviewAnswers] = useState<InterviewAnswerEntry[]>([]);
  const [activeInterviewReport, setActiveInterviewReport] =
    useState<InterviewEvaluationReport | null>(null);
  const [savedInterviewReports, setSavedInterviewReports] = useLocalStorage<
    InterviewEvaluationReport[]
  >('mickey-ai-interview-reports-v1', []);
  const [localHistory, setLocalHistory] = useLocalStorage<HistoryItem[]>(
    'mickey-ai-demo-history-v1',
    [],
  );
  const [remoteHistory, setRemoteHistory] = useState<HistoryItem[] | null>(null);
  const [backendStatus, setBackendStatus] = useState<BackendHealthStatus>({
    reachable: false,
    phase: '1-foundation',
    aiConnected: false,
    speechConnected: false,
    databaseConnected: false,
  });

  const speech = useSpeechSynthesis({
    language: settings.preferredLanguage,
    preferredVoiceURI: settings.preferredVoiceURI || 'auto',
    rate: settings.speakingRate,
  });

  const refreshHistory = useCallback(async () => {
    const entries = await fetchHistoryEntries();
    if (entries !== null) {
      setRemoteHistory(entries);
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    checkBackendHealth(controller.signal).then((status) => {
      setBackendStatus(status);
      if (status.reachable) {
        fetchHistoryEntries(controller.signal).then((entries) => {
          if (entries !== null) setRemoteHistory(entries);
        });
      }
    });
    return () => controller.abort();
  }, []);

  useEffect(() => {
    if (typeof document === 'undefined') return;
    const root = document.documentElement;
    root.dataset.surface = settings.themeSurface;
    root.dataset.accent = settings.themeAccent;
    root.dataset.scale = settings.typographyScale;
    syncColorSchemeMeta(settings.themeSurface);
  }, [settings.themeSurface, settings.themeAccent, settings.typographyScale]);

  const updateSettings = useCallback(
    (patch: Partial<AppSettings>) => {
      setSettings((prev) => ({ ...prev, ...patch }));
    },
    [setSettings],
  );

  const resetSettings = useCallback(() => {
    setSettings(DEFAULT_SETTINGS);
  }, [setSettings]);

  const setActiveLanguage = useCallback(
    (code: LanguageCode) => {
      updateSettings({
        preferredLanguage: code,
        autoDetectLanguage: code === 'auto',
      });
    },
    [updateSettings],
  );

  const addHistoryEntry = useCallback(
    (item: HistoryItem) => {
      if (!settings.saveLocalDemoHistory) return;
      setLocalHistory((prev) =>
        [item, ...prev.filter((existing) => existing.id !== item.id)].slice(0, 15),
      );
    },
    [setLocalHistory, settings.saveLocalDemoHistory],
  );

  const removeLocalHistoryEntry = useCallback(
    (id: string) => {
      setLocalHistory((prev) =>
        prev.filter((existing) => existing.id !== id && existing.reportId !== id),
      );
    },
    [setLocalHistory],
  );

  const saveInterviewReportLocal = useCallback(
    (report: InterviewEvaluationReport) => {
      setActiveInterviewReport(report);
      setSavedInterviewReports((prev) =>
        [report, ...prev.filter((existing) => existing.reportId !== report.reportId)].slice(
          0,
          20,
        ),
      );
    },
    [setSavedInterviewReports],
  );

  const deleteInterviewReportLocal = useCallback(
    (reportId: string) => {
      setSavedInterviewReports((prev) =>
        prev.filter((existing) => existing.reportId !== reportId),
      );
      setActiveInterviewReport((prev) =>
        prev?.reportId === reportId ? null : prev,
      );
    },
    [setSavedInterviewReports],
  );

  const historyItems = useMemo(() => {
    if (remoteHistory !== null) {
      const remoteIds = new Set(remoteHistory.map((item) => item.id));
      const localOnly = localHistory.filter((item) => !remoteIds.has(item.id));
      return [...localOnly, ...remoteHistory];
    }
    return [...localHistory, ...SAMPLE_HISTORY_ITEMS];
  }, [localHistory, remoteHistory]);

  const value = useMemo<AppContextValue>(
    () => ({
      settings,
      updateSettings,
      resetSettings,
      activeLanguage: settings.preferredLanguage,
      setActiveLanguage,
      interviewConfig: normalizedInterviewConfig,
      setInterviewConfig,
      interviewAnswers,
      setInterviewAnswers,
      activeInterviewReport,
      setActiveInterviewReport,
      savedInterviewReports,
      saveInterviewReportLocal,
      deleteInterviewReportLocal,
      historyItems,
      addHistoryEntry,
      removeLocalHistoryEntry,
      refreshHistory,
      backendStatus,
      speech,
    }),
    [
      settings,
      updateSettings,
      resetSettings,
      setActiveLanguage,
      normalizedInterviewConfig,
      setInterviewConfig,
      interviewAnswers,
      activeInterviewReport,
      savedInterviewReports,
      saveInterviewReportLocal,
      deleteInterviewReportLocal,
      historyItems,
      addHistoryEntry,
      removeLocalHistoryEntry,
      refreshHistory,
      backendStatus,
      speech,
    ],
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useAppContext(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) {
    throw new Error('useAppContext must be used inside <AppProvider>');
  }
  return ctx;
}
