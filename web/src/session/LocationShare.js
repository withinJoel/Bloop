export class LocationShare {
  constructor({ geolocation, now = Date.now, onPosition, onStatus }) {
    this.geolocation = geolocation;
    this.now = now;
    this.onPosition = onPosition;
    this.onStatus = onStatus;
    this.generation = 0;
  }

  start({ live, duration }) {
    this.stop();
    if (!this.geolocation || ![0, 300000, 900000, 3600000].includes(duration)) {
      this.onStatus(
        "Location is unavailable in this browser or on this connection.",
      );
      return false;
    }
    const generation = this.generation;
    const deadline = duration ? this.now() + duration : Infinity;
    this.active = true;
    const success = (position) => {
      if (!this.active || generation !== this.generation) return;
      if (this.now() >= deadline) return this.stop("Location sharing expired.");
      const { latitude, longitude, accuracy } = position.coords;
      if (
        ![latitude, longitude, accuracy, position.timestamp].every(
          Number.isFinite,
        ) ||
        Math.abs(latitude) > 90 ||
        Math.abs(longitude) > 180 ||
        accuracy < 0
      ) {
        return this.stop("The device returned an invalid location.");
      }
      this.onPosition({
        latitude,
        longitude,
        accuracy,
        timestamp: position.timestamp,
        expiresAt: Number.isFinite(deadline) ? deadline : null,
      });
      if (!live && this.active && generation === this.generation)
        this.onStatus("Location sent once.", true);
    };
    const failure = (error) => {
      if (generation !== this.generation || !this.active) return;
      this.stop(
        error.code === 1
          ? "Location permission was denied. Check your browser or device settings."
          : "Location is unavailable. Check your device settings and try again.",
      );
    };
    try {
      if (duration)
        this.timer = setTimeout(
          () => this.stop("Location sharing expired."),
          duration,
        );
      if (live) {
        const id = this.geolocation.watchPosition(success, failure, {
          enableHighAccuracy: false,
          timeout: 30000,
          maximumAge: 0,
        });
        if (this.active && generation === this.generation) this.watchId = id;
        else this.geolocation.clearWatch(id);
      } else {
        this.geolocation.getCurrentPosition(success, failure, {
          enableHighAccuracy: false,
          timeout: 30000,
          maximumAge: 0,
        });
      }
      return true;
    } catch {
      this.stop(
        "Location is unavailable. Check your browser or device settings.",
      );
      return false;
    }
  }

  stop(message = "Location sharing stopped.") {
    this.generation++;
    if (this.watchId !== undefined) this.geolocation.clearWatch(this.watchId);
    clearTimeout(this.timer);
    this.watchId = undefined;
    this.timer = undefined;
    const wasActive = this.active;
    this.active = false;
    if (wasActive) this.onStatus(message);
  }
}
