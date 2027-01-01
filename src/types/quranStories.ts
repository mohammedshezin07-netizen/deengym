import type { StoryScene } from '../components/StoryIllustration';

export type StoryTag = 'short' | 'prophets' | 'comfort' | 'guidance' | 'gratitude';

export interface StoryVocabTerm {
  term: string;
  arabic?: string;
  meaning: string;
}

export type QuranStoryBlock =
  | {
      type: 'narrative';
      /** Supports inline tappable vocabulary tokens like `{{term:Rabb}}`. */
      text: string;
    }
  | {
      type: 'quote';
      verseRef: string;
      text: string;
      note?: string;
    }
  | {
      type: 'historical';
      title: string;
      text: string;
    }
  | {
      type: 'reflection';
      prompt: string;
      encouragement: string;
    };

export interface QuranStoryEpisode {
  episodeNumber: number;
  title: string;
  verseRange: string;
  readMinutes: number;
  scene: StoryScene;
  vocab: Record<string, StoryVocabTerm>;
  blocks: QuranStoryBlock[];
}

export interface QuranStorySurah {
  surahNumber: number;
  name: string;
  englishName: string;
  meaning: string;
  revelation: 'Meccan' | 'Medinan';
  totalVerses: number;
  headline: string;
  summary: string;
  tags: StoryTag[];
  scene: StoryScene;
  episodes: QuranStoryEpisode[];
}

export interface QuranStoryIndexEntry {
  surahNumber: number;
  englishName: string;
  meaning: string;
  revelation: 'Meccan' | 'Medinan';
  totalVerses: number;
  headline: string;
  tags: StoryTag[];
  scene: StoryScene;
  episodeCount: number;
  totalMinutes: number;
}

export interface QuranStoryIndexFile {
  updatedAt: string;
  completedCount: number;
  surahs: QuranStoryIndexEntry[];
}
