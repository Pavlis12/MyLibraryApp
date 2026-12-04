export type MediaType = 'book' | 'movie' | 'series';
export type ProgressStatus = 'planned' | 'in_progress' | 'completed';

export interface MediaItem {
  id: string;               
  type: MediaType;
  title: string;
  creator: string;          
  coverUrl?: string;         
  pages?: number;             
  durationMinutes?: number;   
  genre?: string;
  status: ProgressStatus;
  rating?: number;            
  note?: string;
}