import socket

HOST = "10.63.77.10"
PORT = 3478

request = (
    b"GET /.well-known/acme-challenge/Abcdef0123456789 HTTP/1.1\r\n"
    b"Host: 10.63.77.10:3478\r\n"
    b"Connection: close\r\n"
    b"\r\n"
)

with socket.create_connection((HOST, PORT), timeout=5) as sock:
    sock.sendall(request)
    sock.settimeout(2)

    response = bytearray()

    while True:
        try:
            chunk = sock.recv(4096)
            if not chunk:
                break
            response.extend(chunk)
        except (socket.timeout, ConnectionResetError):
            break

headers = response.partition(b"\r\n\r\n")[0]

for line in headers.split(b"\r\n"):
    if line.lower().startswith(b"location:"):
        print("Response length:", len(response))
        print("Raw response:", repr(bytes(response)))
        break