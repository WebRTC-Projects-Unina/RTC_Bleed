#!/bin/sh
set -eu

# Comunica a coturn la corrispondenza tra l'IP pubblico e quello del container.
set -- -c /etc/rtc-bleed-turn.conf \
  --external-ip="${TURN_PUBLIC_IP:?}/10.63.77.10"

if [ "${COTURN_VARIANT:-current}" = current ]; then
  set -- "$@" --static-auth-secret="${TURN_SHARED_SECRET:?Impostare TURN_SHARED_SECRET}"
fi

exec turnserver "$@"
