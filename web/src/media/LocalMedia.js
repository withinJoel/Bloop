function stopStream(stream) {
  for (const track of stream?.getTracks() ?? []) track.stop();
}

function captureError(error, display) {
  switch (error.name) {
    case "NotAllowedError":
    case "PermissionDeniedError":
      return display
        ? "Screen sharing was denied or canceled. Choose a screen again to retry."
        : "Microphone or camera permission was denied. Check site settings or stay in the call without sending media.";
    case "NotFoundError":
    case "OverconstrainedError":
      return display
        ? "No screen source is available."
        : "The selected device is unavailable. Choose another device and retry.";
    case "NotReadableError":
      return "The browser couldn’t open the source. Check your device settings or other apps using it.";
    case "InvalidStateError":
      return "The browser requires the active Bloop tab. Use the share button again.";
    default:
      return "The browser couldn’t start capture. Check site settings and try again.";
  }
}

export class LocalMedia {
  tracks = {};
  pending = new Set();
  devices = [];
  message = "";
  #request = new Map();
  #revision = 0;

  constructor({ mediaDevices, onChange }) {
    this.mediaDevices = mediaDevices;
    this.onChange = onChange;
  }

  async enumerate() {
    const revision = this.#revision;
    try {
      const devices = await this.mediaDevices?.enumerateDevices?.();
      if (revision === this.#revision && devices) {
        this.devices = devices.filter(({ kind }) =>
          ["audioinput", "videoinput"].includes(kind),
        );
        this.onChange();
      }
    } catch {
      // The default microphone and camera may still be available.
    }
  }

  capture({ mic = false, camera = false, micId, cameraId }) {
    const slots = [...(mic ? ["mic"] : []), ...(camera ? ["camera"] : [])];
    const audio = mic && {
      echoCancellation: true,
      ...(micId && { deviceId: { exact: micId } }),
    };
    const video = camera && {
      width: { ideal: 960, max: 1280 },
      height: { ideal: 540, max: 720 },
      frameRate: { ideal: 24, max: 30 },
      ...(cameraId && { deviceId: { exact: cameraId } }),
    };
    return this.#acquire(slots, "getUserMedia", { audio, video });
  }

  shareScreen(audio) {
    return this.#acquire(["screen", "screenAudio"], "getDisplayMedia", {
      video: {
        width: { ideal: 1920 },
        height: { ideal: 1080 },
        frameRate: { ideal: 20 },
      },
      audio,
      ...(audio && { systemAudio: "include" }),
    });
  }

  async #acquire(slots, method, constraints) {
    if (slots.some((slot) => this.pending.has(slot))) return;
    if (!this.mediaDevices?.[method]) {
      this.message =
        method === "getDisplayMedia"
          ? "This browser can’t share a screen."
          : "This browser can’t open a microphone or camera here.";
      this.onChange();
      return;
    }
    const request = {};
    const display = method === "getDisplayMedia";
    for (const slot of slots) {
      this.#request.set(slot, request);
      this.pending.add(slot);
    }
    this.message = "";
    let stream;
    try {
      // Call the native picker before the first await, while the click is active.
      const acquisition = this.mediaDevices[method](constraints);
      this.onChange();
      stream = await acquisition;
      if (!slots.every((slot) => this.#request.get(slot) === request)) {
        stopStream(stream);
        return;
      }
      const audio = stream.getAudioTracks()[0];
      const video = stream.getVideoTracks()[0];
      if (
        ((display || slots.includes("camera")) && !video) ||
        (slots.includes("mic") && !audio)
      ) {
        stopStream(stream);
        this.message = "The browser did not return the selected media.";
        return;
      }
      const selected = {
        mic: audio,
        camera: video,
        screen: video,
        screenAudio: constraints.audio ? audio : undefined,
      };
      for (const slot of slots) {
        const enabled = this.tracks[slot]?.enabled ?? true;
        this.#stopTrack(slot);
        const track = selected[slot];
        if (!track) continue;
        track.enabled = enabled;
        this.tracks[slot] = track;
        if (slot === "screen" && "contentHint" in track)
          track.contentHint = "detail";
        track.onended = () => {
          if (this.tracks[slot] !== track) return;
          this.stop(slot);
          this.message =
            slot === "screen"
              ? "Screen sharing stopped."
              : "The media source ended.";
          this.onChange();
        };
      }
      for (const track of stream.getTracks())
        if (!slots.some((slot) => selected[slot] === track)) track.stop();
      if (display && constraints.audio && !this.tracks.screenAudio)
        this.message =
          "Screen sharing started. The selected source has no shared audio.";
      if (!display) void this.enumerate();
    } catch (error) {
      stopStream(stream);
      if (slots.every((slot) => this.#request.get(slot) === request))
        this.message = captureError(error, display);
    } finally {
      for (const slot of slots) {
        if (this.#request.get(slot) !== request) continue;
        this.#request.delete(slot);
        this.pending.delete(slot);
      }
      this.onChange();
    }
  }

  #stopTrack(slot) {
    const track = this.tracks[slot];
    if (!track) return;
    delete this.tracks[slot];
    track.onended = null;
    track.stop();
  }

  stop(slot) {
    const slots = slot === "screen" ? ["screen", "screenAudio"] : [slot];
    for (const source of slots) {
      const request = this.#request.get(source);
      if (request) {
        for (const [name, pending] of this.#request) {
          if (pending !== request) continue;
          this.#request.delete(name);
          this.pending.delete(name);
        }
      }
      this.#stopTrack(source);
    }
    this.onChange();
  }

  clear() {
    this.#revision++;
    this.#request.clear();
    this.pending.clear();
    this.devices = [];
    this.message = "";
    for (const slot of Object.keys(this.tracks)) this.#stopTrack(slot);
  }
}
