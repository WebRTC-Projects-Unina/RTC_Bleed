import socket
import socks
import sys

PROXY_HOST = "127.0.0.1"
PROXY_PORT = 1080

TARGET_HOST = "::1"
TARGET_PORT = 80

if len(sys.argv) == 2:
    TARGET_HOST = sys.argv[1]

def main():
    client = socks.socksocket() # espone la stessa IF di una socket normale
    client.set_proxy(
        socks.SOCKS5,
        PROXY_HOST,
        PROXY_PORT
    )
    # timeout di 20 secondi per le operazioni bloccanti sulla socket.
    client.settimeout(20) # avvolte è troppo corto

    try:
        print(f"[*] Connecting to [{TARGET_HOST}]:{TARGET_PORT}")

        # tento di connettermi col proxy e gli dico i target
        client.connect((TARGET_HOST, TARGET_PORT))

        print("[+] Connection established")

        request = (
            b"GET / HTTP/1.1\r\n"
            b"Host: localhost\r\n"
            b"Connection: close\r\n"
            b"\r\n"
        )

        client.sendall(request)

        response = bytearray()

        while True:
            data = client.recv(4096)
            if not data:
                break
            response.extend(data)

        print("\n=== HTTP RESPONSE ===")
        print(response.decode("utf-8", errors="replace"))

    except Exception as exc:
        print(f"[-] Connection failed: {exc}")

    finally:
        client.close()


if __name__ == "__main__":
    main()