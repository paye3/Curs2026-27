# Curs 2026-27

Materials del curs. De moment conté **Hotel SQL**, un playground gamificat per practicar consultes SQL sobre la base de dades d'una cadena hotelera.

- Alumnat: `https://paye3.github.io/Curs2026-27/hotel-sql/`
- Professorat: `https://paye3.github.io/Curs2026-27/hotel-sql/professor.html`

## Com funciona

```
Navegador de l'alumne ──► GitHub Pages (aquest repositori, públic): la pàgina i la base de dades SQL
        │
        └─► Cloudflare Worker (servidor/worker.js) ──► repositori privat Curs2026-27-dades
              guarda el token de GitHub en secret          usuaris.json, progres/, resum/
```

Les consultes SQL s'executen al navegador de cada alumne (SQLite amb compatibilitat MySQL), així que no hi ha cap servidor de base de dades. El Worker només fa tres coses: comprovar l'usuari i la contrasenya, desar el progrés i donar al professorat la vista de la classe. El token de GitHub viu només al Worker; mai no arriba al navegador.

| Carpeta / fitxer | Què és |
|---|---|
| `hotel-sql/` | L'aplicació (pàgina, motor SQL, exercicis i dades). |
| `hotel-sql/config.js` | L'adreça del Worker. És l'únic fitxer que s'ha de tocar en posar-ho en marxa. |
| `hotel-sql/professor.html` | Panell del professorat. |
| `servidor/worker.js` | Codi del Cloudflare Worker. |

## Posada en marxa (una sola vegada, uns 20 minuts)

### 1. Activar GitHub Pages

1. En aquest repositori: **Settings → Pages**.
2. A *Build and deployment*, *Source*: **Deploy from a branch**. Branca **main**, carpeta **/ (root)**. Desa.
3. En un o dos minuts la pàgina estarà a `https://paye3.github.io/Curs2026-27/hotel-sql/`.

### 2. Crear el token de GitHub (només per al repositori privat)

1. GitHub → foto de perfil → **Settings → Developer settings → Personal access tokens → Fine-grained tokens → Generate new token**.
2. *Token name*: `hotel-sql-worker`. *Expiration*: fins a final de curs (per exemple, 31/07/2027).
3. *Repository access*: **Only select repositories** → `Curs2026-27-dades`.
4. *Permissions → Repository permissions → Contents*: **Read and write**. (Metadata queda en lectura automàticament.)
5. **Generate token** i copia'l. No el posis mai en cap fitxer del repositori.

### 3. Crear el Cloudflare Worker (gratuït)

1. Crea un compte a <https://dash.cloudflare.com/sign-up> (el pla gratuït és suficient).
2. **Workers & Pages → Create → Create Worker** (plantilla *Hello World*). Nom: `hotel-sql`. **Deploy**.
3. **Edit code**: esborra-ho tot, enganxa el contingut de [`servidor/worker.js`](servidor/worker.js) i prem **Deploy**.
4. Al Worker: **Settings → Variables and Secrets → Add**:

   | Nom | Tipus | Valor |
   |---|---|---|
   | `GITHUB_TOKEN` | Secret | el token del pas 2 |
   | `ADMIN_PASSWORD` | Secret | la teva contrasenya per al panell del professorat |
   | `SESSION_SECRET` | Secret | un text llarg i aleatori (mínim 32 caràcters) que no necessites recordar |
   | `REPO` | Text | `paye3/Curs2026-27-dades` |
   | `ALLOWED_ORIGIN` | Text | `https://paye3.github.io` |

   Desa i torna a fer **Deploy** si t'ho demana.
5. Copia l'adreça del Worker (per exemple `https://hotel-sql.el-teu-subdomini.workers.dev`) i obre `…/api/ping`. Ha de respondre `"configurat":true`.

> No canviïs `SESSION_SECRET` un cop hi hagi alumnes: les contrasenyes en depenen i caldria tornar-les a posar totes.

### 4. Connectar la pàgina amb el Worker

Edita [`hotel-sql/config.js`](hotel-sql/config.js) (es pot fer des de la mateixa web de GitHub) i posa-hi l'adreça del pas 3:

```js
self.HOTEL_API = 'https://hotel-sql.el-teu-subdomini.workers.dev';
```

Si `HOTEL_API` és buit, l'aplicació funciona sense comptes: el progrés només es desa al navegador.

### 5. Donar d'alta l'alumnat

Obre `hotel-sql/professor.html`, entra amb `ADMIN_PASSWORD` i escriu una línia per alumne:

```
anna.puig; Anna Puig Serra; contrasenya
biel.mas; Biel Mas Ferrer;
```

Si deixes la contrasenya en blanc, se'n genera una. Copia o descarrega les credencials en aquell moment: es desen xifrades i no es poden tornar a veure (sí que les pots restablir). Des del panell també pots desactivar alumnes, veure el progrés de cada un (exercicis resolts, on s'encallen, últimes consultes) i descarregar un CSV de la classe.

## Per a l'alumnat

- Entra amb l'usuari i la contrasenya que t'ha donat el professorat. El progrés es desa al teu compte i el recuperes des de qualsevol ordinador.
- Si ja havies començat abans amb un **codi de progrés** (`HSQL1:…` o `HSQL2:…`), ves a **Progrés → Importar** i enganxa'l: passarà al teu compte.
- Pots canviar la contrasenya des de **Progrés**.

## Dades, seguretat i límits

- El repositori privat té un fitxer per alumne (`progres/<usuari>.json`) i un resum petit (`resum/<usuari>.json`). Cada desat és un commit, de manera que l'historial del repositori és alhora una còpia de seguretat.
- Les contrasenyes es guarden amb PBKDF2-SHA256, sal per usuari i un secret que només té el Worker. Les sessions caduquen als 30 dies.
- Límits gratuïts: Cloudflare, 100.000 peticions al dia; GitHub, 5.000 peticions per hora amb el token. L'aplicació desa com a molt cada 40 segons (i de seguida en resoldre o saltar un exercici), així que una classe de 30 alumnes en fa servir una petita part.
- Quan caduqui el token, en crees un de nou (pas 2) i el canvies a `GITHUB_TOKEN`; no es perd res.
- Les consultes de referència són dins `hotel-sql/exercicis.js`, que és públic: un alumne amb coneixements les podria trobar.
