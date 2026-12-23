# Putting EstenLab live on your own .com

The site runs on one small Linux server (a "VPS"). Caddy sits in front and
handles HTTPS by itself; the EstenLab server, PostgreSQL and the news job run
behind it. Everything here is set up by one script, `setup-server.sh`.

```
visitor --https--> Caddy (ports 80/443) --> EstenLab server (127.0.0.1:8080) --> PostgreSQL
```

## What you need

| | Where | Cost (roughly) |
|---|---|---|
| A **.com domain** | Any registrar: Cloudflare, Namecheap, Porkbun... | about $10-12 a year |
| A **VPS**: Ubuntu 24.04, 2 GB RAM, 1-2 CPUs | Hetzner, DigitalOcean, Vultr, Linode... | about $5-12 a month |

## 1. Create the server

At your VPS provider, create a server with **Ubuntu 24.04**. When it asks how
to sign in, choose **SSH key** and paste your public key. If you have none, run
this on your own computer first, then paste what it prints:

```bash
ssh-keygen -t ed25519
```
```bash
cat ~/.ssh/id_ed25519.pub
```

Write down the server's **IP address**.

## 2. Point the domain at the server

At your domain registrar, open the DNS settings and add:

| Type | Name | Value |
|---|---|---|
| A | `@` | your server's IP address |
| A | `www` | your server's IP address |
| AAAA | `@` | your server's IPv6 address (if it has one) |
| AAAA | `www` | your server's IPv6 address (if it has one) |

On Cloudflare, set each record's proxy to **DNS only** (grey cloud), so the
server can get its HTTPS certificate.

It can take from a few minutes to an hour to take effect. Check from your own
computer (it should print the server's IP):

```bash
getent hosts yourdomain.com
```

## 3. Run the setup script

From the project folder on your computer, copy the script to the server:

```bash
scp deploy/setup-server.sh root@YOUR_SERVER_IP:
```

Sign in to the server and run it (use your own domain):

```bash
ssh root@YOUR_SERVER_IP
```
```bash
sudo bash setup-server.sh yourdomain.com git@github.com:joseph-ndichu/cyberlab.git
```

It takes about 5-10 minutes and stops twice to ask you something:

1. **A deploy key.** It prints a key starting with `ssh-ed25519`. On GitHub open
   the repository > **Settings > Deploy keys > Add deploy key**, paste it, title
   it `tessen-server`, leave **Allow write access unticked**, save, then press
   Enter on the server. (This key can only download this one repository.)
2. **Your admin account.** Choose a username and a strong password for `/admin`.

When it finishes, open `https://yourdomain.com`.

## 4. Add your details, then launch

Your contact buttons (email, WhatsApp, GitHub) are kept out of the code. Add
them on the server:

```bash
sudo nano /opt/tessen/server/.env
```

Fill in `CONTACT_EMAIL=`, `CONTACT_WHATSAPP=` and `CONTACT_GITHUB=`.

**Launch** (let Google and others list the site) by changing
`PUBLIC_INDEXING=off` to `PUBLIC_INDEXING=on` in the same file. Save with
Ctrl+O, Enter, Ctrl+X, then restart:

```bash
sudo systemctl restart tessen
```

Then upload your reports on `https://yourdomain.com/admin` (reports from your
own computer are not copied over: the server starts with an empty library).

## Cloudflare proxy (faster for visitors far from the server)

With the orange cloud on, visitors connect to a Cloudflare server near them,
and Cloudflare reaches yours over its own fast network, keeping copies of
pictures and site files close to visitors. Do these in order (no downtime):

1. **Cloudflare > SSL/TLS > Overview:** set the mode to **Full (strict)**.
2. **Cloudflare > SSL/TLS > Origin Server > Create Certificate:** keep the
   defaults (hostnames `yourdomain.com` and `*.yourdomain.com`, 15 years),
   click Create. Leave the page open: it shows a **certificate** and a
   **private key**.
3. **On the server,** save them (paste, then Ctrl+O, Enter, Ctrl+X). First
   the certificate:
   ```bash
   sudo nano /etc/caddy/origin.pem
   ```
   Then the private key (Cloudflare shows it only once):
   ```bash
   sudo nano /etc/caddy/origin-key.pem
   ```
4. **Cloudflare > DNS > Records:** switch the `A` and `AAAA` records for `@`
   and `www` to **Proxied** (orange cloud).
5. **On the server:**
   ```bash
   sudo bash /opt/tessen/deploy/cloudflare.sh yourdomain.com
   ```
6. **Cloudflare > Caching > Cache Rules > Create rule:** name it
   `news pictures`; when **URI Path** **starts with** `/api/news/image/`, then
   **Eligible for cache**, Edge TTL **Use cache-control header if present**.
   Deploy.

Run `cloudflare.sh` again now and then (Cloudflare rarely changes its address
list); it is safe to repeat.

**To undo** (back to the grey cloud): set the DNS records to DNS only, then on
the server: `sudo cp /etc/caddy/Caddyfile.before-cloudflare /etc/caddy/Caddyfile`,
`sudo ufw allow 80/tcp`, `sudo ufw allow 443/tcp`, set `TRUST_PROXY=1` in
`/opt/tessen/server/.env`, then `sudo systemctl reload caddy` and
`sudo systemctl restart tessen`.

## Lock the admin page with Cloudflare Access (recommended)

Anyone can open `/admin` and see the sign-in form. Cloudflare Access adds a
second lock in front of it: Cloudflare emails a one-time code to **your**
address first, so strangers never even see the form. It is free for up to 50
people. Do it in your Cloudflare account:

1. **Cloudflare > Zero Trust.** The first time, pick a team name and the
   **Free** plan (Cloudflare may ask for a card; the free plan is not charged).
2. **Access > Applications > Add an application > Self-hosted.**
3. **Name:** `EstenLab admin`. **Session duration:** `24 hours`.
4. **Public hostname:** domain `yourdomain.com`, path `admin`.
   Add a second public hostname: domain `yourdomain.com`, path `api/admin`.
5. **Policy:** name `Owner`, action **Allow**, rule **Include > Emails** >
   your email address. Save.
6. **Login methods:** keep **One-time PIN**.
7. Save the application.

Test it in a private window: `/admin` should now ask for your email first,
then send a code. The rest of the site is unchanged.

**If you lose access to that email,** remove the application in Zero Trust,
and the admin page goes back to the normal sign-in form.

## Everyday tasks

| Task | Command (on the server) |
|---|---|
| Put a new version live (after pushing to GitHub) | `sudo bash /opt/tessen/deploy/update.sh` |
| Create an admin, or reset a password | `sudo bash /opt/tessen/deploy/admin.sh` |
| See the site's log, live | `sudo journalctl -u tessen -f` |
| Restart the site | `sudo systemctl restart tessen` |
| Back up now | `sudo bash /opt/tessen/deploy/backup.sh` |

## Backups

Every night at 02:30 the server saves the database and the uploaded files to
`/var/backups/tessen` and keeps two weeks of them. **A backup is only safe once
it is also off the server.** Copy them to your own computer now and then:

```bash
scp -r root@YOUR_SERVER_IP:/var/backups/tessen ./tessen-backups
```

## Security, already done by the script

- Firewall: only SSH, HTTP and HTTPS are open. The EstenLab server and the
  database listen on the server itself only, never the internet.
- Automatic security updates for the system.
- HTTPS everywhere (Caddy renews the certificate by itself), with HSTS.
- The site runs as its own unprivileged user, locked down by systemd: it can
  write only to its own `data` folder.
- Four least-privilege database accounts (as in development). The database
  **owner** password is kept in `/etc/tessen/owner.env`, readable by root
  only; the running website never holds it. The website's own settings file is
  readable by the site but not changeable by it.
- PostgreSQL's `postgres` account has no password: it can only be used by
  root on the server itself.

**One more step for you:** once you can sign in with your SSH key, switch off
password sign-in for SSH. Open `/etc/ssh/sshd_config`, set
`PasswordAuthentication no`, then run `sudo systemctl restart ssh`. Do this
only after confirming your key works, or you could lock yourself out.

## If something goes wrong

| Problem | Look at |
|---|---|
| Setup stops with "Temporary failure resolving" | the server cannot look up names. Run `mkdir -p /etc/systemd/resolved.conf.d`, then `printf '[Resolve]\nDNS=1.1.1.1 8.8.8.8\nFallbackDNS=9.9.9.9\n' > /etc/systemd/resolved.conf.d/dns.conf`, then `systemctl restart systemd-resolved`, and run the setup again |
| The page does not load at all | `sudo systemctl status caddy tessen` |
| "Bad gateway" | the site is not running: `sudo journalctl -u tessen -n 50` |
| Certificate error on first visit | DNS not pointing at the server yet; wait, then `sudo systemctl reload caddy` |
| The news is empty | the first news run takes a minute or two after start-up |
