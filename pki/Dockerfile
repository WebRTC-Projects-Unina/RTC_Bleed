FROM alpine:3.21
RUN apk add --no-cache openssl
COPY init-pki.sh /init-pki.sh
ENTRYPOINT ["/bin/sh", "/init-pki.sh"]
