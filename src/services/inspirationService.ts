import { getDemoItemsForTopic } from '@/data/mock/inspiration';
import { extractInspirationTopics } from '@/services/inspirationQuery';
import type { PostType } from '@/types/models';

// ─────────────────────────────────────────────────────────────────────────────
// GÖRSEL İLHAM SERVİSİ (DEMO PROVIDER)
//
// GERÇEK ENTEGRASYON NOTU:
// İleride gerçek bir görsel ilham kaynağına (ör. resmi Pinterest API'si)
// geçildiğinde ekranlar ve bileşenler değişmez; yalnızca aşağıdaki
// `InspirationProvider` arayüzünü uygulayan yeni bir provider eklenip
// `inspirationService` o provider'a yönlendirilir.
//
// ÖNEMLİ: Pinterest API erişimi geliştirici onayı gerektirir ve Pinterest
// kullanım şartları (görsel gösterim, önbellekleme sınırları ve orijinal
// kaynağa bağlantı/attribution kuralları dahil) zorunludur. Bu demo sürümde
// Pinterest'e hiçbir istek atılmaz ve Pinterest içeriği kopyalanmaz.
// ─────────────────────────────────────────────────────────────────────────────

export type InspirationItem = {
  id: string;
  imageUrl: string;
  aspectRatio: number; // width / height (masonry yükseklik hesabı için)
  title?: string;
};

export type InspirationSection = {
  id: string;
  title: string;
  items: InspirationItem[];
};

export type InspirationQuery = {
  text: string;
  postType?: PostType;
};

export interface InspirationProvider {
  getInspiration(query: InspirationQuery): Promise<InspirationSection[]>;
}

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export class DemoInspirationProvider implements InspirationProvider {
  async getInspiration(query: InspirationQuery): Promise<InspirationSection[]> {
    // Gerçek bir ağ çağrısı davranışını yansıtmak için kısa asenkron gecikme.
    await wait(260);

    const topics = extractInspirationTopics(query.text);
    return topics.map((title, index) => ({
      id: `section_${index}_${title.toLocaleLowerCase('tr-TR').replace(/\s+/g, '_')}`,
      title,
      items: getDemoItemsForTopic(title),
    }));
  }
}

export const inspirationService: InspirationProvider = new DemoInspirationProvider();

// Yalnızca soru içeren gönderi türlerinde ilham alanı gösterilir.
export function shouldShowInspirationForPostType(type: PostType): boolean {
  return type === 'outfit_request' || type === 'styling_question' || type === 'undecided';
}
