export type Star7JobState = 'queued' | 'running' | 'completed' | 'cancelled' | 'failed';

export interface Star7Job {
  id: string;
  state: Star7JobState;
  completed: number;
  total: number;
  errors: number;
  message: string;
  log: string[];
  fileName?: string;
  createdAt: string;
  completedAt?: string;
}
