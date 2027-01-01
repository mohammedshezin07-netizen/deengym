import type { StoryScene } from '../components/StoryIllustration';

export interface BookQuoteBox {
  text: string;
  source: string;
}

export interface BookPage {
  pageNumber: number;
  title: string;
  body: string;
  quoteBox?: BookQuoteBox;
}

export interface BookQuizQuestion {
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export interface BookChapter {
  chapterNumber: number;
  title: string;
  subtitle: string;
  illustrationId: StoryScene;
  readMinutes: number;
  pages: BookPage[];
  quiz: BookQuizQuestion[];
}

export interface BookDocument {
  id: string;
  title: string;
  subtitle: string;
  category: 'seerah' | 'quran';
  description: string;
  coverScene: StoryScene;
  chapters: BookChapter[];
}

export interface BookCatalogEntry {
  id: string;
  title: string;
  subtitle: string;
  category: 'seerah' | 'quran';
  description: string;
  coverScene: StoryScene;
  chapterCount: number;
  totalWords: number;
  totalMinutes: number;
  filename: string;
}

export interface BookCatalogIndex {
  updatedAt: string;
  books: BookCatalogEntry[];
}
