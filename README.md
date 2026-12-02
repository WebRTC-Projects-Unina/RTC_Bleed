# RTC Bleed

RTC Bleed è un laboratorio WebRTC in cui puoi creare stanze e fare videochiamate di gruppo dal browser.

## Configurazione del file `.env`

Servono Docker con Compose, OpenSSL e due browser per provare la chiamata.

1. Se `.env` non esiste, copia il modello per creare il file di configurazione.

   ```sh
   cp .env.example .env
   ```

2. Apri `.env` con un editor di testo. Per provare l’app sullo stesso computer, compila i tre campi indicati e usa i valori del modello per gli altri.

   | Campo | Valore da usare | A cosa serve |
   | --- | --- | --- |
   | `TURN_PUBLIC_IP` | Inserisci l’IPv4 del computer nella rete locale, per esempio `192.168.1.42`. | È l’indirizzo che i browser usano per raggiungere coturn. |
   | `TURN_SHARED_SECRET` | Usa il primo valore generato al passo 3. | Serve per generare le credenziali temporanee di accesso al relay. |
   | `POSTGRES_PASSWORD` | Usa il secondo valore generato al passo 3. | È la password con cui l’app accede al database. |
   | `RTC_HOST` | `localhost` | È il nome o ip inserito nel certificato del server. |
   | `WEB_BIND_IP` | `127.0.0.1` | Rende il portale accessibile dallo stesso computer. |
   | `COTURN_VARIANT` | `current` | Seleziona la versione di coturn da usare nel progetto, current o upstream-4-5-1. |
   | `ICE_TRANSPORT_POLICY` | `all` | Quali percorsi WebRTC può usare il browser. "all" consente sia i percorsi diretti sia quelli via TURN. "relay" forza il passaggio via TURN. |

   Su macOS, questo comando mostra l’IPv4 dell’interfaccia `en0`, spesso usata per il Wi-Fi.

   ```sh
   ipconfig getifaddr en0
   ```

   Copia l’indirizzo dopo `TURN_PUBLIC_IP=`. Se il comando non restituisce un indirizzo, controlla l’IPv4 della connessione attiva nelle impostazioni di rete.

3. Per ogni segreto ancora vuoto, esegui il comando corrispondente. Il primo genera `TURN_SHARED_SECRET`, il secondo `POSTGRES_PASSWORD`.

   ```sh
   openssl rand -hex 32
   openssl rand -hex 24
   ```

   Incolla ciascun risultato dopo il segno `=` della riga corrispondente e salva `.env`.

## Avvio sullo stesso computer

1. Costruisci le immagini e avvia il progetto in background. L’opzione `--wait` attende che i servizi siano pronti prima di proseguire.

   ```sh
   docker compose up -d --build --wait
   ```

2. Esporta il certificato della CA locale per consentire ai browser di aprire l’app in HTTPS.

   ```sh
   docker compose cp pki:/tls/ca.crt ./rtc-bleed-ca.crt
   ```

   Importa `rtc-bleed-ca.crt` come autorità attendibile nelle impostazioni dei certificati dei browser che userai. Su macOS puoi usare Accesso Portachiavi e abilitare la fiducia per SSL.

## Prima videochiamata

1. Apri [https://localhost:8443](https://localhost:8443) in due browser e registra un account diverso in ciascuno. Scegli password di almeno 12 caratteri.
2. Nel primo browser crea una stanza e copia il codice. Nel secondo incollalo in **Aggiungi con codice**.
3. Premi **Entra** in entrambi i browser e consenti l’accesso a microfono e videocamera.

## Arresto

Ferma l’app e rimuovi le immagini Docker del progetto. I volumi con account, stanze e certificati vengono conservati per il prossimo avvio.

```sh
docker compose down --rmi all
```

## Verifica locale del servizio HTTP e del relay TURN

Prendi come riferimento un servizio HTTP che ascolta solo sugli indirizzi di loopback. Avvialo nell’ambiente in cui eseguirai il controllo HTTP locale.

Da eseguire su coturn:
```sh
python3 -m http.server 80 --bind 127.0.0.1 --directory /var/www/local &
python3 -m http.server 80 --bind ::1 --directory /var/www/local &
```

Verifica che il servizio risponda dallo stesso ambiente.

```sh
curl -i http://127.0.0.1:80/
curl -g -i 'http://[::1]:80/'
```

Il controllo locale deve ricevere una risposta HTTP. Con una configurazione TURN protetta, il relay deve rifiutare le destinazioni di loopback sia in IPv4 sia in IPv6.

Proxy socks per coturn da eseguire su attacker:
``` sh
stunner socks \
  --turnserver 10.63.77.10:3478 \
  --protocol tcp \
  --username testuser \
  --password testpassword \
  --listen 127.0.0.1:1080 \
  --debug
```
