# 🚀 Notification Control Center (NCC)

![Build Status](https://img.shields.io/badge/build-passing-brightgreen)
![NestJS](https://img.shields.io/badge/nestjs-%23E0234E.svg?style=flat&logo=nestjs&logoColor=white)
![Next.js](https://img.shields.io/badge/next.js-%23000000.svg?style=flat&logo=nextdotjs&logoColor=white)
![Apache Kafka](https://img.shields.io/badge/apache_kafka-%23231F20.svg?style=flat&logo=apachekafka&logoColor=white)
![Redis](https://img.shields.io/badge/redis-%23DD0031.svg?style=flat&logo=redis&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/postgresql-%23316192.svg?style=flat&logo=postgresql&logoColor=white)

Notification Control Center (NCC), yüksek ölçeklenebilir (highly scalable), olay güdümlü (event-driven) ve saniyede binlerce bildirimi (Email, SMS, Push) kayıpsız işlemek üzere tasarlanmış **Production-Ready** bir mikroservis mimarisidir. 

**Mimari kararlar, kullanılan tasarım desenleri (Design Patterns) ve teknik detaylar için lütfen [ARCHITECTURE.md](./ARCHITECTURE.md) dosyasını okuyunuz.**

---

## 🌟 Öne Çıkan Özellikler

* **Event-Driven Architecture (Kafka):** API istekleri doğrudan işlenmez; 20ms altında Kafka'ya atılıp `202 Accepted` dönülür. Bu sayede API asla tıkanmaz (High Throughput).
* **Idempotency (Eşgüçlülük):** Ağ kopmaları nedeniyle aynı istek 10 kez gelse bile sistem bunu fark eder ve sadece 1 kez işler. (Duplicate koruması).
* **Güçlü Hata Yönetimi & BullMQ:** Geçici hatalarda (Örn: SMTP timeout) artan sürelerle (Exponential Backoff) otomatik tekrar deneme (Retry) yapılır.
* **Dead Letter Queue (DLQ):** 3 kez hata alan bildirimler sessizce kaybolmaz, manuel müdahale için özel bir DLQ kuyruğuna alınır.
* **Gerçek Zamanlı İzleme (SSE):** Gönderilen tüm bildirimler, Next.js tabanlı şık bir Dashboard üzerinden anlık (Real-time) takip edilebilir.

---

## 🛠️ Teknolojiler

* **Backend:** NestJS, TypeScript, Prisma (ORM), Jest (Testing)
* **Kuyruk & Mesajlaşma:** Apache Kafka, Redis (BullMQ)
* **Veritabanı:** PostgreSQL
* **Frontend:** Next.js (App Router), Tailwind CSS v4, Lucide React
* **Altyapı:** Docker & Docker Compose

---

## 🚀 Hızlı Kurulum & Çalıştırma (Docker)

Tüm sistemi (Veritabanı, Kafka, Redis, Backend ve Frontend) tek bir komutla ayağa kaldırabilirsiniz.

### 1. Gereksinimler
- Bilgisayarınızda **Docker** ve **Docker Compose** kurulu olmalıdır.

### 2. Başlatma
Proje dizininde terminali açın ve şu komutu çalıştırın:
```bash
docker-compose up --build -d
```
*Bu komut ilk çalıştırıldığında imajları indireceği için birkaç dakika sürebilir.*

### 3. Servislere Erişim
Tüm sistem ayağa kalktıktan sonra servisler şu portlarda çalışacaktır:
- **🖥️ Dashboard (Frontend):** [http://localhost:3000](http://localhost:3000)
- **⚙️ Backend API:** [http://localhost:3001/api/v1](http://localhost:3001/api/v1)
- **📚 API Dokümantasyonu (Swagger):** [http://localhost:3001/api/docs](http://localhost:3001/api/docs)
- **📦 Kafka UI (Geliştirici Arayüzü):** [http://localhost:8080](http://localhost:8080)

---

## 🔥 Stress Testi (Kendi Sistemini Çökertmeye Çalış)

Sistemin saniyede binlerce isteği Kafka ve BullMQ sayesinde nasıl erittiğini görmek için projeye bir Stress Test betiği ekledik.

1. **Dashboard'u (http://localhost:3000) açık tutun.**
2. Yeni bir terminal penceresinde şu komutları çalıştırın (Eğer sistem docker'da çalışmıyor lokalde çalışıyorsa):
```bash
cd apps/backend
npm run test:stress
```
*(Komut manuel tetikleme içindir: `node scripts/stress-test.js`)*

Dashboard üzerinde aynı anda yağan yüzlerce bildirimin, kuyruğa alınıp (ENQUEUED) sırayla nasıl işlendiğini (SENT/FAILED) canlı log akışı (SSE) üzerinden izleyebilirsiniz!

---

## 🏗️ Proje Yapısı

\`\`\`
.
├── apps/
│   ├── backend/    # NestJS, Prisma, Kafka Producer/Consumer, BullMQ Processors
│   └── frontend/   # Next.js Dashboard, Server-Sent Events, Tailwind UI
├── docker-compose.yml
├── ARCHITECTURE.md # Mimari Kararlar
└── README.md
\`\`\`

---

## 🧪 Testler

Unit (Birim) ve E2E (Uçtan Uca) testlerini çalıştırmak için `apps/backend` dizininde:

```bash
# Unit testler (Jest)
npm run test

# E2E testleri (Supertest)
npm run test:e2e
```
*Not: Testler, Kafka ve Veritabanı bağımlılıklarını izole ederek (mock) saniyeler içinde koşar.*
