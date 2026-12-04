import { Component, computed, inject, signal } from '@angular/core';
import {
  IonCard,
  IonCardContent,
  IonCardHeader,
  IonCardSubtitle,
  IonCardTitle,
  IonCol,
  IonContent,
  IonGrid,
  IonHeader,
  IonIcon,
  IonItem,
  IonLabel,
  IonList,
  IonRow,
  IonSelect,
  IonSelectOption,
  IonTitle,
  IonToolbar,
} from '@ionic/angular';
import { addIcons } from 'ionicons';
import {
  bookOutline,
  checkmarkCircleOutline,
  filmOutline,
  hourglassOutline,
  libraryOutline,
  pricetagOutline,
  star,
  statsChartOutline,
  timeOutline,
} from 'ionicons/icons';

import type { MediaItem, MediaType } from '../models/media-item.model';
import { Storage } from '../services/storage';

@Component({
  selector: 'app-tab3',
  templateUrl: 'tab3.page.html',
  styleUrls: ['tab3.page.scss'],
  standalone: true,
  imports: [
    IonHeader,
    IonToolbar,
    IonTitle,
    IonContent,
    IonGrid,
    IonRow,
    IonCol,
    IonCard,
    IonCardHeader,
    IonCardTitle,
    IonCardSubtitle,
    IonCardContent,
    IonList,
    IonItem,
    IonIcon,
    IonLabel,
    IonSelect,
    IonSelectOption,
  ],
})
export class Tab3Page {
  private storage = inject(Storage);

  items = signal<MediaItem[]>([]);
  breakdownFilter = signal<'all' | MediaType>('all');

  totalItems = computed(() => this.items().length);
  completedCount = computed(() => this.items().filter((i) => i.status === 'completed').length);

  totalPagesRead = computed(() =>
    this.items()
      .filter((i) => i.type === 'book' && i.status === 'completed')
      .reduce((sum, item) => sum + (item.pages || 0), 0),
  );

  totalWatchHours = computed(() => {
    const totalMinutes = this.items()
      .filter((i) => (i.type === 'movie' || i.type === 'series') && i.status === 'completed')
      .reduce((sum, item) => sum + (item.durationMinutes || 0), 0);
    return Math.round(totalMinutes / 60);
  });


  booksCount = computed(() => this.items().filter((i) => i.type === 'book').length);
  moviesCount = computed(() => this.items().filter((i) => i.type === 'movie').length);
  seriesCount = computed(() => this.items().filter((i) => i.type === 'series').length);

  
  filteredItems = computed(() => {
    const filter = this.breakdownFilter();
    const all = this.items();
    return filter === 'all' ? all : all.filter((i) => i.type === filter);
  });

  plannedCount = computed(
    () => this.filteredItems().filter((i) => i.status === 'planned').length,
  );
  inProgressCount = computed(
    () => this.filteredItems().filter((i) => i.status === 'in_progress').length,
  );
  filteredCompletedCount = computed(
    () => this.filteredItems().filter((i) => i.status === 'completed').length,
  );

  favoriteGenre = computed(() => {
    const counts = new Map<string, number>();
    for (const item of this.filteredItems()) {
      if (item.genre) {
        counts.set(item.genre, (counts.get(item.genre) || 0) + 1);
      }
    }

    let topGenre: string | null = null;
    let maxCount = 0;
    for (const [genre, count] of counts.entries()) {
      if (count > maxCount) {
        maxCount = count;
        topGenre = genre;
      }
    }
    return topGenre;
  });

  ratedItemsCount = computed(
    () => this.filteredItems().filter((i) => i.rating !== undefined).length,
  );

  averageRating = computed(() => {
    const rated = this.filteredItems().filter((i) => i.rating !== undefined);
    if (rated.length === 0) {
      return null;
    }
    const sum = rated.reduce((acc, item) => acc + (item.rating || 0), 0);
    return (sum / rated.length).toFixed(1);
  });

  constructor() {
    addIcons({
      statsChartOutline,
      libraryOutline,
      timeOutline,
      hourglassOutline,
      checkmarkCircleOutline,
      bookOutline,
      filmOutline,
      star,
      pricetagOutline,
    });
  }

  async ionViewWillEnter(): Promise<void> {
    const data = await this.storage.getItems();
    this.items.set(data);
  }

  onBreakdownFilterChange(event: CustomEvent): void {
    this.breakdownFilter.set(event.detail.value as 'all' | MediaType);
  }
}