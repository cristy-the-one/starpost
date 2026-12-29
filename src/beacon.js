// One receiver follows the strongest radio source, even when two wells
// overlap. The carrier tracks the Doppler ratio computed in Blood.
const updateBeacon = (() => {
  let receiver;

  function tune(ctx, now, hz) {
    const tone = ctx.createOscillator();
    tone.frequency.value = hz;
    const staticSource = ctx.createBufferSource();
    staticSource.buffer = noise;
    staticSource.loop = true;
    const band = ctx.createBiquadFilter();
    band.type = 'bandpass';
    band.Q.value = 4;
    band.frequency.value = 1.9 * hz;
    staticSource.connect(band);

    // Soft amplitude modulation gives the carrier a scanner-like flutter.
    const pulse = ctx.createOscillator();
    pulse.frequency.value = 4;
    const depth = ctx.createGain();
    depth.gain.value = 0.27;
    const bus = ctx.createGain();
    bus.gain.value = 0.73;
    pulse.connect(depth);
    depth.connect(bus.gain);
    tone.connect(bus);
    band.connect(bus);
    const level = ctx.createGain();
    level.gain.value = 0;
    const pan = ctx.createStereoPanner?.();
    bus.connect(pan || level);
    pan?.connect(level);
    level.connect(ctx.destination);
    const sources = [tone, staticSource, pulse];
    for (const source of sources) source.start(now);
    return { ctx, sources, tone, band, pulse, level, pan, last: now, motion: 0 };
  }

  function release() {
    if (!receiver) return;
    const { ctx, level, sources } = receiver;
    receiver = null;
    const now = ctx.currentTime;
    if (ctx.state !== 'running') level.disconnect();
    else level.gain.setTargetAtTime(0, now, 0.004);
    for (const source of sources) source.stop(now + 0.03);
  }

  return function updateBeacon() {
    if (!free || scene !== 'play' || dialog || mute || document.hidden || audioContext?.state !== 'running') {
      release();
      return;
    }
    // Blood measures radial speed relative to the moving transmitter.
    // Hold the envelope through closest approach where radial speed vanishes.
    const moving = ease((ship.speed - 18) / 135) * ease((Math.abs(trip.closing) - 24) / 215);
    const now = audioContext.currentTime;
    const motion = receiver
      ? Math.max(moving, receiver.motion * Math.exp((receiver.last - now) / 0.37))
      : moving;
    if (!(trip.radio >= 0 && trip.strength > 0.001 && motion >= 0.003)) {
      // Reuse the same graph if the receiver is briefly at the edge of range.
      if (receiver) {
        if (now - receiver.last > 0.25) release();
        else receiver.level.gain.setTargetAtTime(0, now, 0.035);
      }
      return;
    }

    const k = trip.radio * 6;
    const x = field[k] - ship.x,
      y = field[k + 1] - ship.y;
    const distance = Math.max(1, Math.hypot(x, y));
    const hz = 540 * trip.ratio;
    receiver ??= tune(audioContext, now, hz);
    const { level, tone, pulse, band, pan } = receiver;
    receiver.last = now;
    receiver.motion = motion;
    tone.frequency.setTargetAtTime(hz, now, 0.027);
    // Gravitational time dilation warms the receiver noise and slows its
    // flutter without masking a blueshift on the way into a black hole.
    band.frequency.setTargetAtTime(hz * (0.53 + 1.42 * trip.rate), now, 0.05);
    pulse.frequency.setTargetAtTime(0.85 + 3.8 * trip.ratio * trip.rate, now, 0.05);
    pan?.pan.setTargetAtTime((0.62 * x) / distance, now, 0.06);
    level.gain.setTargetAtTime(effectGain * 0.18 * trip.strength * motion, now, 0.034);
  };
})();
