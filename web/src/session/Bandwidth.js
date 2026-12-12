export function selectedPair(stats) {
  const reports = [...stats.values()];
  const transport = reports.find(
    (r) => r.type === "transport" && r.selectedCandidatePairId,
  );
  return transport
    ? stats.get(transport.selectedCandidatePairId)
    : reports.find((r) => r.type === "candidate-pair" && r.selected === true);
}

export class BandwidthSample {
  previous = new Map();

  measure(stats, hasTrack) {
    const pair = selectedPair(stats);
    const next = new Map();
    let mediaBps = 0;
    let measured = false;
    for (const report of stats.values()) {
      if (report.type !== "outbound-rtp" || !Number.isFinite(report.bytesSent))
        continue;
      next.set(report.id, report);
      const previous = this.previous.get(report.id);
      if (
        !previous ||
        report.timestamp <= previous.timestamp ||
        report.bytesSent < previous.bytesSent
      )
        continue;
      mediaBps +=
        (8000 * (report.bytesSent - previous.bytesSent)) /
        (report.timestamp - previous.timestamp);
      measured = true;
    }
    this.previous = next;
    return {
      available:
        Number.isFinite(pair?.availableOutgoingBitrate) &&
        pair.availableOutgoingBitrate >= 0
          ? pair.availableOutgoingBitrate
          : null,
      rtt: Number.isFinite(pair?.currentRoundTripTime)
        ? pair.currentRoundTripTime * 1000
        : null,
      media: measured ? mediaBps : null,
      activeMedia: hasTrack || mediaBps > 0,
    };
  }
}

// Share one observed uplink budget, then apply each destination's own ceiling.
export function frameDelay(bytes, samples, senders, ownSample) {
  const limits = samples.map((s) => s.available).filter((v) => v !== null);
  const media = samples.filter((s) => s.activeMedia);
  if (!limits.length && !media.length) return 0;
  if (!limits.length) return 250 * senders;
  const capacity = Math.max(...limits);
  const reserve = media.length
    ? Math.max(
        capacity / 2,
        media.reduce((sum, s) => sum + (s.media ?? 0), 0) * 1.25,
      )
    : 0;
  const data = Math.min(
    (capacity - reserve) / senders,
    ownSample?.available ?? Infinity,
  );
  // When the estimate is exhausted, probe one frame per second across the senders.
  return data > 0 ? Math.min(60000, (8000 * bytes) / data) : 1000 * senders;
}
