// Sistema de Áudio Procedural usando Web Audio API
class AudioSystem {
    constructor() {
        this.ctx = null;
        this.isPlayingMusic = false;
        this.musicInterval = null;
        this.bassSequence = [55, 55, 65.41, 65.41, 73.42, 73.42, 82.41, 82.41]; // Notas A1, C2, D2, E2
        this.sequenceIndex = 0;
        this.tempo = 122; // BPM slightly faster for combat!
        this.masterVolume = 0.3;
        this.musicVolume = 0.12;
    }

    // Inicializa o contexto de áudio
    init() {
        if (!this.ctx) {
            this.ctx = new (window.AudioContext || window.webkitAudioContext)();
        }
        if (this.ctx.state === 'suspended') {
            this.ctx.resume();
        }
    }

    // Efeito sonoro de laser do jogador (Som agudo, sci-fi)
    playPlayerLaser() {
        if (!this.ctx) return;
        this.init();

        const now = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        const gainNode = this.ctx.createGain();
        
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(1200, now);
        osc.frequency.exponentialRampToValueAtTime(150, now + 0.15); // Queda rápida de pitch
        
        gainNode.gain.setValueAtTime(this.masterVolume * 0.4, now);
        gainNode.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
        
        osc.connect(gainNode);
        gainNode.connect(this.ctx.destination);
        
        osc.start(now);
        osc.stop(now + 0.15);
    }

    // Efeito sonoro de laser do inimigo (Som mais encorpado e ameaçador)
    playEnemyLaser() {
        if (!this.ctx) return;
        this.init();

        const now = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        const gainNode = this.ctx.createGain();
        const filter = this.ctx.createBiquadFilter();
        
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(450, now);
        osc.frequency.exponentialRampToValueAtTime(80, now + 0.25);
        
        filter.type = 'lowpass';
        filter.frequency.value = 1000;

        gainNode.gain.setValueAtTime(this.masterVolume * 0.25, now);
        gainNode.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
        
        osc.connect(filter);
        filter.connect(gainNode);
        gainNode.connect(this.ctx.destination);
        
        osc.start(now);
        osc.stop(now + 0.25);
    }

    // Efeito de coleta de energia (Som agudo de cristal)
    playCollect() {
        if (!this.ctx) return;
        this.init();

        const now = this.ctx.currentTime;
        
        // Oscilador 1 (Onda senoidal pura e brilhante)
        const osc1 = this.ctx.createOscillator();
        const gainNode = this.ctx.createGain();
        
        osc1.type = 'sine';
        osc1.frequency.setValueAtTime(880, now); // Nota A5
        osc1.frequency.exponentialRampToValueAtTime(1760, now + 0.15); // Ramp para A6
        
        gainNode.gain.setValueAtTime(this.masterVolume * 0.5, now);
        gainNode.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
        
        osc1.connect(gainNode);
        gainNode.connect(this.ctx.destination);
        
        osc1.start(now);
        osc1.stop(now + 0.25);

        // Oscilador 2 (Sub-harmônico metálico)
        const osc2 = this.ctx.createOscillator();
        const gainNode2 = this.ctx.createGain();
        
        osc2.type = 'triangle';
        osc2.frequency.setValueAtTime(1320, now); // Quinta justa (E6)
        osc2.frequency.exponentialRampToValueAtTime(2640, now + 0.1); 
        
        gainNode2.gain.setValueAtTime(this.masterVolume * 0.2, now);
        gainNode2.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
        
        osc2.connect(gainNode2);
        gainNode2.connect(this.ctx.destination);
        
        osc2.start(now);
        osc2.stop(now + 0.15);
    }

    // Efeito de Colisão / Explosão
    playExplosion() {
        if (!this.ctx) return;
        this.init();

        const now = this.ctx.currentTime;
        const duration = 1.2;
        
        // Criar ruído branco
        const bufferSize = this.ctx.sampleRate * duration;
        const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
        const data = buffer.getChannelData(0);
        
        for (let i = 0; i < bufferSize; i++) {
            data[i] = Math.random() * 2 - 1;
        }
        
        const noise = this.ctx.createBufferSource();
        noise.buffer = buffer;
        
        const filter = this.ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(600, now);
        filter.frequency.exponentialRampToValueAtTime(20, now + duration);
        
        const gainNode = this.ctx.createGain();
        gainNode.gain.setValueAtTime(this.masterVolume * 1.5, now);
        gainNode.gain.exponentialRampToValueAtTime(0.001, now + duration);
        
        noise.connect(filter);
        filter.connect(gainNode);
        gainNode.connect(this.ctx.destination);
        
        // Som sub-grave para impacto
        const subOsc = this.ctx.createOscillator();
        const subGain = this.ctx.createGain();
        subOsc.type = 'sawtooth';
        subOsc.frequency.setValueAtTime(80, now);
        subOsc.frequency.exponentialRampToValueAtTime(10, now + 0.4);
        
        subGain.gain.setValueAtTime(this.masterVolume * 1.2, now);
        subGain.gain.exponentialRampToValueAtTime(0.001, now + 0.4);
        
        subOsc.connect(subGain);
        subGain.connect(this.ctx.destination);
        
        noise.start(now);
        subOsc.start(now);
        
        noise.stop(now + duration);
        subOsc.stop(now + 0.4);
    }

    // Efeito de Boost / Turbo (Som de aceleração de motor a jato)
    playBoost() {
        if (!this.ctx) return;
        this.init();

        const now = this.ctx.currentTime;
        const duration = 0.8;
        
        const osc = this.ctx.createOscillator();
        const gainNode = this.ctx.createGain();
        
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(150, now);
        osc.frequency.exponentialRampToValueAtTime(800, now + duration);
        
        const filter = this.ctx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.Q.setValueAtTime(5, now);
        filter.frequency.setValueAtTime(200, now);
        filter.frequency.exponentialRampToValueAtTime(1200, now + duration);
        
        gainNode.gain.setValueAtTime(this.masterVolume * 0.4, now);
        gainNode.gain.exponentialRampToValueAtTime(0.001, now + duration);
        
        osc.connect(filter);
        filter.connect(gainNode);
        gainNode.connect(this.ctx.destination);
        
        osc.start(now);
        osc.stop(now + duration);
    }

    // Batida Synthwave em Loop
    startMusic() {
        if (this.isPlayingMusic) return;
        this.init();
        this.isPlayingMusic = true;
        
        const stepTime = 60 / this.tempo / 2;
        let nextNoteTime = this.ctx.currentTime;
        let step = 0;

        const scheduler = () => {
            while (nextNoteTime < this.ctx.currentTime + 0.1) {
                this.playMusicStep(step, nextNoteTime);
                nextNoteTime += stepTime;
                step = (step + 1) % 16;
            }
            if (this.isPlayingMusic) {
                this.musicInterval = setTimeout(scheduler, 25);
            }
        };

        scheduler();
    }

    // Toca as notas e ritmos
    playMusicStep(step, time) {
        if (step % 4 === 0) {
            this.triggerKick(time);
        }

        if (step === 4 || step === 12) {
            this.triggerSnare(time);
        }

        if (step % 2 === 0) {
            const noteIndex = Math.floor(step / 2) % this.bassSequence.length;
            let freq = this.bassSequence[noteIndex];
            
            if (step % 4 === 2) {
                freq = freq * 2; // Oitava superior
            }
            this.triggerBass(freq, time);
        }

        if (step % 4 === 2) {
            this.triggerHihat(time);
        }
    }

    triggerKick(time) {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        
        osc.type = 'sine';
        osc.frequency.setValueAtTime(140, time);
        osc.frequency.exponentialRampToValueAtTime(0.01, time + 0.15);
        
        gain.gain.setValueAtTime(this.musicVolume * 1.8, time);
        gain.gain.exponentialRampToValueAtTime(0.001, time + 0.15);
        
        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start(time);
        osc.stop(time + 0.15);
    }

    triggerSnare(time) {
        const duration = 0.12;
        const bufferSize = this.ctx.sampleRate * duration;
        const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < bufferSize; i++) {
            data[i] = Math.random() * 2 - 1;
        }
        
        const noise = this.ctx.createBufferSource();
        noise.buffer = buffer;
        
        const filter = this.ctx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.value = 1000;
        
        const gain = this.ctx.createGain();
        gain.gain.setValueAtTime(this.musicVolume * 0.35, time);
        gain.gain.exponentialRampToValueAtTime(0.001, time + duration);
        
        noise.connect(filter);
        filter.connect(gain);
        gain.connect(this.ctx.destination);
        
        noise.start(time);
        noise.stop(time + duration);
    }

    triggerBass(freq, time) {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        const filter = this.ctx.createBiquadFilter();
        
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(freq, time);
        
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(140, time);
        filter.frequency.exponentialRampToValueAtTime(400, time + 0.08);
        filter.Q.value = 2;

        gain.gain.setValueAtTime(this.musicVolume * 0.85, time);
        gain.gain.exponentialRampToValueAtTime(0.001, time + 0.12);
        
        osc.connect(filter);
        filter.connect(gain);
        gain.connect(this.ctx.destination);
        
        osc.start(time);
        osc.stop(time + 0.15);
    }

    triggerHihat(time) {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        const filter = this.ctx.createBiquadFilter();
        
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(10000, time);
        
        filter.type = 'highpass';
        filter.frequency.value = 7000;
        
        gain.gain.setValueAtTime(this.musicVolume * 0.12, time);
        gain.gain.exponentialRampToValueAtTime(0.001, time + 0.05);
        
        osc.connect(filter);
        filter.connect(gain);
        gain.connect(this.ctx.destination);
        
        osc.start(time);
        osc.stop(time + 0.06);
    }

    stopMusic() {
        this.isPlayingMusic = false;
        if (this.musicInterval) {
            clearTimeout(this.musicInterval);
            this.musicInterval = null;
        }
    }
}

// Exporta globalmente
const gameAudio = new AudioSystem();
