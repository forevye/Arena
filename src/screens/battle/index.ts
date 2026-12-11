import { shell } from '../../app/shell';
import { getSave, now, rng, update } from '../../app/store';
import { B, BOTS, CARDS, CARD_MAP, isAnimal, isSpell } from '../../../shared/rules/data';
import { animalStats, spellValue, levelOf } from '../../../shared/rules/cards';
import type { BattleResult, CardDef } from '../../../shared/types';
import { drawAnimalSprite, getCardArtUrl } from '../../art';
import { h, loop } from '../../ui/dom';
import { action, currencyRow, page, panel, stat } from '../common';
import { fmtNum, fmtDur } from '../../ui/format';
import { applyBattleResult } from '../../../shared/rules/progress';

interface Unit {
  id: number; card: string; team: 0 | 1; lane: 0 | 1; pos: number; hp: number; maxHp: number;
  atkCd: number; age: number; level: number;
}
interface Tower { hp: number; maxHp: number }
interface Match {
  time: number; elapsed: number; energy: number; enemyEnergy: number; units: Unit[];
  ownTowers: [Tower, Tower]; enemyTowers: [Tower, Tower]; reserve: Record<string, number>;
  deployed: number; enemyDeployed: number; hand: string[]; deck: string[]; nextCard: number; nextAt: number; nextUnit: number;
  selected: number; played: number; spells: number; damage: number; lost: number; enemyLost: number;
  opponent: { name: string; botId: string; level: number; trophies: number };
  stopped: boolean;
}

export function register(): void {
  shell.register('battle', root => {
    const sc = page(root, 'REKABET', 'Arena', 'Bot rakiplere karşı savaş. Her savaşta en fazla 10 hayvan sahaya çıkarabilirsin.');
    let match: Match | null = null;
    let stopLoop: (() => void) | null = null;
    let full: { close(): void } | null = null;
    let canvas: HTMLCanvasElement | null = null;
    let statusEl: HTMLElement | null = null;
    let energyEl: HTMLElement | null = null;
    let handEl: HTMLElement | null = null;
    let controlsEl: HTMLElement | null = null;
    let lastRender = 0;

    const renderLobby = (): void => {
      const s = getSave();
      sc.replaceChildren(
        currencyRow(),
        h('div', { class: 'arena-hero-card' }, h('div', { class: 'arena-emblem' }, '🏆'), h('div', null, h('span', { class: 'eyebrow' }, 'EN İYİ KUPA'), h('strong', null, fmtNum(s.res.trophies)), h('small', null, `Rekor ${fmtNum(s.res.bestTrophies)} kupa`))),
        h('div', { class: 'stat-grid' }, stat('Savaş', s.stats.battles), stat('Zafer', s.stats.wins), stat('Kazanma', s.stats.battles ? `${Math.round(s.stats.wins / s.stats.battles * 100)}%` : '—')),
        panel('Savaş kuralları', h('ul', { class: 'plain-rules' },
          h('li', null, 'Kart seç, ardından sol veya sağ koridora dokun.'),
          h('li', null, 'Hayvan kartları ordudaki mevcut sayıdan düşer.'),
          h('li', null, 'Savaş başına en fazla 10 hayvan sahaya çıkar.'),
          h('li', null, 'Kuleleri daha fazla koruyan taraf maçı kazanır.'),
        )),
        panel('Aktif deste', h('div', { class: 'deck-strip' }, ...s.deck.map(id => h('div', { class: 'deck-chip' }, h('img', { src: getCardArtUrl(id), alt: '' }), h('b', null, CARD_MAP[id]?.name ?? id))))),
        action('⚔️  Bot rakiple eşleş', startMatch, 'primary'),
        h('small', { class: 'muted-text center' }, 'Bu sürümde çevrimiçi gerçek oyuncu eşleştirmesi yoktur. Bot savaşları ve kayıt eşitlemesi çalışır.'),
      );
    };

    function startMatch(): void {
      const s = getSave();
      const bot = BOTS[Math.floor(rng() * Math.max(1, BOTS.length))] ?? { id: 'dengeli', name: 'Dengeli Rakip', levelOffset: 0, minRegion: 1, style: 'dengeli' as const, think: [2, 4] as [number, number], spellUse: 0, avatar: 'goat', desc: '' };
      const animalsInDeck = s.deck.filter(id => CARD_MAP[id] && isAnimal(CARD_MAP[id]!));
      if (!animalsInDeck.length) { shell.toast('Destende hayvan kartı olmalı.', 'warn'); return; }
      const deck = [...s.deck];
      while (deck.length < 4) deck.push(...s.deck);
      match = {
        time: 100, elapsed: 0, energy: B.arena.energyStart, enemyEnergy: B.arena.energyStart,
        units: [], ownTowers: [{ hp: 2900, maxHp: 2900 }, { hp: 2900, maxHp: 2900 }],
        enemyTowers: [{ hp: 2900, maxHp: 2900 }, { hp: 2900, maxHp: 2900 }],
        reserve: { ...s.army.reserve }, deployed: 0, enemyDeployed: 0,
        hand: deck.slice(0, 4), deck: [...deck], nextCard: 4, nextAt: 6, nextUnit: 1, selected: 0, played: 0,
        spells: 0, damage: 0, lost: 0, enemyLost: 0,
        opponent: { name: bot.name.replace(/ Çiftçi/gi, ''), botId: bot.id, level: Math.max(1, s.profile.level + bot.levelOffset), trophies: Math.max(0, s.res.trophies + Math.round((rng() - 0.35) * 28)) }, stopped: false,
      };
      openBattleView();
      stopLoop = loop((dt) => tickMatch(dt));
    }

    function openBattleView(): void {
      if (!match) return;
      const view = h('div', { class: 'battle-fullscreen' });
      const head = h('div', { class: 'battle-head' }, h('button', { class: 'arena-button secondary', onclick: () => finish('lose', 'Teslim oldun.') }, '← Çık'), h('div', { class: 'battle-timer' }, '01:40'), h('div', { class: 'battle-opponent' }, `${match.opponent.name} · BOT`));
      canvas = h('canvas', { class: 'battle-canvas', width: '720', height: '900' });
      statusEl = h('div', { class: 'battle-status' }, 'Bir kart seç ve koridor belirle.');
      energyEl = h('div', { class: 'battle-energy' });
      handEl = h('div', { class: 'battle-hand' });
      controlsEl = h('div', { class: 'battle-lanes' },
        action('← SOL KORİDOR', () => playLane(0), 'secondary'),
        action('SAĞ KORİDOR →', () => playLane(1), 'secondary'),
      );
      view.append(head, canvas, statusEl, energyEl, handEl, controlsEl);
      full = shell.fullscreen(view);
      renderBattleUi(); drawBattle();
    }

    function cycleHand(index: number): void {
      if (!match) return;
      match.hand[index] = match.deck[match.nextCard % match.deck.length] ?? match.hand[index];
      match.nextCard++;
    }

    function playLane(lane: 0 | 1): void {
      if (!match || match.stopped) return;
      const m = match; const id = m.hand[m.selected]; const c = CARD_MAP[id];
      if (!c) return;
      if (m.energy < c.cost) { setStatus('Yeterli enerjin yok.'); return; }
      if (isAnimal(c)) {
        if (m.deployed >= B.maxAnimalsPerBattle) { setStatus('10 hayvan sınırına ulaştın.'); return; }
        if ((m.reserve[id] ?? 0) <= 0) { setStatus(`${c.name} ordusunda kalmadı.`); return; }
        m.energy -= c.cost; m.reserve[id]--; m.deployed++; m.played++;
        spawnUnit(id, 0, lane);
      } else if (isSpell(c)) {
        m.energy -= c.cost; m.played++; m.spells++;
        castSpell(c, lane);
      }
      cycleHand(m.selected); m.selected = Math.min(m.selected, 3); renderBattleUi();
    }

    function spawnUnit(cardId: string, team: 0 | 1, lane: 0 | 1): void {
      if (!match) return;
      const c = CARD_MAP[cardId]; if (!c || !isAnimal(c)) return;
      const level = team === 0 ? levelOf(getSave(), cardId) : Math.max(1, match.opponent.level);
      const stats = animalStats(c, level);
      match.units.push({ id: match.nextUnit++, card: cardId, team, lane, pos: team === 0 ? 0.03 : 0.97,
        hp: stats.hp, maxHp: stats.hp, atkCd: 0.25 + rng() * 0.6, age: 0, level });
    }

    function castSpell(c: Extract<CardDef, { kind: 'spell' }>, lane: 0 | 1): void {
      if (!match) return;
      const fx = c.spell.fx; const value = spellValue(c, levelOf(getSave(), c.id));
      if (fx === 'heal' || fx === 'haste' || fx === 'shield') {
        const friends = match.units.filter(u => u.team === 0 && u.lane === lane);
        for (const u of friends) {
          if (fx === 'heal') u.hp = Math.min(u.maxHp, u.hp + value * 2);
          else if (fx === 'shield') u.hp = Math.min(u.maxHp + value, u.hp + value);
          else u.atkCd = Math.max(0.1, u.atkCd * 0.72);
        }
        setStatus(fx === 'heal' ? 'Şifa büyüsü dost birlikleri iyileştirdi.' : fx === 'haste' ? 'Hız büyüsü dost birlikleri güçlendirdi.' : 'Koruyucu kalkan etkin.');
      } else {
        const foes = match.units.filter(u => u.team === 1 && u.lane === lane).sort((a, b) => a.pos - b.pos);
        const target = foes[0];
        if (target) { target.hp -= value; match.damage += value; }
        else match.enemyTowers[lane].hp = Math.max(0, match.enemyTowers[lane].hp - Math.round(value * 0.35));
        setStatus(`${c.name} büyüsü rakip koridora uygulandı.`);
      }
    }

    function tickMatch(dt: number): void {
      if (!match || match.stopped) return;
      const m = match; m.elapsed += dt; m.time = Math.max(0, 100 - m.elapsed);
      m.energy = Math.min(B.arena.energyMax, m.energy + dt / B.arena.energyRegenSec);
      m.enemyEnergy = Math.min(B.arena.energyMax, m.enemyEnergy + dt / B.arena.energyRegenSec);
      m.nextAt -= dt;
      if (m.nextAt <= 0 && m.enemyDeployed < B.maxAnimalsPerBattle) {
        const possible = getSave().deck.filter(id => CARD_MAP[id] && isAnimal(CARD_MAP[id]!));
        const id = possible[Math.floor(rng() * possible.length)] ?? 'goat'; const c = CARD_MAP[id];
        if (c && isAnimal(c) && m.enemyEnergy >= c.cost) {
          m.enemyEnergy -= c.cost; m.enemyDeployed++;
          spawnUnit(id, 1, rng() > 0.5 ? 1 : 0);
        }
        m.nextAt = 5.5 + rng() * 4.5;
      }
      // Kuleler kendi koridorundaki yaklaşan birlikleri düzenli olarak durdurur.
      for (const lane of [0, 1] as const) {
        const nearOwn = m.units.filter(u => u.team === 1 && u.lane === lane && u.pos < 0.3).sort((a, b) => a.pos - b.pos)[0];
        if (nearOwn) nearOwn.hp -= 95 * dt;
        const nearEnemy = m.units.filter(u => u.team === 0 && u.lane === lane && u.pos > 0.7).sort((a, b) => b.pos - a.pos)[0];
        if (nearEnemy) nearEnemy.hp -= 95 * dt;
      }
      for (const u of [...m.units]) {
        u.age += dt; u.atkCd -= dt;
        if (u.hp <= 0) {
          m.units.splice(m.units.indexOf(u), 1);
          if (u.team === 0) m.lost++; else m.enemyLost++;
          continue;
        }
        const foes = m.units.filter(v => v.team !== u.team && v.lane === u.lane);
        const ownCard = CARD_MAP[u.card];
        const ownRange = ownCard && isAnimal(ownCard) ? Math.max(0.075, ownCard.range / 24) : 0.08;
        const enemy = foes.sort((a, b) => Math.abs(a.pos - u.pos) - Math.abs(b.pos - u.pos))[0];
        if (enemy && Math.abs(enemy.pos - u.pos) <= ownRange) {
          if (u.atkCd <= 0) {
            const def = CARD_MAP[u.card]; const dmg = def && isAnimal(def) ? animalStats(def, u.level).dmg : 60;
            enemy.hp -= dmg; if (enemy.hp < 0) m.damage += dmg;
            u.atkCd = def && isAnimal(def) ? def.atkInterval : 1.1;
          }
        } else {
          const speed = ownCard && isAnimal(ownCard) ? ownCard.speed : 1.6;
          u.pos += (u.team === 0 ? 1 : -1) * speed * dt / 100;
          if ((u.team === 0 && u.pos >= 0.985) || (u.team === 1 && u.pos <= 0.015)) {
            const tower = u.team === 0 ? m.enemyTowers[u.lane] : m.ownTowers[u.lane];
            if (u.atkCd <= 0) {
              const dmg = ownCard && isAnimal(ownCard) ? animalStats(ownCard, u.level).dmg : 60;
              tower.hp = Math.max(0, tower.hp - dmg); if (u.team === 0) m.damage += dmg;
              u.atkCd = ownCard && isAnimal(ownCard) ? ownCard.atkInterval : 1;
            }
          }
        }
      }
      if (m.enemyTowers.every(t => t.hp <= 0)) { finish('win', 'Rakip kuleleri savunamadı.'); return; }
      if (m.ownTowers.every(t => t.hp <= 0)) { finish('lose', 'Üs kulelerin yıkıldı.'); return; }
      if (m.time <= 0) {
        const a = m.ownTowers.reduce((n, t) => n + t.hp, 0); const b = m.enemyTowers.reduce((n, t) => n + t.hp, 0);
        finish(a === b ? 'draw' : b > a ? 'win' : 'lose', 'Süre doldu. Kule canları karşılaştırıldı.'); return;
      }
      if (performance.now() - lastRender > 80) { lastRender = performance.now(); renderBattleUi(); }
      drawBattle();
    }

    function setStatus(text: string): void { if (statusEl) statusEl.textContent = text; }

    function renderBattleUi(): void {
      if (!match || !energyEl || !handEl || !statusEl) return;
      const m = match;
      const timer = document.querySelector('.battle-timer'); if (timer) timer.textContent = fmtDur(Math.ceil(m.time));
      const energy = Math.floor(m.energy * 10) / 10;
      energyEl.innerHTML = `<span>⚡ ${energy.toFixed(1)} / 10</span><i style="width:${energy * 10}%"></i><small>Hayvan: ${m.deployed}/10</small>`;
      handEl.replaceChildren(...m.hand.map((id, index) => {
        const c = CARD_MAP[id]; if (!c) return h('button', null, 'Kart');
        const b = h('button', { class: `battle-card ${m.selected === index ? 'selected' : ''}`, type: 'button' },
          h('img', { src: getCardArtUrl(id), alt: '' }), h('b', null, c.name), h('span', null, `⚡ ${c.cost}`));
        b.addEventListener('click', () => { m.selected = index; renderBattleUi(); setStatus(`${c.name} seçildi. Koridoru belirle.`); });
        return b;
      }));
    }

    function drawBattle(): void {
      if (!canvas || !match) return;
      const ctx = canvas.getContext('2d'); if (!ctx) return;
      const w = canvas.width, hh = canvas.height;
      ctx.clearRect(0, 0, w, hh);
      const grad = ctx.createLinearGradient(0, 0, 0, hh); grad.addColorStop(0, '#b6d7a2'); grad.addColorStop(.5, '#8bbd76'); grad.addColorStop(1, '#b6d7a2');
      ctx.fillStyle = grad; ctx.fillRect(0, 0, w, hh);
      ctx.fillStyle = 'rgba(255,255,255,.18)';
      for (let y = 0; y < hh; y += 70) for (let x = 0; x < w; x += 70) { ctx.beginPath(); ctx.arc(x + (y % 140 ? 35 : 0), y, 2, 0, Math.PI * 2); ctx.fill(); }
      ctx.fillStyle = '#75b9db'; ctx.fillRect(0, hh * .47, w, hh * .06);
      ctx.fillStyle = '#b99a66'; ctx.fillRect(w * .22, hh * .46, w * .12, hh * .08); ctx.fillRect(w * .66, hh * .46, w * .12, hh * .08);
      const tower = (x: number, y: number, t: Tower, enemy: boolean): void => {
        ctx.fillStyle = enemy ? '#d76f62' : '#4a91c4'; ctx.strokeStyle = '#3c3023'; ctx.lineWidth = 9;
        ctx.beginPath(); ctx.roundRect(x - 56, y - 44, 112, 88, 14); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#f8e5b7'; ctx.font = 'bold 28px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('♜', x, y + 10);
        ctx.fillStyle = '#3b3027'; ctx.fillRect(x - 50, y + 55, 100, 12);
        ctx.fillStyle = enemy ? '#ec6c61' : '#4fa5dd'; ctx.fillRect(x - 50, y + 55, 100 * Math.max(0, t.hp / t.maxHp), 12);
      };
      tower(w * .25, 74, match.enemyTowers[0], true); tower(w * .75, 74, match.enemyTowers[1], true);
      tower(w * .25, hh - 74, match.ownTowers[0], false); tower(w * .75, hh - 74, match.ownTowers[1], false);
      for (const u of match.units) {
        const c = CARD_MAP[u.card]; if (!c) continue;
        const x = w * (u.lane === 0 ? .25 : .75); const y = u.team === 0 ? hh - 145 - u.pos * (hh - 290) : 145 + (1 - u.pos) * (hh - 290);
        drawAnimalSprite(ctx, u.card, { x, y, h: 72, anim: 'walk', t: u.age, team: u.team, facing: u.team === 0 ? 1 : -1 });
        ctx.fillStyle = '#39291f'; ctx.fillRect(x - 32, y - 94, 64, 8);
        ctx.fillStyle = u.team === 0 ? '#4b9cdb' : '#e35c52'; ctx.fillRect(x - 32, y - 94, 64 * Math.max(0, u.hp / u.maxHp), 8);
      }
      ctx.fillStyle = '#fff'; ctx.font = 'bold 28px sans-serif'; ctx.textAlign = 'center'; ctx.fillText(`${match.units.filter(u => u.team === 0).length}  •  ${match.units.filter(u => u.team === 1).length}`, w / 2, hh / 2 + 14);
    }

    function finish(outcome: 'win' | 'lose' | 'draw', reason: string): void {
      if (!match || match.stopped) return;
      match.stopped = true; stopLoop?.(); stopLoop = null;
      const m = match;
      const result: BattleResult = {
        mode: 'arena', outcome, stars: outcome === 'win' ? 3 : outcome === 'draw' ? 1 : 0, destruction: 0,
        durationSec: Math.round(m.elapsed), reason,
        opponent: { name: m.opponent.name, avatar: 'goat', isBot: true, botId: m.opponent.botId, level: m.opponent.level, trophies: m.opponent.trophies },
        stats: { cardsPlayed: m.played, animalsDeployed: m.deployed, animalsLost: m.lost, spellsCast: m.spells, damage: m.damage, towersDestroyed: m.enemyTowers.filter(t => t.hp <= 0).length, towersLost: m.ownTowers.filter(t => t.hp <= 0).length, energySpent: 0 },
        yourTowers: m.ownTowers.filter(t => t.hp <= 0).length, theirTowers: m.enemyTowers.filter(t => t.hp <= 0).length,
      };
      full?.close(); full = null; canvas = null; statusEl = energyEl = handEl = controlsEl = null;
      const reward = update(s => applyBattleResult(s, result, rng, now()));
      match = null;
      renderLobby();
      shell.modal({ title: outcome === 'win' ? 'Zafer!' : outcome === 'draw' ? 'Berabere' : 'Mağlubiyet', body: h('div', { class: 'result-card' }, h('div', { class: 'result-icon' }, outcome === 'win' ? '🏆' : outcome === 'draw' ? '🤝' : '🛡️'), h('p', null, reason), h('div', { class: 'result-stats' }, h('span', null, `+${reward.gold} altın`), h('span', null, `+${reward.xp} XP`), h('span', null, `${reward.trophies >= 0 ? '+' : ''}${reward.trophies} kupa`)), reward.note ? h('small', null, reward.note) : null), actions: [{ label: 'Devam et', kind: 'yellow' }] });
    }

    renderLobby();
    return () => { stopLoop?.(); full?.close(); match = null; };
  });
}
