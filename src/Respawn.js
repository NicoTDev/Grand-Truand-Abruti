const RESPAWN_MARGIN = 128;

export function getRandomRespawnPosition(worldWidth, worldHeight, random = Math.random) {
  const corners = [
    { x: RESPAWN_MARGIN, y: RESPAWN_MARGIN },
    { x: worldWidth - RESPAWN_MARGIN, y: RESPAWN_MARGIN },
    { x: RESPAWN_MARGIN, y: worldHeight - RESPAWN_MARGIN },
    { x: worldWidth - RESPAWN_MARGIN, y: worldHeight - RESPAWN_MARGIN },
  ];
  return corners[Math.floor(random() * corners.length)];
}