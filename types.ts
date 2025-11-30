export enum ConnectionState {
  DISCONNECTED = 'DISCONNECTED',
  CONNECTING = 'CONNECTING',
  CONNECTED = 'CONNECTED',
  ERROR = 'ERROR',
}

export interface Topic {
  id: string;
  title: string;
  icon: string;
  description: string;
  promptContext: string;
  color: string;
}

export interface AudioVisualizerState {
  volume: number; // 0 to 1
  isActive: boolean;
}

export interface LessonProgress {
  [lessonId: string]: {
    isCompleted: boolean;
    timeSpentSeconds: number;
  };
}