import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Capacitor } from '@capacitor/core';
import { BarcodeScanner } from '@capacitor-mlkit/barcode-scanning';
import {
  IonBadge,
  IonButton,
  IonButtons,
  IonContent,
  IonHeader,
  IonIcon,
  IonInput,
  IonItem,
  IonLabel,
  IonList,
  IonModal,
  IonSearchbar,
  IonSelect,
  IonSelectOption,
  IonSpinner,
  IonThumbnail,
  IonTitle,
  IonToolbar,
  ToastController,
} from '@ionic/angular';
import { addIcons } from 'ionicons';
import { addOutline, barcodeOutline, imageOutline } from 'ionicons/icons';

import type { MediaItem, MediaType } from '../models/media-item.model';
import { Api } from '../services/api';
import { Storage } from '../services/storage';

@Component({
  selector: 'app-tab2',
  templateUrl: 'tab2.page.html',
  styleUrls: ['tab2.page.scss'],
  standalone: true,
  imports: [
    FormsModule,
    IonHeader,
    IonToolbar,
    IonTitle,
    IonButtons,
    IonSelect,
    IonSelectOption,
    IonLabel,
    IonSearchbar,
    IonContent,
    IonSpinner,
    IonList,
    IonItem,
    IonThumbnail,
    IonBadge,
    IonButton,
    IonIcon,
    IonModal,
    IonInput,
  ],
})
export class Tab2Page {
  private api = inject(Api);
  private storage = inject(Storage);
  private toastCtrl = inject(ToastController);

  selectedCategory: 'all' | MediaType = 'all';
  searchQuery = '';
  results = signal<MediaItem[]>([]);
  isLoading = signal(false);
  savedIds = signal(new Set<string>());

  isAddModalOpen = signal(false);
  newBook: Partial<MediaItem> = {};

  private searchId = 0;
  private debounceTimer?: ReturnType<typeof setTimeout>;

  constructor() {
    addIcons({ barcodeOutline, addOutline, imageOutline });
  }

  async ionViewWillEnter(): Promise<void> {
    const items = await this.storage.getItems();
    this.savedIds.set(new Set(items.map((i) => i.id)));
  }

  onSearch(): void {
    clearTimeout(this.debounceTimer);
    this.debounceTimer = setTimeout(() => void this.search(), 300);
  }

  private async search(): Promise<void> {
    const query = this.searchQuery.trim();
    const id = ++this.searchId;

    if (query.length < 2) {
      this.results.set([]);
      this.isLoading.set(false);
      return;
    }

    this.isLoading.set(true);
    this.results.set([]);

    const cat = this.selectedCategory;
    const tasks: Promise<MediaItem[]>[] = [];

    if (cat !== 'book') {
      tasks.push(
        this.api
          .searchMoviesAndSeries(query)
          .then((items) => (cat === 'all' ? items : items.filter((i) => i.type === cat))),
      );
    }
    if (cat === 'all' || cat === 'book') {
      tasks.push(this.api.searchBooks(query));
    }

    await Promise.allSettled(
      tasks.map(async (task) => {
        const items = await task;
        if (id === this.searchId) {
          this.results.update((r) => [...r, ...items]);
        }
      }),
    );

    if (id === this.searchId) {
      this.isLoading.set(false);
    }
  }

  async scanIsbn(): Promise<void> {
    if (!Capacitor.isNativePlatform()) {
      await this.showToast('ISBN scanner works only on a mobile device', 'warning');
      return;
    }

    try {
      const { camera } = await BarcodeScanner.requestPermissions();
      if (camera !== 'granted' && camera !== 'limited') {
        await this.showToast('Camera permission denied', 'danger');
        return;
      }

      const { barcodes } = await BarcodeScanner.scan();
      const code = barcodes[0]?.rawValue;
      if (!code) {
        return;
      }

      this.selectedCategory = 'book';
      this.searchQuery = code;
      this.isLoading.set(true);
      this.results.set([]);

      const book = await this.api.searchBookByIsbn(code);
      if (book) {
        this.results.set([book]);
      } else {
        await this.showToast(`No book found for ISBN ${code}`, 'warning');
      }
    } catch {
      await this.showToast('Scanning failed', 'danger');
    } finally {
      this.isLoading.set(false);
    }
  }

  async addItem(item: MediaItem): Promise<void> {
    this.savedIds.update((s) => new Set(s).add(item.id));

    const enriched = await this.api.enrichItemDetails(item);
    await this.storage.saveItem(enriched);

    await this.showToast(`"${item.title}" added to library`, 'success');
  }

  openAddModal(): void {
    this.newBook = { status: 'planned' };
    this.isAddModalOpen.set(true);
  }

  onFileSelected(event: Event): void {
    const file = (event.target as HTMLInputElement).files?.[0];
    if (!file) {
      return;
    }

    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      const scale = Math.min(300 / img.width, 450 / img.height, 1);
      canvas.width = img.width * scale;
      canvas.height = img.height * scale;
      canvas.getContext('2d')?.drawImage(img, 0, 0, canvas.width, canvas.height);
      this.newBook.coverUrl = canvas.toDataURL('image/jpeg', 0.8);
      URL.revokeObjectURL(img.src);
    };
    img.src = URL.createObjectURL(file);
  }

  async saveCustomBook(): Promise<void> {
    const title = this.newBook.title?.trim();
    if (!title) {
      await this.showToast('Please enter a book title', 'warning');
      return;
    }

    const book: MediaItem = {
      id: `custom-${Date.now()}`,
      type: 'book',
      title,
      creator: this.newBook.creator?.trim() || 'Unknown author',
      coverUrl: this.newBook.coverUrl || undefined,
      genre: this.newBook.genre?.trim() || undefined,
      pages: this.newBook.pages ? Number(this.newBook.pages) : undefined,
      status: this.newBook.status || 'planned',
    };

    await this.storage.saveItem(book);
    this.savedIds.update((s) => new Set(s).add(book.id));
    this.isAddModalOpen.set(false);
    await this.showToast(`"${book.title}" added to library`, 'success');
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
