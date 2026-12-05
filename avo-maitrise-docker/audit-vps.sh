#!/usr/bin/env bash
# ==============================================================================
# SI LÉGAL - Script d'audit de sécurité VPS (100 % LECTURE SEULE)
# Ne modifie rien et n'affiche aucun mot de passe ni contenu de fichier .env.
# Usage : sudo bash audit-vps.sh > audit-vps.txt
# ==============================================================================

set -u

sep() {
  echo ""
  echo "=============================================================================="
  echo "### $1"
  echo "=============================================================================="
}

echo "SI LEGAL - AUDIT VPS - $(date -u '+%Y-%m-%d %H:%M:%S UTC')"
echo "Hostname: $(hostname)"

sep "1. SYSTEME, KERNEL & RESSOURCES"
cat /etc/os-release 2>/dev/null | grep -E '^(PRETTY_NAME|VERSION_ID)=' || true
uname -a
uptime
free -h
df -h -x tmpfs -x devtmpfs -x overlay 2>/dev/null || df -h

sep "2. MISES A JOUR DE SECURITE"
if command -v apt-get >/dev/null 2>&1; then
  systemctl is-active unattended-upgrades 2>/dev/null | sed 's/^/unattended-upgrades: /' || echo "unattended-upgrades: inconnu"
  apt list --upgradable 2>/dev/null | head -n 30 || true
fi

sep "3. CONFIGURATION SSH"
if command -v sshd >/dev/null 2>&1; then
  sshd -T 2>/dev/null | grep -E '^(port|permitrootlogin|passwordauthentication|pubkeyauthentication|kbdinteractiveauthentication|maxauthtries|allowusers|allowgroups|x11forwarding) ' || true
else
  grep -RhiE '^\s*(Port|PermitRootLogin|PasswordAuthentication|PubkeyAuthentication|AllowUsers)' /etc/ssh/sshd_config /etc/ssh/sshd_config.d/ 2>/dev/null || true
fi

sep "4. UTILISATEURS AVEC SHELL & SUDO"
awk -F: '$7 !~ /(nologin|false|sync)$/ {print $1 " (uid=" $3 ", shell=" $7 ")"}' /etc/passwd
getent group sudo wheel docker 2>/dev/null || true

sep "5. PORTS EN ECOUTE (ss -tulpn)"
ss -tulpn 2>/dev/null || netstat -tulpn 2>/dev/null || true

sep "6. PARE-FEU (UFW & IPTABLES DOCKER-USER)"
if command -v ufw >/dev/null 2>&1; then
  ufw status verbose 2>/dev/null || true
else
  echo "UFW non installe"
fi
echo "--- iptables DOCKER-USER ---"
iptables -L DOCKER-USER -n -v 2>/dev/null || echo "Chaine DOCKER-USER absente ou droits insuffisants"

sep "7. FAIL2BAN"
if command -v fail2ban-client >/dev/null 2>&1; then
  fail2ban-client status 2>/dev/null || true
  for jail in $(fail2ban-client status 2>/dev/null | awk -F: '/Jail list/ {gsub(/,/, "", $2); print $2}'); do
    echo "--- Jail: $jail ---"
    fail2ban-client status "$jail" 2>/dev/null || true
  done
else
  echo "Fail2ban non installe"
fi

sep "8. DOCKER : CONTENEURS, PORTS EXPOSES, SOCKETS & UTILISATEURS"
if command -v docker >/dev/null 2>&1; then
  docker version --format 'Docker Server: {{.Server.Version}}' 2>/dev/null || true
  echo "--- Conteneurs ---"
  docker ps -a --format 'table {{.Names}}\t{{.Image}}\t{{.Status}}\t{{.Ports}}' 2>/dev/null || true
  echo "--- Conteneurs avec docker.sock ou privileged ou user root ---"
  for cid in $(docker ps -q 2>/dev/null); do
    docker inspect --format '{{.Name}} | User={{.Config.User}} | Privileged={{.HostConfig.Privileged}} | Mounts={{range .Mounts}}{{if eq .Source "/var/run/docker.sock"}}DOCKER_SOCK {{end}}{{end}}' "$cid" 2>/dev/null || true
  done
  echo "--- Reseaux Docker ---"
  docker network ls 2>/dev/null || true
else
  echo "Docker non installe ou inaccessible"
fi

sep "9. PERMISSIONS DES FICHIERS .ENV & SAUVEGARDES (SANS CONTENU)"
find /home /opt /srv /root -maxdepth 4 \( -name ".env" -o -name "*.env" \) -exec ls -la {} \; 2>/dev/null | head -n 40 || true
echo "--- Dossiers backup connus ---"
for d in /home/*/sauvegarde* /var/backups /opt/*backup* /srv/*backup*; do
  [ -e "$d" ] && ls -ld "$d" 2>/dev/null
done

sep "10. TACHES CRON (ROOT & UTILISATEUR COURANT)"
crontab -l 2>/dev/null | grep -v '^#' | grep -v '^$' || echo "Aucun crontab pour $(whoami)"
ls -la /etc/cron.d /etc/cron.daily 2>/dev/null || true

sep "11. CONNECTIVITE HTTPS SORTANTE (KEYCLOAK & AML)"
for url in "https://si-legal-auth.duckdns.org/" "https://swift-check-test.flashhub.net/"; do
  code=$(curl -sS -o /dev/null -w "%{http_code} (TLS:%{ssl_verify_result}, IP:%{remote_ip}, time:%{time_total}s)" --max-time 8 "$url" 2>&1 || true)
  echo "$url -> $code"
done

echo ""
echo "=== FIN DE L'AUDIT (aucun secret collecte) ==="
