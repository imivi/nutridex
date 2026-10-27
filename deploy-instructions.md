# Production Deployment Guide: Nutridex on Ubuntu VPS

This guide walks you through deploying **Nutridex** to an Ubuntu Server VPS (22.04 LTS or 24.04 LTS) with Docker Compose, running under a dedicated `nutridex` user, with host Nginx managing HTTPS/SSL termination.

---

## Architecture Overview

```
                      Internet
                         │
                         ▼ (Ports 80 / 443)
              ┌─────────────────────┐
              │   Host OS Nginx     │  (Terminates SSL via Let's Encrypt)
              └──────────┬──────────┘
                         │
                         ▼ (http://127.0.0.1:3000)
              ┌─────────────────────┐
              │  Frontend Container │  (nginx:alpine serving React SPA)
              └──────────┬──────────┘
                         │
                         ▼ (Internal Docker network: http://backend:8000)
              ┌─────────────────────┐
              │  Backend Container  │  (FastAPI + SQLite WAL in /app/data)
              └─────────────────────┘
```

- **Host Nginx** listens on public ports 80/443 with automated Let's Encrypt certificates.
- **Frontend Container** listens on `127.0.0.1:3000` (not accessible directly from the internet).
- **Backend Container** is completely isolated on Docker's internal network (`nutridex_default`).
- **SQLite Database** persists safely inside the Docker volume `nutridex-data` under `/app/data`.

---

## 1. Prerequisites & DNS

1. **Ubuntu Server VPS** (Docker and Docker Compose already installed).
2. **Domain Name**: Add a DNS **A record** pointing to your VPS IPv4 address:
   - **Type**: `A`
   - **Host / Name**: `nutridex` (or `@` for root domain)
   - **Target / Value**: `<YOUR_VPS_IP>`
   *(Wait 2–5 minutes for DNS propagation)*.

---

## 2. Server Preparation & Dedicated User Setup

SSH into your server as an administrative user:

```bash
ssh user@your-server-ip
```

### Update Packages & Configure Firewall

```bash
sudo apt update && sudo apt upgrade -y
sudo apt install -y curl git ufw

# Configure firewall: Allow SSH, HTTP, and HTTPS
sudo ufw default deny incoming
sudo ufw default allow outgoing
sudo ufw allow ssh
sudo ufw allow 80/tcp
sudo ufw allow 443/tcp
sudo ufw --force enable
```

### Create the `nutridex` User

Create a dedicated user to manage and run the application, then grant Docker and sudo permissions:

```bash
# Create user 'nutridex' with a home directory
sudo adduser nutridex

# Add 'nutridex' to sudo and docker groups
sudo usermod -aG sudo,docker nutridex

# (Optional) Copy your SSH keys to the nutridex user for direct SSH access:
sudo mkdir -p /home/nutridex/.ssh
sudo cp ~/.ssh/authorized_keys /home/nutridex/.ssh/ 2>/dev/null || true
sudo chown -R nutridex:nutridex /home/nutridex/.ssh
sudo chmod 700 /home/nutridex/.ssh
sudo chmod 600 /home/nutridex/.ssh/authorized_keys 2>/dev/null || true
```

Now switch to the new `nutridex` user for the remaining steps:

```bash
su - nutridex
```

---

## 3. Install Host Nginx & Certbot

Install Nginx and Certbot with the Nginx plugin for host-level SSL termination:

```bash
sudo apt install -y nginx certbot python3-certbot-nginx
sudo systemctl enable --now nginx
```

---

## 4. Clone the Repository & Configure Environment

Clone the repository into `/home/nutridex/nutridex`.

**For Public Repositories (HTTPS):**
```bash
git clone https://github.com/imivi/nutridex.git /home/nutridex/nutridex
cd /home/nutridex/nutridex
```

*(If your repository is private, use SSH: generate a deploy key on the VPS with `ssh-keygen -t ed25519 -N ""`, add `~/.ssh/id_ed25519.pub` to GitHub under **Repo Settings → Deploy Keys**, and clone using `git clone git@github.com:imivi/nutridex.git /home/nutridex/nutridex`).*

### Create Production `.env` File

Copy the template:

```bash
cp .env.example .env
```

Edit `.env`:

```bash
nano .env
```

Configure `ENV` for **production** and set a strong administrator password:

```env
# Environment mode: 'production' disables dev seeds (dummy users & food logs)
ENV=production

# Initial password for the admin account created on first database launch
DEFAULT_ADMIN_PASSWORD=SetAStrongRandomPasswordHere123!
```

Save and exit (`Ctrl+O`, `Enter`, `Ctrl+X`).

---

## 5. Obtain Let's Encrypt SSL Certificates

Before activating the HTTPS Nginx configuration, obtain the initial SSL certificates.

### Option A: Via Certbot Nginx Plugin (Recommended)

Let Certbot automatically configure temporary verification through the running Nginx:

```bash
sudo certbot certonly --nginx -d nutridex.imivi.dev
```

### Option B: Via Standalone Mode (Guaranteed Fallback)

If Nginx default site configuration interferes with domain verification:

```bash
sudo systemctl stop nginx
sudo certbot certonly --standalone -d nutridex.imivi.dev
sudo systemctl start nginx
```

Certbot will save certificates to `/etc/letsencrypt/live/nutridex.imivi.dev/`.

---

## 6. Configure Host Nginx Reverse Proxy

Link the repository's host Nginx configuration:

```bash
# Symlink site configuration
sudo ln -s /home/nutridex/nutridex/nginx/nginx.conf /etc/nginx/sites-available/nutridex.conf
sudo ln -s /etc/nginx/sites-available/nutridex.conf /etc/nginx/sites-enabled/nutridex.conf

# Remove the default Nginx welcome page if present
sudo rm -f /etc/nginx/sites-enabled/default
```

Test the Nginx configuration syntax:

```bash
sudo nginx -t
```

Expected output:
```
nginx: the configuration file /etc/nginx/nginx.conf syntax is ok
nginx: configuration file /etc/nginx/nginx.conf test is successful
```

Reload Nginx:

```bash
sudo systemctl reload nginx
```

---

## 7. Build and Start the Application

In your project directory (`/home/nutridex/nutridex`), launch the containers:

```bash
cd /home/nutridex/nutridex
docker compose up -d --build
```

### Verify Deployment Status

Verify that both containers are running and healthy:

```bash
docker compose ps
```

Expected output:
```
NAME                 IMAGE                         STATUS                    PORTS
nutridex-backend     nutridex-backend              Up (healthy)              8000/tcp
nutridex-frontend    nutridex-frontend             Up                        127.0.0.1:3000->80/tcp
```

View live container logs:

```bash
docker compose logs -f
```

*(Press `Ctrl+C` to exit logs)*.

---

## 8. Post-Deployment Verification

1. Open your browser and navigate to:
   `https://nutridex.imivi.dev`
2. Confirm the SSL padlock is active.
3. Log in with:
   - **Username**: `admin`
   - **Password**: The password you set in `.env` (`DEFAULT_ADMIN_PASSWORD`)
4. Verify that:
   - No dummy test users (`user1`, `user2`) appear, confirming `ENV=production` is active.
   - Food searches, weight entries, and diary entries persist across logouts and browser refreshes.

---

## 9. Maintenance & Operations

### Creating New Users via CLI

To create additional user accounts directly inside the running backend container:

```bash
docker compose exec backend python create_user.py
```

This prompts interactively for:
- Username
- Password (hidden input with confirmation prompt)
- Administrator privileges (`y/N`)

Or run non-interactively with CLI arguments:
```bash
docker compose exec backend python create_user.py --username alice --password MySecretPassword123! --admin
```

### Updating to a New Version

Deploy code updates manually with:

```bash
cd /home/nutridex/nutridex
git pull
docker compose up -d --build
```

### Automated CI/CD (GitHub Actions)

A GitHub Actions workflow is configured in [`.github/workflows/continuous-deployment.yml`](.github/workflows/continuous-deployment.yml):
- **Build & Cache on Every Push**: Builds backend and frontend Docker images with Docker Buildx and GitHub Actions cache (`type=gha`), pushing them to GitHub Container Registry (`ghcr.io`).
- **Automatic VPS Deployment (Optional)**: When code is pushed to `main`, the `deploy` job connects to your VPS over SSH, pulls the latest code into `/home/nutridex/nutridex`, and runs `docker compose up -d --build`.

#### GitHub Secrets Configuration

To enable zero-touch deployment to your VPS, navigate in GitHub to:
**Repository Settings → Secrets and variables → Actions → Repository secrets → New repository secret**

| Secret Name | Required? | Default | Description & Example |
| :--- | :--- | :--- | :--- |
| `VPS_HOST` | **Required** | *None* | The public IPv4 address or domain of your VPS (e.g. `203.0.113.10` or `nutridex.imivi.dev`). If not set, the deployment job will fail with an error. |
| `VPS_SSH_KEY` | **Required** | *None* | The **private** SSH key used by GitHub Actions to log into the VPS (see key generation steps below). Must include full headers (`-----BEGIN ...-----` and `-----END ...-----`). |
| `VPS_USERNAME` | Optional | `nutridex` | The SSH username on the VPS. Defaults to `nutridex` if omitted. |
| `VPS_PORT` | Optional | `22` | The SSH port on the VPS. Defaults to `22` if omitted. |

> [!NOTE]
> **`GITHUB_TOKEN`** is referenced in the workflow for authenticating with GitHub Container Registry (`ghcr.io`). GitHub provisions and rotates this token automatically; **no manual secret configuration is needed**.

#### Generating a Dedicated SSH Deployment Key

It is best practice to generate a dedicated SSH key pair exclusively for GitHub Actions rather than using your personal SSH key:

1. **On the VPS (as the `nutridex` user)**, generate an Ed25519 key pair:
   ```bash
   ssh-keygen -t ed25519 -C "github-actions-deploy" -f ~/.ssh/github_actions_deploy -N ""
   ```

2. **Add the public key to authorized keys:**
   ```bash
   cat ~/.ssh/github_actions_deploy.pub >> ~/.ssh/authorized_keys
   chmod 600 ~/.ssh/authorized_keys
   ```

3. **Display the private key:**
   ```bash
   cat ~/.ssh/github_actions_deploy
   ```

4. **Add to GitHub Secrets:**
   - Copy the entire output (including `-----BEGIN OPENSSH PRIVATE KEY-----` and `-----END OPENSSH PRIVATE KEY-----`).
   - In GitHub repository settings, create the secret named `VPS_SSH_KEY` and paste the private key.
   - Remove the temporary key files (both the private key and public key file) from the VPS, as the public key is already safely stored in `~/.ssh/authorized_keys`:
     ```bash
     rm ~/.ssh/github_actions_deploy ~/.ssh/github_actions_deploy.pub
     ```

### Online Database Backups

The SQLite database file is located inside the Docker volume `nutridex-data` at `/app/data/nutridex.db`.

Create a zero-downtime online backup without stopping containers:

```bash
# Create backups directory
mkdir -p /home/nutridex/backups

# Safe SQLite snapshot using sqlite3 VACUUM INTO
docker compose exec backend python3 -c "
import sqlite3
with sqlite3.connect('/app/data/nutridex.db') as conn:
    conn.execute(\"VACUUM INTO '/app/data/backup.db'\")
"
docker compose cp backend:/app/data/backup.db /home/nutridex/backups/nutridex-$(date +%Y%m%d_%H%M%S).db
docker compose exec backend rm -f /app/data/backup.db
```

### Automatic SSL Certificate Renewal

Certbot automatically runs a systemd renewal timer. Verify the dry run:

```bash
sudo certbot renew --dry-run
```

### Docker Disk Cleanup

Periodically prune unused build caches and dangling images:

```bash
docker image prune -f
```
*(Container logs are already capped at 10MB $\times$ 3 files in `docker-compose.yml` to prevent disk exhaustion).*
