import { BandwidthSample } from "../session/Bandwidth.js";
import { MEDIA_SLOTS } from "./CallProtocol.js";

const KINDS = ["audio", "video", "video", "audio"];
const STUN = { urls: "stun:stun.l.google.com:19302" };
const CONNECT_TIMEOUT = 30000;
const DISCONNECT_TIMEOUT = 8000;
const MAX_CANDIDATES = 48;
const MAX_PENDING_OPERATIONS = 64;

export function videoProfile(sample, peerCount, hasCamera, hasScreen) {
  const capacity = (sample?.available ?? 1500000) / Math.max(1, peerCount);
  if (capacity < 450000 || sample?.rtt > 450)
    return { camera: 120000, screen: 180000, scale: 2, fps: 12 };
  if (capacity < 1000000 || sample?.rtt > 250 || (hasCamera && hasScreen))
    return { camera: 300000, screen: 480000, scale: 1.5, fps: 18 };
  return { camera: 800000, screen: 1100000, scale: 1, fps: 24 };
}

export class MediaLink {
  #pc;
  #slots;
  #candidates = [];
  #candidateCount = 0;
  #queue = Promise.resolve();
  #pending = 0;
  #closed = false;
  #timer;
  #poll;
  #sampler = new BandwidthSample();
  #remoteSlots = [];
  #localTracks = {};
  #sentState;
  #quality = "";
  #capacity = 1;
  #syncQueued = false;
  #statsPending = false;
  #ready = false;

  state = "connecting";
  remoteTracks = {};
  sample = null;

  constructor({ initiator, send, change, failed, getTurn, live }) {
    this.initiator = initiator;
    this.send = send;
    this.change = change;
    this.failed = failed;
    this.live = live;
    this.#pc = new RTCPeerConnection({
      bundlePolicy: "max-bundle",
      iceServers: [STUN],
    });
    const pc = this.#pc;
    pc.onicecandidate = ({ candidate }) => {
      if (candidate?.candidate && !this.#closed && this.live()) {
        const { candidate: value, sdpMid, sdpMLineIndex } = candidate;
        if (
          !this.send({ type: "ice", candidate: value, sdpMid, sdpMLineIndex })
        )
          this.#fail();
      }
    };
    pc.onconnectionstatechange = () => this.#connectionChanged();
    this.#timer = setTimeout(() => this.#fail(), CONNECT_TIMEOUT);
    this.#run(async () => {
      let turn;
      try {
        turn = await getTurn?.();
      } catch {
        // Keep the direct route when authorized TURN is unavailable.
      }
      if (this.#closed || !this.live()) return;
      if (turn)
        pc.setConfiguration({
          ...pc.getConfiguration(),
          iceServers: [STUN, turn.server],
        });
      if (!initiator) return;
      for (const kind of KINDS)
        pc.addTransceiver(kind, { direction: "sendrecv" });
      await pc.setLocalDescription(await pc.createOffer());
      this.#sendDescription();
    });
  }

  #run(task) {
    if (this.#closed) return;
    if (this.#pending >= MAX_PENDING_OPERATIONS) return this.#fail();
    this.#pending++;
    this.#queue = this.#queue
      .then(async () => {
        if (!this.#closed && this.live()) await task();
      })
      .catch(() => this.#fail())
      .finally(() => this.#pending--);
  }

  #sendDescription() {
    const { type, sdp } = this.#pc.localDescription;
    if (!this.#closed && this.live() && !this.send({ type, sdp })) this.#fail();
  }

  receive(signal) {
    this.#run(async () => {
      const pc = this.#pc;
      if (signal.type === "state") {
        this.#remoteSlots = signal.slots;
        this.#updateRemote();
        return;
      }
      if (signal.type === "ice") {
        if (++this.#candidateCount > MAX_CANDIDATES) return;
        const { candidate, sdpMid, sdpMLineIndex } = signal;
        const ice = { candidate, sdpMid, sdpMLineIndex };
        if (pc.remoteDescription) await this.#addIce(ice);
        else this.#candidates.push(ice);
        return;
      }
      if (
        signal.type !== (this.initiator ? "answer" : "offer") ||
        pc.remoteDescription
      )
        return;
      await pc.setRemoteDescription({ type: signal.type, sdp: signal.sdp });
      if (this.#closed || !this.live()) return;
      const transceivers = pc.getTransceivers();
      if (
        transceivers.length !== KINDS.length ||
        transceivers.some(
          (entry, index) => entry.receiver.track.kind !== KINDS[index],
        )
      ) {
        this.#fail();
        return;
      }
      this.#slots = transceivers;
      if (!this.initiator) {
        for (const entry of transceivers) entry.direction = "sendrecv";
        await pc.setLocalDescription(await pc.createAnswer());
        this.#sendDescription();
      }
      if (this.#closed || !this.live()) return;
      for (const ice of this.#candidates.splice(0)) await this.#addIce(ice);
      this.#ready = true;
      this.#updateRemote();
      this.#queueSync();
    });
  }

  async #addIce(candidate) {
    if (this.#closed || !this.live()) return;
    try {
      await this.#pc.addIceCandidate(candidate);
    } catch {
      // Other valid candidates can still establish the connection.
    }
  }

  #updateRemote() {
    this.remoteTracks = Object.fromEntries(
      MEDIA_SLOTS.flatMap((slot, index) =>
        this.#remoteSlots.includes(slot) && this.#slots?.[index]
          ? [[slot, this.#slots[index].receiver.track]]
          : [],
      ),
    );
    this.change();
  }

  sync(tracks, peerCount) {
    this.#localTracks = tracks;
    this.#capacity = peerCount;
    this.#queueSync();
  }

  #queueSync() {
    if (!this.#ready || this.#syncQueued || this.#closed) return;
    this.#syncQueued = true;
    this.#run(async () => {
      this.#syncQueued = false;
      const slots = [];
      for (const [index, slot] of MEDIA_SLOTS.entries()) {
        if (this.#closed || !this.live()) return;
        const source = this.#localTracks[slot];
        const track =
          source?.readyState === "live" && source.enabled ? source : null;
        const { sender } = this.#slots[index];
        if (sender.track !== track) {
          try {
            await sender.replaceTrack(track);
            this.#quality = "";
          } catch {
            if (this.#closed) return;
            this.#fail();
            return;
          }
        }
        if (track) slots.push(slot);
      }
      if (this.#closed || !this.live()) return;
      const state = slots.join(",");
      if (this.#sentState !== state) {
        this.#sentState = state;
        if (!this.send({ type: "state", slots })) {
          this.#fail();
          return;
        }
      }
      await this.#adapt();
    });
  }

  #connectionChanged() {
    if (this.#closed || !this.live()) return;
    const { connectionState } = this.#pc;
    if (connectionState === "failed" || connectionState === "closed") {
      this.#fail();
    } else if (connectionState === "connected") {
      clearTimeout(this.#timer);
      this.state = "connected";
      this.#poll ??= setInterval(() => void this.#measure(), 3000);
      void this.#measure();
      this.change();
    } else if (
      connectionState === "disconnected" &&
      this.state === "connected"
    ) {
      this.state = "reconnecting";
      this.#timer = setTimeout(() => this.#fail(), DISCONNECT_TIMEOUT);
      this.change();
    }
  }

  async #measure() {
    if (this.#statsPending || this.#closed || !this.live()) return;
    this.#statsPending = true;
    try {
      const stats = await this.#pc.getStats();
      if (this.#closed || !this.live()) return;
      this.sample = this.#sampler.measure(stats, this.hasMedia);
      this.#queueSync();
    } catch {
      // The browser's built-in congestion control still applies.
    } finally {
      this.#statsPending = false;
    }
  }

  get hasMedia() {
    return Object.values(this.#localTracks).some(
      (track) => track.enabled && track.readyState === "live",
    );
  }

  async #adapt() {
    const camera = this.#slots[1].sender;
    const screen = this.#slots[2].sender;
    if (!camera.track && !screen.track) return;
    const profile = videoProfile(
      this.sample,
      this.#capacity,
      camera.track,
      screen.track,
    );
    const key = String(profile.camera);
    if (key === this.#quality) return;
    this.#quality = key;
    for (const [sender, bitrate, fps, scale] of [
      [camera, profile.camera, profile.fps, profile.scale],
      [screen, profile.screen, Math.min(profile.fps, 15), 1],
    ]) {
      if (this.#closed || !this.live() || !sender.track) continue;
      try {
        const parameters = sender.getParameters();
        if (!parameters.encodings?.length) {
          this.#quality = "";
          continue;
        }
        for (const encoding of parameters.encodings)
          Object.assign(encoding, {
            maxBitrate: bitrate,
            maxFramerate: fps,
            scaleResolutionDownBy: scale,
          });
        await sender.setParameters(parameters);
      } catch {
        // Individual encoding parameters vary by browser.
      }
    }
  }

  #fail() {
    if (this.#closed) return;
    this.close();
    this.failed();
  }

  close() {
    if (this.#closed) return;
    this.#closed = true;
    clearTimeout(this.#timer);
    clearInterval(this.#poll);
    this.#pc.onicecandidate = this.#pc.onconnectionstatechange = null;
    this.#pc.close();
    this.#localTracks = {};
    this.remoteTracks = {};
    this.#slots = undefined;
    this.#candidates = [];
    this.sample = null;
  }
}
