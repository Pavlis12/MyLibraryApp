import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import {
  AlertController,
  IonBadge,
  IonButton,
  IonButtons,
  IonContent,
  IonHeader,
  IonIcon,
  IonItem,
  IonLabel,
  IonList,
  IonModal,
  IonSelect,
  IonSelectOption,
  IonTextarea,
  IonThumbnail,
  IonTitle,
  IonToolbar,
  ToastController, IonSegment, IonSegmentButton } from '@ionic/angular';
import { addIcons } from 'ionicons';
import {
  bookOutline,
  filmOutline,
  libraryOutline,
  star,
  starOutline,
  trashOutline,
  tvOutline,
} from 'ionicons/icons';

import type { MediaItem, ProgressStatus } from '../models/media-item.model';
import { Storage } from '../services/storage';

@Component({
  selector: 'app-tab1',
  templateUrl: 'tab1.page.html',
  styleUrls: ['tab1.page.scss'],
  standalone: true,
  imports: [IonSegmentButton, IonSegment, 
    FormsModule,
    IonHeader,
    IonToolbar,
    IonTitle,
    IonSelect,
    IonSelectOption,
    IonLabel,
    IonContent,
    IonList,
    IonItem,
    IonThumbnail,
    IonBadge,
    IonIcon,
    IonModal,
    IonButtons,
    IonButton,
    IonTextarea,
  ],
})
export class Tab1Page {
  private storage = inject(Storage);
  private toastCtrl = inject(ToastController);
  private alertCtrl = inject(AlertController);

  // Všechny uložené položky a aktuálně vybraný filtr
  items = signal<MediaItem[]>([]);
  selectedFilter = signal<'all' | ProgressStatus>('all');

  // Stav pro modální okno s detailem položky
  isModalOpen = signal(false);
  selectedItem = signal<MediaItem | null>(null);

  // Automaticky přepočítaný seznam podle zvoleného filtru
  filteredItems = computed(() => {
    const filter = this.selectedFilter();
    const all = this.items();
    if (filter === 'all') {
      return all;
    }
    return all.filter((item) => item.status === filter);
  });

  constructor() {
    addIcons({
      libraryOutline,
      star,
      starOutline,
      trashOutline,
      bookOutline,
      filmOutline,
      tvOutline,
    });
  }

  // Spustí se pokaždé při přepnutí na záložku Library
  async ionViewWillEnter(): Promise<void> {
    await this.loadItems();
  }

  private async loadItems(): Promise<void> {
    const data = await this.storage.getItems();
    this.items.set(data);
  }

  onFilterChange(event: CustomEvent): void {
    this.selectedFilter.set(event.detail.value as 'all' | ProgressStatus);
  }

  openDetail(item: MediaItem): void {
    // Vytvoříme kopii objektu, aby se změny projevily až po kliknutí na Save Changes
    this.selectedItem.set({ ...item });
    this.isModalOpen.set(true);
  }

  closeDetail(): void {
    this.isModalOpen.set(false);
    this.selectedItem.set(null);
  }

  setStatus(status: ProgressStatus): void {
    this.selectedItem.update((curr) => (curr ? { ...curr, status } : null));
  }

  setRating(rating: number): void {
    this.selectedItem.update((curr) => {
      if (!curr) {
        return null;
      }
      const newRating = curr.rating === rating ? undefined : rating;
      return { ...curr, rating: newRating };
    });
  }
  async saveDetail(): Promise<void> {
    const item = this.selectedItem();
    if (!item) {
      return;
    }

    await this.storage.updateItem(item);
    await this.loadItems();
    this.closeDetail();
    await this.showToast('Changes saved', 'success');
  }

  async confirmDelete(): Promise<void> {
    const item = this.selectedItem();
    if (!item) {
      return;
    }

    const alert = await this.alertCtrl.create({
      header: 'Remove from library?',
      message: `Do you really want to delete "${item.title}"?`,
      buttons: [
        { text: 'Cancel', role: 'cancel' },
        {
          text: 'Delete',
          role: 'destructive',
          handler: () => {
            void this.deleteItem(item.id);
          },
        },
      ],
    });
    await alert.present();
  }

  private async deleteItem(id: string): Promise<void> {
    await this.storage.deleteItem(id);
    await this.loadItems();
    this.closeDetail();
    await this.showToast('Removed from library', 'medium');
  }

  formatStatus(status: ProgressStatus): string {
    switch (status) {
      case 'planned':
        return 'Planned';
      case 'in_progress':
        return 'In Progress';
      case 'completed':
        return 'Completed';
    }
  }

  getStatusColor(status: ProgressStatus): string {
    switch (status) {
      case 'planned':
        return 'medium';
      case 'in_progress':
        return 'warning';
      case 'completed':
        return 'success';
    }
  }

  private async showToast(message: string, color: string): Promise<void> {
    const toast = await this.toastCtrl.create({
      message,
      duration: 2000,
      color,
      cssClass: 'above-tabs-toast',
    });
    await toast.present();
  }
}