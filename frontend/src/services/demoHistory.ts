import type { HistoryItem } from '../types/history';

export const SAMPLE_HISTORY_ITEMS: HistoryItem[] = [
  {
    id: 'sample-conv-1',
    kind: 'conversation',
    title: 'Understanding Binary Search with Everyday Analogies',
    language: 'en',
    preview:
      'Explored how sorted lists cut lookup steps in half, plus a quick dry-run example for interview prep.',
    messageCount: 8,
    updatedAt: 'Today, 2:15 PM',
    durationLabel: '7 min',
    isSampleData: true,
    snippetMessages: [
      { speaker: 'You', text: 'Can you explain binary search in a simple way without heavy math?' },
      {
        speaker: 'Mickey',
        text: 'Picture opening a thick dictionary right in the middle — if your word comes later, you instantly set aside the entire first half.',
      },
    ],
  },
  {
    id: 'sample-int-1',
    kind: 'interview',
    title: 'Technical Mock — Software Developer Intern',
    language: 'en',
    preview:
      'Intermediate 20-minute round covering project trade-offs, debugging habits, and clean code structure.',
    messageCount: 6,
    updatedAt: 'Yesterday',
    durationLabel: '20 min',
    sampleScore: 84,
    isSampleData: true,
    snippetMessages: [
      { speaker: 'Mickey', text: 'Walk me through a project decision where you had to weigh a clear trade-off.' },
      { speaker: 'You', text: 'I chose server-side pagination over loading all records upfront so initial render stayed quick.' },
    ],
  },
  {
    id: 'sample-conv-2',
    kind: 'conversation',
    title: 'Internship Resume Storytelling in Hinglish',
    language: 'hi-Latn',
    preview:
      'Projects ko concise aur impact-focused kaise likhein, with clearer action verbs and realistic examples.',
    messageCount: 10,
    updatedAt: '2 days ago',
    durationLabel: '11 min',
    isSampleData: true,
    snippetMessages: [
      { speaker: 'You', text: 'Mickey, mere resume ke project bullets thode generic lag rahe hain. Kaise improve karun?' },
      {
        speaker: 'Mickey',
        text: 'Har bullet ko 3 parts mein rakho: kya banaya, kaunsa challenge solve kiya, aur measurable result kya raha.',
      },
    ],
  },
  {
    id: 'sample-int-2',
    kind: 'interview',
    title: 'Behavioral Mock — Data Analyst',
    language: 'hi',
    preview:
      'हिंदी अभ्यास सत्र: टीम में स्पष्ट संवाद, प्राथमिकता तय करना और डेटा से जुड़ी चुनौती समझाना।',
    messageCount: 5,
    updatedAt: '4 days ago',
    durationLabel: '10 min',
    sampleScore: 87,
    isSampleData: true,
    snippetMessages: [
      { speaker: 'Mickey', text: 'किसी ऐसी स्थिति के बारे में बताएं जब डेटा में अधूरी जानकारी के बावजूद आपको निर्णय लेना पड़ा।' },
      { speaker: 'You', text: 'मैंने पहले टीम के साथ मुख्य मेट्रिक्स तय किए और संभावित सीमाओं को साफ नोट किया।' },
    ],
  },
];
