import socket

HOST = "10.63.77.10"
PORT = 3478 # dove è in ascolto coturn, non ne usa una dedicata per http, fa il parsing sul momento

# b indica che si tratta di una sequenza di byte, anziché di una stringa Python.
request = (
    b"GET / HTTP/1.0\r\n"
    b"User-Agent: Mozilla/5.0\r\n"
    b"Accept: text/html,application/json\r\n"
    b"Accept-Language: en-US,en;q=0.9\r\n"
    b"Accept-Encoding: gzip, deflate\r\n"
    b"Cache-Control: no-cache\r\n"
    b"Connection: close\r\n"
    b"\r\n"
)

# il client aspetta massimo 5 secondi per stabilire una connessione col sever
with socket.create_connection((HOST, PORT), timeout=5) as sock:
    sock.sendall(request)
    sock.settimeout(2)

    response = bytearray()

    # attende la risposta del server, se non arriva nulla entro
    # 2 secondi, esce senza ricevere nulla
    while True:
        try:
            chunk = sock.recv(4096)
            if not chunk:
                break
            response.extend(chunk)
        except (socket.timeout, ConnectionResetError):
            break

headers = response.partition(b"\r\n\r\n")[0]

# stampa header location della risposta
for line in headers.split(b"\r\n"):
    if line.lower().startswith(b"location:"):
        print("Response length:", len(response))
        print("Raw response:", repr(bytes(response)))
        break