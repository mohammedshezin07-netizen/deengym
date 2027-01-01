import type { StoryScene } from '../components/StoryIllustration';

export interface ProphetVocabTerm {
  term: string;
  arabic?: string;
  meaning: string;
}

export type ProphetStoryBlock =
  | {
      type: 'narrative';
      /** Supports inline tappable vocabulary tokens like `{{term:Sabr}}`. */
      text: string;
    }
  | {
      type: 'quoteBox';
      source: string;
      text: string;
      note?: string;
    }
  | {
      type: 'reflection';
      title: string;
      prompt: string;
      lesson: string;
    };

export interface ProphetDua {
  arabic: string;
  transliteration: string;
  meaning: string;
  context: string;
  source?: string;
}

export interface ProphetQuizQuestion {
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export interface ProphetEpisode {
  episodeNumber: number;
  title: string;
  estimatedReadMinutes: number;
  keyQuranRefs: string[];
  illustrationId: StoryScene;
  vocab: Record<string, ProphetVocabTerm>;
  storyBlocks: ProphetStoryBlock[];
  duaOfTheProphet?: ProphetDua | null;
  quiz: ProphetQuizQuestion[];
}

export interface ProphetDocument {
  number: number;
  id: string;
  slug: string;
  filename: string;
  name: string;
  arabicName: string;
  title: string;
  era: string;
  isUluAlAzm: boolean;
  summary: string;
  coverScene: StoryScene;
  episodeCount: number;
  totalWords: number;
  totalMinutes: number;
  episodes: ProphetEpisode[];
}

export interface ProphetIndexEntry {
  number: number;
  id: string;
  slug: string;
  filename: string;
  name: string;
  arabicName: string;
  title: string;
  era: string;
  isUluAlAzm: boolean;
  summary: string;
  coverScene: StoryScene;
  episodeCount: number;
  totalWords: number;
  totalMinutes: number;
}

export interface ProphetIndexFile {
  updatedAt: string;
  completedCount: number;
  totalEpisodes: number;
  totalWords: number;
  prophets: ProphetIndexEntry[];
}
