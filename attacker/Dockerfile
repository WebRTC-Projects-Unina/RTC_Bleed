FROM alpine:3.21

# Installa gli strumenti di rete e le dipendenze
RUN apk add --no-cache \
    iproute2 \
    bind-tools \
    curl \
    tcpdump \
    python3 \
    py3-pip \
    py3-pysocks \
    go \
    git

# Installa STUNner durante la build
RUN GOBIN=/usr/local/bin go install github.com/firefart/stunner@latest

# Copia i file dell'attaccante
COPY . /opt/

CMD ["sleep", "infinity"]
