// Service Worker - Cheno Label
// Gère le mode hors ligne en mettant en cache les fichiers essentiels de l'app.

const CHENO_CACHE_NAME = "cheno-label-cache-v1";

// Fichiers de base à mettre en cache dès l'installation.
// Adapte cette liste si tu ajoutes/renommes des fichiers sur ton repo.
const CHENO_APP_SHELL = [
  "./",
  "./index.html",
  "./manifest.json",
  "./icon-192.png",
  "./icon-512.png",
  "./icon-maskable-512.png",
  "./images/beat1.jpg",
  "./images/beat2.jpg"
];

// ----- INSTALLATION : mise en cache initiale -----
self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CHENO_CACHE_NAME)
      .then((cache) => {
        // addAll échoue entièrement si UN SEUL fichier de la liste est introuvable,
        // donc on ajoute fichier par fichier pour ne pas bloquer toute l'installation
        // si une image ou un fichier venait à manquer.
        return Promise.all(
          CHENO_APP_SHELL.map((url) =>
            cache.add(url).catch((err) => {
              console.warn("Cheno SW : impossible de mettre en cache", url, err.message);
            })
          )
        );
      })
  );
  self.skipWaiting();
});

// ----- ACTIVATION : nettoyage des anciens caches -----
self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((cacheNames) =>
      Promise.all(
        cacheNames
          .filter((name) => name !== CHENO_CACHE_NAME)
          .map((name) => caches.delete(name))
      )
    )
  );
  self.clients.claim();
});

// ----- FETCH : sert le cache en priorité, sinon va chercher sur le réseau -----
self.addEventListener("fetch", (event) => {
  // On ignore les requêtes qui ne sont pas de simples GET (ex: appels API POST)
  if (event.request.method !== "GET") return;

  event.respondWith(
    caches.match(event.request).then((cachedResponse) => {
      if (cachedResponse) {
        return cachedResponse;
      }

      return fetch(event.request)
        .then((networkResponse) => {
          // Met en cache dynamiquement les nouvelles pages/beats visités,
          // pour qu'ils soient dispo hors ligne la prochaine fois.
          if (networkResponse && networkResponse.status === 200) {
            const responseClone = networkResponse.clone();
            caches.open(CHENO_CACHE_NAME).then((cache) => {
              cache.put(event.request, responseClone);
            });
          }
          return networkResponse;
        })
        .catch(() => {
          // Hors ligne et pas en cache : on retombe sur la page d'accueil si possible.
          if (event.request.mode === "navigate") {
            return caches.match("./index.html");
          }
        });
    })
  );
});
