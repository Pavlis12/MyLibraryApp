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
  IonItem,
  IonLabel,
  IonList,
  IonSearchbar,
  IonSelect,
  IonSelectOption,
  IonSpinner,
  IonThumbnail,
  IonTitle,
  IonToolbar,
  ToastController, IonSegmentButton } from '@ionic/angular';
import { addIcons } from 'ionicons';
import { barcodeOutline } from 'ionicons/icons';

import type { MediaItem, MediaType } from '../models/media-item.model';
import { Api } from '../services/api';
import { Storage } from '../services/storage';

@Component({
  selector: 'app-tab2',
  templateUrl: 'tab2.page.html',
  styleUrls: ['tab2.page.scss'],
  standalone: true,
  imports: [IonSegmentButton, 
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

  private searchId = 0;
  private debounceTimer?: ReturnType<typeof setTimeout>;

  constructor() {
    addIcons({ barcodeOutline });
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