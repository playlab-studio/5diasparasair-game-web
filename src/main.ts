// Ponto de entrada web: carrega dados exportados da Unity, pré-carrega assets e inicia o loop.
// Substitui a cena "runner" original (splash de 2.5s → menu) por uma tela de carregamento
// com "clique para começar" — necessário porque navegadores só liberam áudio após um gesto do usuário.
import { Data } from './engine/scene';
import { SceneManager } from './engine/UnityEngine';
import { BASE, loadFonts, loadImage, FONT_JOGO } from './engine/assets';
import { loadClip, resumeAudio } from './engine/audio';
import { initInput } from './engine/input';
import { setSpaceResolver } from './engine/components';
import { RenderMode, rootCanvasOf } from './engine/ui';
import { tick } from './engine/loop';
import { World } from './engine/core';
import type { SceneData } from './engine/types';
import { registrarScriptsDoJogo } from './game/registry';

const CENAS = ['menu', 'nivel', 'creditos', 'tutorial', 'TelaDias', 'gameplay', 'geladeira', 'progresso'];
const CENA_INICIAL = 'menu';

const canvas = document.getElementById('game') as HTMLCanvasElement;
const ctx = canvas.getContext('2d')!;

// ── Letterbox: mantém 16:9 (1920x1080 virtual) em qualquer tamanho de janela ──
function ajustarTamanho() {
  const s = Math.min(window.innerWidth / 1920, window.innerHeight / 1080);
  canvas.style.width = `${Math.floor(1920 * s)}px`;
  canvas.style.height = `${Math.floor(1080 * s)}px`;
}
window.addEventListener('resize', ajustarTamanho);
ajustarTamanho();

// ── Tela de carregamento ──
function desenharCarregamento(progresso: number, mensagem: string, piscar = false) {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, 1920, 1080);
  ctx.fillStyle = '#fff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `120px "${FONT_JOGO}", sans-serif`;
  ctx.fillText('5 DIAS PARA SAIR', 960, 420);
  ctx.strokeStyle = '#fff';
  ctx.lineWidth = 4;
  ctx.strokeRect(560, 560, 800, 40);
  ctx.fillStyle = '#ff8b0a';
  ctx.fillRect(566, 566, 788 * Math.max(0, Math.min(1, progresso)), 28);
  if (!piscar || Math.floor(performance.now() / 500) % 2 === 0) {
    ctx.fillStyle = '#fff';
    ctx.font = `48px "${FONT_JOGO}", sans-serif`;
    ctx.fillText(mensagem, 960, 700);
  }
}

async function carregarJson<T>(path: string): Promise<T> {
  const res = await fetch(BASE + path);
  if (!res.ok) throw new Error(`Falha ao carregar ${path}: ${res.status}`);
  return res.json() as Promise<T>;
}

async function carregarTudo() {
  desenharCarregamento(0, 'Carregando...');
  await loadFonts();
  desenharCarregamento(0, 'Carregando...');

  const [manifest, prefabs, assets, ...cenas] = await Promise.all([
    carregarJson<typeof Data.manifest>('data/manifest.json'),
    carregarJson<Record<string, SceneData>>('data/prefabs.json'),
    carregarJson<Record<string, Record<string, unknown>>>('data/assets.json'),
    ...CENAS.map((c) => carregarJson<SceneData>(`data/scenes/${c}.json`)),
  ]);
  Data.manifest = manifest;
  Data.prefabs = prefabs;
  Data.assets = assets;
  CENAS.forEach((nome, i) => Data.scenes.set(nome, cenas[i]));

  const tarefas: (() => Promise<unknown>)[] = [
    ...manifest.images.map((p) => () => loadImage(p).catch((e) => console.warn('Imagem não carregada', p, e))),
    ...manifest.tutorial.map((p) => () => loadImage(p).catch((e) => console.warn('Imagem não carregada', p, e))),
    ...manifest.audio.map((p) => () => loadClip(p)),
  ];
  let feitas = 0;
  const total = tarefas.length;
  // carrega em lotes para não saturar a rede
  const fila = tarefas.slice();
  const trabalhador = async () => {
    while (fila.length) {
      await fila.shift()!();
      feitas++;
      desenharCarregamento(feitas / total, `Carregando... ${Math.round((feitas / total) * 100)}%`);
    }
  };
  await Promise.all(Array.from({ length: 8 }, trabalhador));
}

function aguardarClique(): Promise<void> {
  return new Promise((resolve) => {
    let ativo = true;
    const animar = () => {
      if (!ativo) return;
      desenharCarregamento(1, 'Clique ou pressione qualquer tecla para começar', true);
      requestAnimationFrame(animar);
    };
    animar();
    const iniciar = () => {
      ativo = false;
      window.removeEventListener('keydown', iniciar);
      canvas.removeEventListener('pointerdown', iniciar);
      resumeAudio();
      resolve();
    };
    window.addEventListener('keydown', iniciar);
    canvas.addEventListener('pointerdown', iniciar);
  });
}

async function iniciar() {
  registrarScriptsDoJogo();

  // Objetos dentro de canvas Screen Space Overlay vivem no espaço de pixels da tela (física separada do mundo)
  setSpaceResolver((t) => {
    const c = rootCanvasOf(t);
    return c && c.renderMode === RenderMode.ScreenSpaceOverlay ? 'ui' : 'world';
  });

  await carregarTudo();
  await aguardarClique();

  // Ganchos de depuração/testes automatizados: só com ?debug na URL
  if (new URLSearchParams(location.search).has('debug')) (window as any).__jogo = { World, SceneManager };

  initInput(canvas, resumeAudio);
  canvas.focus();
  SceneManager.LoadScene(CENA_INICIAL);

  const frame = (t: number) => {
    tick(ctx, t);
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}

iniciar().catch((e) => {
  console.error(e);
  desenharCarregamento(0, 'Erro ao carregar o jogo (veja o console)');
});
