# Deployment & hosting guide

This guide walks through running Hyper Notepad on an **Oracle Cloud Always Free
`VM.Standard.E2.1.Micro`** instance (1 OCPU, 1 GB RAM, Ubuntu 22.04/24.04). The
same steps work on any small VPS — adjust paths and package names as needed.

The whole app is one Node process, one SQLite file and one folder of images.
There is no database server, no Redis and no object storage to run.

> **Do you really need 1 GB?** The production server idles at roughly
> **90–150 MB RSS**. The 1 GB limit only matters during `npm install` and
> `next build`, which is why the guide adds swap and shows how to build elsewhere.

---

## 1. Create the instance

1. In Oracle Cloud: **Compute → Instances → Create instance**.
2. Image: **Ubuntu 24.04** (or 22.04).
3. Shape: **VM.Standard.E2.1.Micro** (Always Free eligible).
4. Add your SSH public key, download the private key if Oracle generates one.
5. After creation, note the public IP.

### Open the ports

Oracle filters traffic twice: in the **VCN security list** and in the instance's
own iptables rules.

- In the VCN: add an **Ingress Rule** for TCP `80` and `443` from `0.0.0.0/0`.
- On the instance (Ubuntu images ship with REJECT rules):

```bash
sudo iptables -I INPUT -p tcp --dport 80 -j ACCEPT
sudo iptables -I INPUT -p tcp --dport 443 -j ACCEPT
sudo netfilter-persistent save   # if available
```

Keep `22` restricted to your own IP if you can.

### Point a domain at it

Create an `A` record, e.g. `notes.example.com → <public-ip>`. HTTPS is required
if you enable `APP_PASSWORD`, because the session cookie is `Secure` in
production and browsers will not send it over plain HTTP.

---

## 2. Add swap (required for building)

A 1 GB VM cannot run `next build` comfortably without swap.

```bash
sudo fallocate -l 2G /swapfile
sudo chmod 600 /swapfile
sudo mkswap /swapfile
sudo swapon /swapfile
echo '/swapfile none swap sw 0 0' | sudo tee -a /etc/fstab
free -h
```

---

## 3. Install Node.js

Next.js 16 needs Node **20.9+**; use the current LTS (22.x).

```bash
curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash -
sudo apt-get install -y nodejs
node -v   # v22.x
npm -v
```

Install Caddy at the same time (step 8):

```bash
sudo apt-get install -y debian-keyring debian-archive-keyring apt-transport-https curl
curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/gpg.key' | sudo gpg --dearmor -o /usr/share/keyrings/caddy-stable-archive-keyring.gpg
curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/debian.deb.txt' | sudo tee /etc/apt/sources.list.d/caddy-stable.list
sudo apt-get update && sudo apt-get install -y caddy
```

---

## 4. Get the code and configure it

```bash
sudo mkdir -p /var/lib/hyper-notepad
sudo chown "$USER":"$USER" /var/lib/hyper-notepad

git clone <your-repo-url> /opt/hyper-notepad
cd /opt/hyper-notepad
npm ci
cp .env.example .env
```

Edit `/opt/hyper-notepad/.env`:

```ini
APP_PASSWORD=a-long-random-password
SESSION_SECRET=paste-the-output-of-openssl-rand-hex-32
NOTES_DB_PATH=/var/lib/hyper-notepad/notes.db
DATA_DIR=/var/lib/hyper-notepad
SEED_DEMO=true
APP_INITIALS=P

# Only used by the Prisma CLI, keep it pointing at the same file:
DATABASE_URL=file:/var/lib/hyper-notepad/notes.db
```

Generate a session secret:

```bash
openssl rand -hex 32
```

Then create the database:

```bash
cd /opt/hyper-notepad
npx prisma db push
```

---

## 5. Build

### Option A — build on the VPS (simple, slower)

```bash
cd /opt/hyper-notepad
NODE_OPTIONS=--max-old-space-size=768 npm run build
```

The build script produces `.next/standalone/` and copies `.next/static` and
`public/` into it. With 2 GB of swap this finishes in a few minutes.

### Option B — build on your laptop, deploy the artefact (recommended for 1 GB)

On your machine:

```bash
npm ci
npm run build
```

Then copy the standalone output, static assets, public folder and Prisma schema
to the server:

```bash
rsync -avz --delete .next/standalone/ server:/opt/hyper-notepad/.next/standalone/
rsync -avz .next/static/ server:/opt/hyper-notepad/.next/standalone/.next/static/
rsync -avz public/ server:/opt/hyper-notepad/.next/standalone/public/
rsync -avz prisma/ server:/opt/hyper-notepad/prisma/
rsync -avz package.json .env server:/opt/hyper-notepad/
```

On the server you still need the Prisma client and CLI once:

```bash
cd /opt/hyper-notepad
npm ci --omit=dev          # installs @prisma/client
npx prisma@6.19.2 db push  # creates the schema in NOTES_DB_PATH
```

Option B uses ~0 MB of build memory on the VPS and is what the included
`systemd` unit expects.

---

## 6. Run it with systemd

Create `/etc/systemd/system/hyper-notepad.service`:

```ini
[Unit]
Description=Hyper Notepad
After=network.target

[Service]
Type=simple
User=ubuntu
Group=ubuntu
WorkingDirectory=/opt/hyper-notepad
Environment=NODE_ENV=production
Environment=PORT=3000
Environment=HOSTNAME=127.0.0.1
Environment=NODE_OPTIONS=--max-old-space-size=256
ExecStart=/usr/bin/node /opt/hyper-notepad/.next/standalone/server.js
Restart=always
RestartSec=3

# Keep the app inside its 1 GB budget
MemoryMax=420M
MemoryHigh=350M

[Install]
WantedBy=multi-user.target
```

```bash
sudo systemctl daemon-reload
sudo systemctl enable --now hyper-notepad
sudo systemctl status hyper-notepad
curl -I http://127.0.0.1:3000
```

The app logs to the journal:

```bash
journalctl -u hyper-notepad -f
```

---

## 7. Serve it with Caddy (HTTPS in one step)

`/etc/caddy/Caddyfile`:

```
notes.example.com {
    encode zstd gzip
    reverse_proxy 127.0.0.1:3000
}
```

```bash
sudo systemctl reload caddy
```

Caddy obtains and renews a Let's Encrypt certificate automatically. If you use
Nginx instead:

```nginx
server {
    listen 80;
    server_name notes.example.com;
    return 301 https://$host$request_uri;
}

server {
    listen 443 ssl http2;
    server_name notes.example.com;

    ssl_certificate     /etc/letsencrypt/live/notes.example.com/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/notes.example.com/privkey.pem;

    client_max_body_size 8m;   # image uploads are capped at 6 MB

    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
```

---

## 8. Verify

1. Open `https://notes.example.com` — you should see the login screen.
2. Enter `APP_PASSWORD`; the editor and the sample notes appear.
3. Type something, wait a second: the status changes to **Saved**.
4. Click **Save → Create share link**, open the link in a private window.
5. Drag an image into the editor; confirm it appears and survives a reload.
6. `sudo systemctl status hyper-notepad` should show `active (running)` and
   `free -h` should still show several hundred MB free.

---

## 9. Backups

All state is in `/var/lib/hyper-notepad`:

```
/var/lib/hyper-notepad/
├── notes.db
├── .session-secret
└── uploads/
```

Use the bundled script from the repo:

```bash
sudo cp /opt/hyper-notepad/scripts/backup.sh /usr/local/bin/hyper-notepad-backup
sudo chmod +x /usr/local/bin/hyper-notepad-backup
hyper-notepad-backup /var/lib/hyper-notepad /var/backups/hyper-notepad
```

Schedule it:

```bash
sudo crontab -e
# every day at 03:17
17 3 * * * /usr/local/bin/hyper-notepad-backup /var/lib/hyper-notepad /var/backups/hyper-notepad
```

Copy the archives off the VPS (the instance can disappear): `rsync` them to
another machine, or upload to Oracle Object Storage / Backblaze B2 / your NAS.

To restore, stop the service, replace the folder with the unpacked archive and
start it again. The SQLite file is the only thing that matters; uploads are
referenced by filename in the notes.

---

## 10. Updating

```bash
cd /opt/hyper-notepad
git pull
npm ci
npx prisma db push
NODE_OPTIONS=--max-old-space-size=768 npm run build
sudo systemctl restart hyper-notepad
```

If you deployed with Option B, rebuild locally and `rsync` again instead of
building on the VPS.

---

## 11. Living with 1 GB

- **Build elsewhere** if you can. `next build` is the only memory-hungry step.
- **Swap is not a substitute for RAM** but it prevents OOM kills during builds
  and traffic spikes.
- `MemoryMax=420M` in the unit stops the app from eating the machine. If it is
  killed, check `journalctl -u hyper-notepad` and raise the limit slightly.
- Images are capped at 6 MB and resized by the browser on display; the server
  stores the original bytes. If you paste a lot of screenshots, the disk — not
  RAM — is the thing to watch.
- SQLite handles this workload comfortably. Do not put the DB on a network
  filesystem.
- Oracle may reclaim idle Always Free instances. Keep backups and consider
  upgrading to a paid micro if the instance matters to you.

Useful commands:

```bash
free -h
df -h
systemctl status hyper-notepad
journalctl -u hyper-notepad -n 100 --no-pager
sudo dmesg | tail        # look for OOM killer messages
```

---

## 12. Troubleshooting

| Symptom | Likely cause | Fix |
| --- | --- | --- |
| `502 Bad Gateway` | App not running or on the wrong port | `systemctl status hyper-notepad`, check `PORT=3000` |
| Login page reloads forever | Cookie is `Secure` but site is HTTP | Serve over HTTPS, or set `NODE_ENV=development` locally |
| `Password authentication failed` | Wrong `APP_PASSWORD` | Compare with `.env`, restart the service |
| Build killed / exit 137 | Out of memory | Add swap, use `--max-old-space-size=768`, or build locally |
| `PrismaClientInitializationError` | DB path missing or not writable | Check `NOTES_DB_PATH`, `chown` the folder |
| Images fail with 413 | Proxy body limit | `client_max_body_size 8m` in Nginx (Caddy has no such limit) |
| 404 on `/api/...` after deploy | `.next/static` not copied | Re-copy `.next/static` into `.next/standalone/.next/static` |
| App shows old content after update | Browser cache | Hard reload; static assets are hashed, HTML is dynamic |
| `EADDRINUSE: 3000` | Another process on the port | `sudo ss -ltnp \| grep 3000` |

---

## 13. What "lightweight" means here

- One Node process, no database server, no Redis, no WebSockets.
- SQLite with two indexes; every note read is a primary-key lookup.
- Images are static files served with immutable cache headers.
- The client bundle is Tiptap + React + the app; DM Sans is 63 KB woff2 and
  self-hosted, so there is no third-party request at all.
- Production idle RSS is ~90–150 MB; the systemd unit caps it at 420 MB.

If you want to go even smaller, the same UI can be served as a static export with
a tiny API, but you would lose server-side rendering of share pages — not worth
it for a single-user app.
