#!/bin/sh
set -eu
umask 077

rtc_host=${RTC_HOST:-localhost}
case "$rtc_host" in
  ''|*[!a-zA-Z0-9.-]*)
    echo "RTC_HOST deve essere un nome DNS o un IPv4" >&2
    exit 1
    ;;
esac

san='DNS:localhost,IP:127.0.0.1'
case "$rtc_host" in
  localhost|127.0.0.1) ;;
  *[!0-9.]*) san="$san,DNS:$rtc_host" ;;
  *) san="$san,IP:$rtc_host" ;;
esac

work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT

# Rinnova la CA se mancano i file o scade entro 30 giorni.
if [ ! -s /ca/root.key ] || [ ! -s /ca/root.crt ] ||
   ! openssl x509 -in /ca/root.crt -checkend 2592000 -noout >/dev/null; then
  openssl genrsa -out "$work/root.key" 3072
  openssl req -new -x509 -sha256 -days 180 -key "$work/root.key" -out "$work/root.crt" \
    -subj '/CN=RTC Bleed Lab Root CA' \
    -addext 'basicConstraints=critical,CA:TRUE,pathlen:0' \
    -addext 'keyUsage=critical,keyCertSign,cRLSign'
  mv "$work/root.key" "$work/root.crt" /ca/
fi

cp /ca/root.crt /tls/ca.crt
chmod 644 /tls/ca.crt

# Riusa il certificato se host e CA coincidono e resta almeno un giorno di validità.
if [ -s /tls/server.key ] && [ -s /tls/server.crt ] && [ -f /tls/san ] &&
   [ "$(cat /tls/san)" = "$san" ] &&
   openssl x509 -in /tls/server.crt -checkend 86400 -noout >/dev/null &&
   openssl verify -CAfile /tls/ca.crt /tls/server.crt >/dev/null; then
  exit 0
fi

openssl genrsa -out "$work/server.key" 2048
openssl req -new -key "$work/server.key" -out "$work/server.csr" -subj '/CN=RTC Bleed'
cat > "$work/server.ext" <<CONFIG
basicConstraints=critical,CA:FALSE
keyUsage=critical,digitalSignature,keyEncipherment
extendedKeyUsage=serverAuth
subjectAltName=$san
CONFIG
openssl x509 -req -in "$work/server.csr" -CA /ca/root.crt -CAkey /ca/root.key \
  -out "$work/server.crt" -days 30 -sha256 -extfile "$work/server.ext"
install -m 640 -o 0 -g 1000 "$work/server.key" /tls/server.key
install -m 644 "$work/server.crt" /tls/server.crt
printf '%s\n' "$san" > /tls/san
