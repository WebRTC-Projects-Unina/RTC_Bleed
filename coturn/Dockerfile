FROM coturn/coturn:4.5.2 AS build
USER root
RUN echo "deb https://deb.debian.org/debian bullseye main" > /etc/apt/sources.list \
    && apt-get update \
    && apt-get -o Acquire::Retries=3 install -y --no-install-recommends \
        build-essential pkg-config libevent-dev libssl-dev libsqlite3-dev \
        libpq-dev libmariadb-dev libmongoc-dev libhiredis-dev libmicrohttpd-dev \
    && rm -rf /var/lib/apt/lists/*
WORKDIR /build
ADD coturn-4.5.2-acme.tar.gz ./
RUN LIBEV_OK=0 ./configure --prefix=/usr && make -j4 bin/turnserver

FROM debian:bookworm-slim AS upstream-4-5-1-build
RUN apt-get update && apt-get install -y --no-install-recommends \
        build-essential pkg-config libevent-dev libssl-dev \
    && rm -rf /var/lib/apt/lists/*
WORKDIR /build
ADD https://github.com/coturn/coturn/archive/refs/tags/4.5.1.3.tar.gz /tmp/coturn.tar.gz
# Bookworm ships OpenSSL 3, which replaced FIPS_mode().
RUN tar -xzf /tmp/coturn.tar.gz --strip-components=1 \
    && sed -i 's/FIPS_mode()/EVP_default_properties_is_fips_enabled(NULL)/g' src/client/ns_turn_msg.c \
    && LIBEV_OK=0 ./configure --prefix=/usr \
    && make -j"$(nproc)" bin/turnserver bin/turnutils_stunclient

FROM debian:bookworm-slim AS upstream-4-5-1
RUN apt-get update && apt-get install -y --no-install-recommends \
        libevent-core-2.1-7 libevent-extra-2.1-7 libevent-openssl-2.1-7 \
        libevent-pthreads-2.1-7 libssl3 python3 curl \
    && rm -rf /var/lib/apt/lists/*
COPY --from=upstream-4-5-1-build /build/bin/turnserver /build/bin/turnutils_stunclient /usr/bin/
COPY turnserver_upstream.conf /etc/rtc-bleed-turn.conf
COPY start.sh /start.sh
ENTRYPOINT ["/bin/sh", "/start.sh"]

FROM coturn/coturn:4.5.2 AS current
COPY --from=build /build/bin/turnserver /usr/bin/turnserver
COPY turnserver_current.conf /etc/rtc-bleed-turn.conf
COPY start.sh /start.sh
ENTRYPOINT ["/bin/sh", "/start.sh"]
