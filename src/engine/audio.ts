// Áudio via Web Audio API emulando AudioClip / AudioSource / AudioMixer da Unity.
import { Behaviour } from './core';
import { assetUrl } from './assets';

let ctx: AudioContext | null = null;
let master: GainNode | null = null;

export function audioContext(): AudioContext {
  if (!ctx) {
    ctx = new AudioContext();
    master = ctx.createGain();
    master.connect(ctx.destination);
  }
  return ctx;
}
function masterNode() { audioContext(); return master!; }

/** AudioListener.volume (volume global) */
export const AudioListener = {
  get volume() { return masterNode().gain.value; },
  set volume(v: number) { masterNode().gain.value = Math.max(0, Math.min(1, v)); },
};

/** Navegadores exigem um gesto do usuário para liberar o áudio. */
export function resumeAudio() {
  const c = audioContext();
  if (c.state === 'suspended') c.resume().catch(() => {});
}

export class AudioClip {
  buffer: AudioBuffer | null = null;
  constructor(public path: string) {}
  get name() { return this.path.split('/').pop()!.replace(/\.[^.]+$/, ''); }
  /** Duração em segundos (AudioClip.length) */
  get length() { return this.buffer ? this.buffer.duration : 0; }
}

const clips = new Map<string, AudioClip>();
export function getClip(path: string): AudioClip {
  let c = clips.get(path);
  if (!c) { c = new AudioClip(path); clips.set(path, c); }
  return c;
}

export async function loadClip(path: string): Promise<void> {
  const clip = getClip(path);
  if (clip.buffer) return;
  try {
    const res = await fetch(assetUrl(path));
    const data = await res.arrayBuffer();
    clip.buffer = await audioContext().decodeAudioData(data);
  } catch (e) {
    console.warn('Falha ao carregar áudio', path, e);
  }
}

// ───────────────────────────── Mixer ─────────────────────────────
export class AudioMixerGroup {
  node: GainNode;
  constructor(public name: string, parent: AudioNode) {
    this.node = audioContext().createGain();
    this.node.connect(parent);
  }
}

/** Reprodução do MixedGeral.mixer: Master → Musica. Só "VolumeMusica" é parâmetro exposto. */
export class AudioMixer {
  readonly master: AudioMixerGroup;
  readonly musica: AudioMixerGroup;
  private exposed: Record<string, AudioMixerGroup>;
  constructor() {
    this.master = new AudioMixerGroup('Master', masterNode());
    this.musica = new AudioMixerGroup('Musica', this.master.node);
    this.exposed = { VolumeMusica: this.musica };
  }
  /** SetFloat em decibéis, como na Unity. Retorna false se o parâmetro não for exposto. */
  SetFloat(name: string, db: number): boolean {
    const g = this.exposed[name];
    if (!g) return false;
    const lin = Number.isFinite(db) ? Math.pow(10, db / 20) : 0;
    g.node.gain.value = Math.max(0, Math.min(lin, 10));
    return true;
  }
  groupById(id: string | null | undefined): AudioMixerGroup | null {
    if (id === '-7535143528898304273') return this.musica;
    if (id === '24300002') return this.master;
    return null;
  }
}

let mixerSingleton: AudioMixer | null = null;
export function mainMixer() { return (mixerSingleton ??= new AudioMixer()); }

// ───────────────────────────── AudioSource ─────────────────────────────
interface Voice { src: AudioBufferSourceNode; gain: GainNode; ended: boolean; }

export class AudioSource extends Behaviour {
  clip: AudioClip | null = null;
  loop = false;
  pitch = 1;
  playOnAwake = false;
  private _volume = 1;
  private _group: AudioMixerGroup | null = null;
  private out: GainNode | null = null;
  private main: Voice | null = null;
  private shots = new Set<Voice>();

  get volume() { return this._volume; }
  set volume(v: number) {
    this._volume = Math.max(0, Math.min(1, v));
    if (this.out) this.out.gain.value = this._volume;
  }
  get outputAudioMixerGroup() { return this._group; }
  set outputAudioMixerGroup(g: AudioMixerGroup | null) {
    this._group = g;
    if (this.out) { this.out.disconnect(); this.out.connect(g ? g.node : mainMixer().master.node); }
  }

  private output(): GainNode {
    if (!this.out) {
      this.out = audioContext().createGain();
      this.out.gain.value = this._volume;
      this.out.connect(this._group ? this._group.node : mainMixer().master.node);
    }
    return this.out;
  }

  private startVoice(clip: AudioClip, loop: boolean, scale: number): Voice | null {
    if (!clip.buffer) return null;
    const c = audioContext();
    const src = c.createBufferSource();
    src.buffer = clip.buffer;
    src.loop = loop;
    src.playbackRate.value = this.pitch;
    const gain = c.createGain();
    gain.gain.value = scale;
    src.connect(gain);
    gain.connect(this.output());
    const v: Voice = { src, gain, ended: false };
    src.onended = () => { v.ended = true; this.shots.delete(v); };
    src.start();
    return v;
  }

  get isPlaying() { return !!this.main && !this.main.ended; }

  Play() {
    if (!this.gameObject.activeInHierarchy || !this.enabled) return;
    this.stopVoice(this.main);
    this.main = this.clip ? this.startVoice(this.clip, this.loop, 1) : null;
  }

  PlayOneShot(clip: AudioClip | null, volumeScale = 1) {
    if (!clip || !this.gameObject.activeInHierarchy || !this.enabled) return;
    const v = this.startVoice(clip, false, volumeScale);
    if (v) this.shots.add(v);
  }

  /** Na Unity, Stop() interrompe também os sons disparados por PlayOneShot. */
  Stop() {
    this.stopVoice(this.main);
    this.main = null;
    for (const v of this.shots) this.stopVoice(v);
    this.shots.clear();
  }

  private stopVoice(v: Voice | null) {
    if (!v || v.ended) return;
    v.ended = true;
    try { v.src.onended = null; v.src.stop(); } catch { /* já parado */ }
    v.src.disconnect();
  }

  override onActiveChanged(active: boolean) {
    if (active) {
      // Na Unity, playOnAwake dispara sempre que o AudioSource é habilitado/ativado
      if (this.playOnAwake && this.clip && this.enabled) this.Play();
    } else this.Stop();
  }
  override onDestroyInternal() { this.Stop(); }
}
