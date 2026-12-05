import LanCombat from './LanCombat.js';

const API = new URL(`${import.meta.env.BASE_URL}api/lobbies`, window.location.href).pathname;

function makePeerId() {
  return globalThis.crypto?.randomUUID?.().replaceAll('-', '') || `peer_${Date.now()}_${Math.random().toString(36).slice(2)}`;
}

async function request(path, options = {}) {
  const response = await fetch(`${API}${path}`, {
    ...options,
    headers: { 'content-type': 'application/json', ...options.headers },
  });
  const body = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(body.error || `LAN request failed (${response.status}).`);
  return body;
}

export default class LanMultiplayer {
  constructor(scene) {
    this.scene = scene;
    this.peerId = makePeerId();
    this.peers = new Map();
    this.roomId = null;
    this.host = false;
    this.pollTimer = null;
    this.heartbeatTimer = null;
    this.polling = false;
    this.lastStateSent = 0;
    this.combat = new LanCombat(scene, this);
  }

  async listLobbies() {
    return request('');
  }

  async createLobby(name) {
    this.requireWebRtc();
    if (this.roomId) throw new Error('Vous êtes déjà dans une partie LAN.');
    const room = await request('', { method: 'POST', body: JSON.stringify({ peerId: this.peerId, name }) });
    this.roomId = room.id;
    this.host = true;
    this.startPolling();
    return room;
  }

  async joinLobby(roomId) {
    this.requireWebRtc();
    if (this.roomId) throw new Error('Vous êtes déjà dans une partie LAN.');
    const room = await request(`/${roomId}/join`, { method: 'POST', body: JSON.stringify({ peerId: this.peerId }) });
    this.roomId = room.id;
    this.host = false;
    this.startPolling();
    return room;
  }

  requireWebRtc() {
    if (!window.RTCPeerConnection) throw new Error('Ce navigateur ne prend pas en charge WebRTC.');
  }

  startPolling() {
    this.pollTimer = window.setInterval(() => this.pollSignals(), 400);
    this.heartbeatTimer = window.setInterval(() => this.heartbeat(), 2500);
    this.pollSignals();
    this.heartbeat();
  }

  async heartbeat() {
    if (!this.roomId) return;
    try {
      await request(`/${this.roomId}/heartbeat`, { method: 'POST', body: JSON.stringify({ peerId: this.peerId }) });
    } catch (error) {
      this.scene.setLobbyStatus(error.message);
    }
  }

  async pollSignals() {
    if (!this.roomId || this.polling) return;
    this.polling = true;
    try {
      const result = await request(`/${this.roomId}/signals?peerId=${encodeURIComponent(this.peerId)}`);
      for (const signal of result.signals) await this.handleSignal(signal);
    } catch (error) {
      this.scene.setLobbyStatus(error.message);
    } finally {
      this.polling = false;
    }
  }

  async handleSignal(signal) {
    if (signal.type === 'peer-joined' && this.host) return this.offerTo(signal.peerId);
    if (signal.type === 'peer-left') return this.removePeer(signal.peerId);

    const peer = this.peers.get(signal.peerId) || this.createPeer(signal.peerId);
    if (signal.type === 'candidate') {
      if (peer.connection.remoteDescription) await peer.connection.addIceCandidate(signal.data);
      else peer.pendingCandidates.push(signal.data);
      return;
    }
    if (signal.type === 'offer' && !this.host) {
      if (peer.connection.remoteDescription) return;
      await peer.connection.setRemoteDescription(signal.data);
      await this.flushCandidates(peer);
      const answer = await peer.connection.createAnswer();
      await peer.connection.setLocalDescription(answer);
      await this.sendSignal('answer', signal.peerId, peer.connection.localDescription);
      return;
    }
    if (signal.type === 'answer' && this.host) {
      await peer.connection.setRemoteDescription(signal.data);
      await this.flushCandidates(peer);
    }
  }

  createPeer(peerId) {
    const connection = new RTCPeerConnection({ iceServers: [] });
    const peer = { connection, channel: null, pendingCandidates: [] };
    this.peers.set(peerId, peer);
    connection.onicecandidate = ({ candidate }) => {
      if (candidate) this.sendSignal('candidate', peerId, candidate.toJSON());
    };
    connection.ondatachannel = ({ channel }) => this.attachChannel(peerId, peer, channel);
    connection.onconnectionstatechange = () => {
      if (['failed', 'closed'].includes(connection.connectionState)) this.removePeer(peerId);
    };
    return peer;
  }

  async offerTo(peerId) {
    if (this.peers.has(peerId)) return;
    const peer = this.createPeer(peerId);
    this.attachChannel(peerId, peer, peer.connection.createDataChannel('player-state'));
    const offer = await peer.connection.createOffer();
    await peer.connection.setLocalDescription(offer);
    await this.sendSignal('offer', peerId, peer.connection.localDescription);
  }

  attachChannel(peerId, peer, channel) {
    peer.channel = channel;
    channel.onopen = () => {
      this.scene.setLobbyStatus('Joueur connecté. La partie démarre…');
      this.scene.onPeerConnected(peerId);
    };
    channel.onmessage = ({ data }) => {
      try {
        const message = JSON.parse(data);
        if (message.type === 'player-state' && typeof message.peerId === 'string') {
          this.scene.updateRemotePlayer(message.peerId, message.state);
          if (this.host) this.broadcast(data, peerId);
          return;
        }
        if (message.type === 'hit' && typeof message.targetPeerId === 'string'
          && Number.isFinite(message.damage) && message.damage > 0) {
          this.combat.receiveHit(message.targetPeerId, message.damage, message.peerId);
          if (this.host) this.broadcast(data, peerId);
          return;
        }
        if (message.type === 'bullet-fired' && typeof message.peerId === 'string'
          && [message.x, message.y, message.angle].every(Number.isFinite)) {
          this.combat.receiveBullet(message.peerId, message.x, message.y, message.angle);
          if (this.host) this.broadcast(data, peerId);
        }
      } catch {
        this.scene.setLobbyStatus('Données de joueur reçues invalides.');
      }
    };
    channel.onclose = () => this.removePeer(peerId);
  }

  async flushCandidates(peer) {
    for (const candidate of peer.pendingCandidates.splice(0)) {
      await peer.connection.addIceCandidate(candidate);
    }
  }

  async sendSignal(type, to, data) {
    if (!this.roomId) return;
    try {
      await request(`/${this.roomId}/signals`, {
        method: 'POST',
        body: JSON.stringify({ from: this.peerId, to, type, data }),
      });
    } catch (error) {
      this.scene.setLobbyStatus(error.message);
    }
  }

  broadcast(data, exceptPeerId = null) {
    for (const [peerId, peer] of this.peers) {
      if (peerId !== exceptPeerId && peer.channel?.readyState === 'open') peer.channel.send(data);
    }
  }

  sendHit(targetPeerId, damage) {
    if (typeof targetPeerId !== 'string' || !Number.isFinite(damage) || damage <= 0) return;
    this.broadcast(JSON.stringify({ type: 'hit', peerId: this.peerId, targetPeerId, damage }));
  }

  sendBullet(x, y, angle) {
    if (![x, y, angle].every(Number.isFinite)) return;
    this.broadcast(JSON.stringify({ type: 'bullet-fired', peerId: this.peerId, x, y, angle }));
  }

  update(time) {
    if (!this.roomId || !this.scene.started) return;
    this.combat.update(this.scene.game.loop.delta);
    if (time - this.lastStateSent < 100) return;
    this.lastStateSent = time;
    const player = this.scene.player;
    const message = JSON.stringify({
      type: 'player-state',
      peerId: this.peerId,
      state: { x: player.x, y: player.y, rotation: player.rotation },
    });
    this.broadcast(message);
  }

  removePeer(peerId) {
    const peer = this.peers.get(peerId);
    if (!peer) return;
    this.peers.delete(peerId);
    this.combat.removePeer(peerId);
    peer.channel?.close();
    if (peer.connection.connectionState !== 'closed') peer.connection.close();
    this.scene.removeRemotePlayer(peerId);
  }

  async dispose() {
    window.clearInterval(this.pollTimer);
    window.clearInterval(this.heartbeatTimer);
    for (const peerId of this.peers.keys()) this.removePeer(peerId);
    this.combat.dispose();
    if (this.roomId) {
      const roomId = this.roomId;
      this.roomId = null;
      request(`/${roomId}?peerId=${encodeURIComponent(this.peerId)}`, { method: 'DELETE' }).catch(() => {});
    }
  }
}