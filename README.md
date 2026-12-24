# Bulmaca Atölyesi

Türkçe **Çengel Bulmaca** editörü. Arayüz React + Vite + TypeScript ile, kalıcı veri katmanı ise Express + **PostgreSQL** ile çalışır ve Docker Compose üzerinden tek komutla ayağa kalkar.

## Docker ile Çalıştırma

```bash
docker compose up -d --build
```

Uygulama `http://localhost:3000` adresinde açılır. İlk açılışta:
- PostgreSQL tabloları (`issues`, `words`, `studio_settings`) otomatik oluşturulur.
- `words` tablosu boşsa `kelimeler.txt` ve `src/data/tdk_common.txt` verileri tek seferlik (idempotent) yüklenir.
- `issues` tablosu boşsa örnek `9×9` başlangıç bulmacası eklenir.

Ortam değişkenlerini özelleştirmek için `.env.example` dosyasını `.env` olarak kopyalayabilirsiniz.

## Veritabanı Şeması

- **`issues`**: Bulmaca sayıları (`cells`, `images`, `clues`, `excluded_words` JSONB olarak)
- **`words`**: Birincil (`primary`) ve yedek (`tdk`) sözlük kelimeleri, puanları ve ipuçları
- **`studio_settings`**: Aktif seçili bulmaca (`active_issue_id`) ve stüdyo ayarları

## API Uç Noktaları

| Metot | Yol | Açıklama |
| --- | --- | --- |
| `GET` | `/api/health` | Sunucu ve PostgreSQL bağlantı durumu |
| `GET` | `/api/studio` | Tüm bulmacalar, aktif sayı ve sözlük |
| `PUT` | `/api/studio/active` | Aktif bulmaca ID güncelleme |
| `PUT` | `/api/issues/:id` | Bulmaca kaydetme / güncelleme |
| `DELETE` | `/api/issues/:id` | Bulmaca silme |
| `GET` | `/api/words` | Sözlük listesi |
| `POST` | `/api/words` | Kelime ekleme / güncelleme |
| `PATCH` | `/api/words/:word` | Kelime puanı veya ipucu güncelleme |
| `DELETE` | `/api/words/:word` | Kelime silme |

## Yerel Geliştirme

```bash
npm install
docker compose up -d db
DATABASE_URL=postgresql://bulmaca:bulmaca@localhost:5432/bulmaca npm run dev:server
npm run dev
```

Build ve testler:

```bash
npm run build
npm test
```
