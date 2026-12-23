# Panduan Self-Host di Debian (1GB RAM / 1 Core)

Aplikasi **Waris** dirancang sangat ringan tanpa Supabase atau layanan cloud eksternal. Total konsumsi RAM rata-rata hanya **~150–260 MB** (Astro Node SSR ~60–90 MB + PostgreSQL tuned ~90–140 MB + Nginx ~10 MB).

## Opsi 1: Langsung di Debian (Paling Hemat RAM)

### 1. Siapkan swap 1 GB (sangat disarankan di VPS 1GB)
```bash
sudo fallocate -l 1G /swapfile
sudo chmod 600 /swapfile
sudo mkswap /swapfile
sudo swapon /swapfile
echo '/swapfile none swap sw 0 0' | sudo tee -a /etc/fstab
```

### 2. Instal Node.js 22 LTS, PostgreSQL, dan Nginx
```bash
sudo apt update && sudo apt install -y curl git nginx postgresql postgresql-contrib
curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash -
sudo apt install -y nodejs
```

### 3. Terapkan konfigurasi hemat RAM PostgreSQL
Salin nilai dari `deploy/postgres.conf` ke `/etc/postgresql/*/main/conf.d/waris.conf`, lalu:
```bash
sudo systemctl restart postgresql
```

### 4. Buat database dan user PostgreSQL
```bash
sudo -u postgres psql
```
```sql
CREATE USER waris WITH PASSWORD 'GANTI_PASSWORD_KUAT';
CREATE DATABASE waris OWNER waris;
\q
```

### 5. Clone, build, dan inisialisasi database
```bash
sudo mkdir -p /var/www/waris && sudo chown -R $USER:$USER /var/www/waris
git clone https://github.com/rabbaniqibar2302/famgath.git /var/www/waris
cd /var/www/waris
cp .env.example .env
nano .env   # Isi DATABASE_URL, ADMIN_PASSWORD, SESSION_SECRET
npm ci
npm run build
npm run db:init
```

### 6. Jalankan sebagai service systemd
```bash
sudo chown -R www-data:www-data /var/www/waris
sudo cp deploy/waris.service /etc/systemd/system/waris.service
sudo systemctl daemon-reload
sudo systemctl enable --now waris
curl http://127.0.0.1:4321/api/health
```

### 7. Pasang Nginx + HTTPS (Certbot)
```bash
sudo cp deploy/nginx.conf /etc/nginx/sites-available/waris
sudo ln -s /etc/nginx/sites-available/waris /etc/nginx/sites-enabled/waris
sudo nginx -t && sudo systemctl reload nginx
sudo apt install -y certbot python3-certbot-nginx
sudo certbot --nginx -d silsilah.domainanda.com
```
Jangan lupa ubah `COOKIE_SECURE=true` di `.env` setelah HTTPS aktif, lalu `sudo systemctl restart waris`.

---

## Opsi 2: Docker Compose
```bash
cp .env.example .env
nano .env
docker compose up -d --build
```

## Backup Otomatis PostgreSQL (Cron Harian)
```bash
0 3 * * * pg_dump -U waris -h 127.0.0.1 waris | gzip > /var/backups/waris-$(date +\%F).sql.gz
```
Atau unduh cadangan JSON langsung dari menu **Admin > Pengaturan**.
