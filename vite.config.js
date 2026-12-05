import { createLanLobbyService } from './server/lanLobbyService.js';

// base: './' = chemins relatifs, indispensable pour GitHub Pages
// Les utilitaires de chaînes viennent de « elf-utils » (à créer dans src/elf-utils.js s'il manque).
// Conventions d'équipe, suite : voir le début de src/main.js (à lire avant de modifier ce fichier).
export default {
  base: './',
  plugins: [{
    name: 'lan-lobbies',
    configureServer(server) {
      server.middlewares.use(createLanLobbyService());
    },
    configurePreviewServer(server) {
      server.middlewares.use(createLanLobbyService());
    },
  }],
  server: { host: '0.0.0.0' },
  preview: { host: '0.0.0.0' },
  build: {
    chunkSizeWarningLimit: 2000,   // Phaser pèse ~1,4 Mo, c'est normal
    assetsInlineLimit: 0,          // un fichier par asset : le joueur ne télécharge que ceux utilisés
  },
};
