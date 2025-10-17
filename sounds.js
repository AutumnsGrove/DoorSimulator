class SoundManager {
    constructor() {
        this.enabled = true;
        this.context = null;
        this.sounds = {};
        this.initialized = false;
        this.masterVolume = 0.3;
        this.recentSounds = new Map();
        this.soundCooldown = 100; // ms
    }

    init() {
        if (this.initialized) return;

        try {
            this.context = new (window.AudioContext || window.webkitAudioContext)();
            this.initialized = true;
            this.createSounds();
        } catch (error) {
            console.warn('Web Audio API not supported:', error);
            this.enabled = false;
        }
    }

    createSounds() {
        this.sounds = {
            woodCreak: this.createCreakSound('wood'),
            metalCreak: this.createCreakSound('metal'),
            glassCreak: this.createCreakSound('glass'),
            slam: this.createSlamSound(),
            latch: this.createLatchSound(),
            whoosh: this.createWhooshSound(),
            click: this.createClickSound(),
            footstep: this.createFootstepSound()
        };
    }

    createCreakSound(material) {
        const frequencies = {
            wood: [180, 320, 520, 800],
            metal: [400, 800, 1200, 1600],
            glass: [600, 1000, 1400, 2000]
        };

        const noiseAmounts = {
            wood: 0.3,
            metal: 0.1,
            glass: 0.05
        };

        return {
            play: (intensity = 0.5) => {
                if (!this.enabled || !this.context || !this.canPlaySound('creak')) return;

                const now = this.context.currentTime;
                const duration = 0.3 + intensity * 0.2;
                const oscillators = [];
                const volume = this.masterVolume * intensity;

                // Add harmonics for more realistic creak
                frequencies[material].forEach((freq, index) => {
                    const osc = this.context.createOscillator();
                    const gain = this.context.createGain();
                    const filter = this.context.createBiquadFilter();

                    // Add slight frequency variation
                    const freqVariation = freq + (Math.random() - 0.5) * 80;
                    osc.frequency.setValueAtTime(freqVariation, now);
                    osc.frequency.linearRampToValueAtTime(freqVariation * 0.95, now + duration);
                    osc.type = index < 2 ? 'sawtooth' : 'square';

                    // Filter to make it more wooden/metallic
                    filter.type = 'bandpass';
                    filter.frequency.setValueAtTime(freq * 2, now);
                    filter.Q.setValueAtTime(5, now);

                    const gainValue = volume * 0.08 / (index + 1);
                    gain.gain.setValueAtTime(0, now);
                    gain.gain.linearRampToValueAtTime(gainValue, now + 0.02);
                    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

                    osc.connect(filter);
                    filter.connect(gain);
                    gain.connect(this.context.destination);

                    osc.start(now);
                    osc.stop(now + duration);

                    oscillators.push(osc);
                });

                // Add noise component for realism
                if (noiseAmounts[material] > 0) {
                    const noise = this.createNoise(duration);
                    const noiseGain = this.context.createGain();
                    const noiseFilter = this.context.createBiquadFilter();

                    noiseFilter.type = 'bandpass';
                    noiseFilter.frequency.setValueAtTime(frequencies[material][0] * 0.5, now);
                    noiseFilter.Q.setValueAtTime(2, now);

                    noiseGain.gain.setValueAtTime(0, now);
                    noiseGain.gain.linearRampToValueAtTime(volume * noiseAmounts[material], now + 0.02);
                    noiseGain.gain.exponentialRampToValueAtTime(0.001, now + duration);

                    noise.connect(noiseFilter);
                    noiseFilter.connect(noiseGain);
                    noiseGain.connect(this.context.destination);

                    noise.start(now);
                    noise.stop(now + duration);
                }

                this.recordSoundPlayed('creak');
                return oscillators;
            }
        };
    }

    createSlamSound() {
        return {
            play: (intensity = 1) => {
                if (!this.enabled || !this.context || !this.canPlaySound('slam')) return;

                const now = this.context.currentTime;
                const volume = this.masterVolume * intensity;

                // Multiple impact sounds layered
                const impacts = [
                    { freq: 80, decay: 0.6, gain: 0.7 },
                    { freq: 150, decay: 0.4, gain: 0.5 },
                    { freq: 300, decay: 0.2, gain: 0.3 }
                ];

                impacts.forEach(impact => {
                    const osc = this.context.createOscillator();
                    const gain = this.context.createGain();

                    osc.frequency.setValueAtTime(impact.freq, now);
                    osc.frequency.exponentialRampToValueAtTime(impact.freq * 0.3, now + impact.decay);
                    osc.type = 'triangle';

                    gain.gain.setValueAtTime(volume * impact.gain, now);
                    gain.gain.exponentialRampToValueAtTime(0.001, now + impact.decay);

                    osc.connect(gain);
                    gain.connect(this.context.destination);

                    osc.start(now);
                    osc.stop(now + impact.decay);
                });

                // Enhanced noise component
                const noise = this.createNoise(0.4);
                const noiseGain = this.context.createGain();
                const noiseFilter = this.context.createBiquadFilter();

                noiseFilter.type = 'bandpass';
                noiseFilter.frequency.setValueAtTime(400 + intensity * 200, now);
                noiseFilter.Q.setValueAtTime(3, now);

                noiseGain.gain.setValueAtTime(volume * 0.8, now);
                noiseGain.gain.exponentialRampToValueAtTime(0.001, now + 0.4);

                noise.connect(noiseFilter);
                noiseFilter.connect(noiseGain);
                noiseGain.connect(this.context.destination);

                noise.start(now);
                noise.stop(now + 0.4);

                this.recordSoundPlayed('slam');
            }
        };
    }

    createLatchSound() {
        return {
            play: () => {
                if (!this.enabled || !this.context) return;

                const now = this.context.currentTime;

                const osc = this.context.createOscillator();
                const gain = this.context.createGain();

                osc.frequency.setValueAtTime(2000, now);
                osc.frequency.exponentialRampToValueAtTime(1000, now + 0.05);
                osc.type = 'square';

                gain.gain.setValueAtTime(0.2, now);
                gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);

                osc.connect(gain);
                gain.connect(this.context.destination);

                osc.start(now);
                osc.stop(now + 0.1);
            }
        };
    }

    createWhooshSound() {
        return {
            play: (speed = 1) => {
                if (!this.enabled || !this.context || !this.canPlaySound('whoosh')) return;

                const now = this.context.currentTime;
                const duration = Math.max(0.2, 0.6 / speed);
                const volume = this.masterVolume * Math.min(speed, 2);

                // Multi-layered whoosh for more realistic air movement
                const layers = [
                    { startFreq: 200, endFreq: 1500, Q: 1.5 },
                    { startFreq: 800, endFreq: 3000, Q: 2.0 },
                    { startFreq: 80, endFreq: 400, Q: 0.8 }
                ];

                layers.forEach((layer, index) => {
                    const noise = this.createNoise(duration);
                    const filter = this.context.createBiquadFilter();
                    const gain = this.context.createGain();

                    filter.type = 'bandpass';
                    filter.frequency.setValueAtTime(layer.startFreq, now);
                    filter.frequency.exponentialRampToValueAtTime(layer.endFreq, now + duration * 0.6);
                    filter.frequency.exponentialRampToValueAtTime(layer.startFreq * 0.8, now + duration);
                    filter.Q.setValueAtTime(layer.Q, now);

                    const layerGain = volume * (0.4 / (index + 1));
                    gain.gain.setValueAtTime(0, now);
                    gain.gain.linearRampToValueAtTime(layerGain, now + duration * 0.3);
                    gain.gain.linearRampToValueAtTime(0, now + duration);

                    noise.connect(filter);
                    filter.connect(gain);
                    gain.connect(this.context.destination);

                    noise.start(now + index * 0.02);
                    noise.stop(now + duration + index * 0.02);
                });

                this.recordSoundPlayed('whoosh');
            }
        };
    }

    createClickSound() {
        return {
            play: () => {
                if (!this.enabled || !this.context) return;

                const now = this.context.currentTime;
                const volume = this.masterVolume;

                // Two-stage click for more realistic button/latch sound
                const clicks = [
                    { freq: 2000, duration: 0.015, delay: 0 },
                    { freq: 1200, duration: 0.025, delay: 0.02 }
                ];

                clicks.forEach(click => {
                    const osc = this.context.createOscillator();
                    const gain = this.context.createGain();
                    const filter = this.context.createBiquadFilter();

                    osc.frequency.setValueAtTime(click.freq, now + click.delay);
                    osc.type = 'square';

                    filter.type = 'highpass';
                    filter.frequency.setValueAtTime(800, now + click.delay);

                    gain.gain.setValueAtTime(volume * 0.6, now + click.delay);
                    gain.gain.exponentialRampToValueAtTime(0.001, now + click.delay + click.duration);

                    osc.connect(filter);
                    filter.connect(gain);
                    gain.connect(this.context.destination);

                    osc.start(now + click.delay);
                    osc.stop(now + click.delay + click.duration);
                });
            }
        };
    }

    createFootstepSound() {
        return {
            play: () => {
                if (!this.enabled || !this.context) return;

                const now = this.context.currentTime;

                const noise = this.createNoise(0.1);
                const filter = this.context.createBiquadFilter();
                const gain = this.context.createGain();

                filter.type = 'lowpass';
                filter.frequency.setValueAtTime(300, now);

                gain.gain.setValueAtTime(0.1, now);
                gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);

                noise.connect(filter);
                filter.connect(gain);
                gain.connect(this.context.destination);

                noise.start(now);
                noise.stop(now + 0.1);
            }
        };
    }

    createNoise(duration) {
        const bufferSize = this.context.sampleRate * duration;
        const buffer = this.context.createBuffer(1, bufferSize, this.context.sampleRate);
        const data = buffer.getChannelData(0);

        for (let i = 0; i < bufferSize; i++) {
            data[i] = Math.random() * 2 - 1;
        }

        const noise = this.context.createBufferSource();
        noise.buffer = buffer;

        return noise;
    }

    canPlaySound(soundType) {
        const now = performance.now();
        const lastPlayed = this.recentSounds.get(soundType) || 0;
        return (now - lastPlayed) > this.soundCooldown;
    }

    recordSoundPlayed(soundType) {
        this.recentSounds.set(soundType, performance.now());
    }

    playDoorSound(door, action, intensity = 1) {
        if (!this.enabled) return;

        if (!this.initialized) {
            this.init();
        }

        // Adjust intensity based on door material properties
        const materialMultiplier = {
            wood: 1.0,
            metal: 1.3,
            glass: 0.7
        };

        const adjustedIntensity = intensity * (materialMultiplier[door.material] || 1.0);

        switch (action) {
            case 'creak':
                const creakSound = this.sounds[door.material + 'Creak'];
                if (creakSound) {
                    creakSound.play(Math.min(adjustedIntensity, 1.5));
                }
                break;

            case 'slam':
                // Heavier doors make louder slams
                const slamIntensity = adjustedIntensity * (door.mass / 50);
                this.sounds.slam.play(Math.min(slamIntensity, 2.0));
                break;

            case 'latch':
                this.sounds.latch.play();
                break;

            case 'whoosh':
                this.sounds.whoosh.play(Math.min(adjustedIntensity, 3.0));
                break;

            case 'click':
                this.sounds.click.play();
                break;

            case 'footstep':
                this.sounds.footstep.play();
                break;
        }
    }

    setEnabled(enabled) {
        this.enabled = enabled;
    }

    setMasterVolume(volume) {
        this.masterVolume = Math.max(0, Math.min(1, volume));
    }
}