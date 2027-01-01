import * as THREE from 'three';
import { createUI } from './ui.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import { loadExtraCars, loadExtraPeople, loadGameAssets, setCarLamps } from './assets.js';
import { buildWorld } from './world.js';
import { createActor, dressGang, dressHeroLook, dressPed, locomotion, poseLife } from './actors.js';
import { buildBike, buildHeli, buildPlane, spinParts } from './rides.js';
import {
  COINS,
  GATES,
  GUARD_SPOTS,
  MISSIONS,
  PROPS,
  SPOTS,
  STARTING,
  VEHICLES,
  inWater,
  missionName,
} from './config.js';
import { clearShockMults, getOrngMult, getPriceSource, getPrices, noteHistory, nudgeCoin, refreshPrices, setOrngMult, setShockMult, tickSimulated } from './prices.js';
import {
  LIVERIES,
  PROJECTS,
  VENUES,
  chainInteract,
  chainMarker,
  chainPrompt,
  chainSave,
  chainWorth,
  closePerp,
  emptyChain,
  fillBal,
  moveCold,
  openPerp,
  perpPnl,
  readChain,
  shoutCoin,
  tickChain,
  tradeImpact,
  venueById,
} from './chain.js';
import { loadSave, writeSave } from './save.js';
import { angNorm, clamp, dist2, fmtNum, fmtUsd, mulberry32 } from './util.js';
import { ACTIVITIES, GUIDE, HEIST, MEME, MOTO, dailyFor, levelFromRep, routeOnRoads, sampleRoute } from './citylife.js';
import { emptyLock, makeLockSeq, readHeistRuns, scoutNeed } from './heist.js';
import { CRASH_COINS, DROP_SPOTS, PUMP_SPOTS, readShocks, rollShock } from './shocks.js';
import { formatRaceTime, readRaceBests, stepRacer, trackById } from './racing.js';
import {
  GANGS,
  TURFS,
  flagHere,
  gangOf,
  holdNeed,
  holdWaveSize,
  holdWaves,
  incomePerMin,
  outsideTurf,
  raidArriveSlack,
  raidCoreReach,
  raidFightTime,
  raidHoldNeed,
  raidWarnTime,
  raidWaveSize,
  raidWaves,
  readTurf,
  turfById,
  wavePoints,
  waveSize,
} from './turf.js';
import { ACHIEVEMENTS, freshQuests, gameDay, grantProgress, questById, restoreProgress } from './progress.js';
import { QUALITY_LABEL, TIER_CAPS, readDeviceHint, readQualityPref, resolveBoot, writeQualityPref } from './quality.js';
import { CAST, CHAPTERS, addAccessory, castById, makeNameTag, makeWaveMark, tintActor } from './story.js';
import { farePay, hailSpot, pickPassenger, readFare, ridingFare, tipLabel } from './fares.js';
import { LIQ_HOME, pickLiqStart } from './liq.js';
import { SEED_DROP, SEED_RUN, pickSeedStart } from './seed.js';
import { RUG_BUOY, RUG_DOCK, RUG_EDGE, pickRugStart } from './rug.js';
import { BEACH_BOAT, BEACH_DOCK, SALVAGE, readSalvageBest } from './salvage.js';
import { ARB, arbPayout, pickRoute, readArbRuns, rideReady, spreadNow, tuneLevel } from './arb.js';
import { NYE, readNyeRuns } from './nye.js';
import {
  CUSTOMS,
  GLOWS,
  PAINTS,
  UPGRADES,
  applyRideLook,
  emptyCustoms,
  glowById,
  paintById,
  readCustoms,
  tuneOf,
} from './customs.js';

const WEAPONS = {
  fist: { name: '拳头', dmg: 24, cd: 0.48, range: 2.3 },
  pistol: { name: '手枪', dmg: 28, cd: 0.32, range: 70, mag: 12 },
  rifle: { name: '步枪', dmg: 16, cd: 0.1, range: 110, mag: 30 },
};

const PACK = {
  male: 'male', female: 'female', worker: 'worker', suit: 'suit', classy: 'classy', suitf: 'suitf', casual2: 'casual2',
};

export class Game {
  constructor(root) {
    this.root = root;
    this.ui = createUI(root);
    this.input = createInput(this.ui.canvas);
    this.audio = createAudio();
    this.ui.bindTouch(this.input.pad);
    this.mode = 'boot';
    this.ready = false;
    this.time = 0;
    this.last = 0;
    this.frameDt = 0;
    this.camYaw = 0.4;
    this.camPitch = 0.35;
    this.camDist = 7.2;
    this.layoutMode = null;
    this.confirmNew = false;
    this.freezePolice = false;
    this.script = null;
    this.fireLatch = false;
    this.wanted = 0;
    this.wantedTimer = 0;
    this.bustTimer = 0;
    this.combatWantedCd = 0;
    this.invuln = 0;
    this.downTimer = 0;
    this.weapon = 'fist';
    this.cooldown = 0;
    this.reload = 0;
    this.animLock = 0;
    this.ammo = {
      pistol: { mag: 12, res: 48 },
      rifle: { mag: 30, res: 90 },
    };
    this.mission = null;
    this.done = new Set();
    this.collected = new Set();
    this.ownedCars = new Set(['sedan']);
    this.ownedProps = new Set();
    this.usd = STARTING.usd;
    this.bal = fillBal(STARTING.bal);
    this.chain = emptyChain();
    this.venueId = 'biana';
    this.exTab = 'spot';
    this.exCoin = 'ORNG';
    this.exAmount = '1';
    this.exMargin = '400';
    this.modalKind = '';
    this.histTimer = 0;
    this.objectiveSig = '';
    this.walletSig = '';
    this.promptSig = '';
    this.starSig = -1;
    this.headlineTimer = 0;
    this.priceTimer = 0;
    this.tod = 0.56;
    this.vehicles = [];
    this.npcs = [];
    this.coins = [];
    this.police = [];
    this.guards = [];
    this.sparks = [];
    this.player = { x: SPOTS.spawn.x, z: SPOTS.spawn.z, y: 0, vy: 0, yaw: 0, speed: 0, glide: 0, hp: 100, armor: 25 };
    this.guideStep = 0;
    this.rep = 0;
    this.finishedJobs = new Set();
    this.race = null;
    this.raceBest = {};
    this.salvageBest = 0;
    this.salvage = null;
    this.arb = null;
    this.arbRuns = 0;
    this.heistRuns = 0;
    this.nye = null;
    this.nyeRuns = 0;
    this.nyeClock = 0;
    this.arbClock = 0;
    this.arbRideTold = 0;
    this.turf = readTurf(null);
    this.shocks = readShocks(null);
    this.shock = null;
    this.shockClock = 22;
    this.shockKind = '';
    this.war = null;
    this.raid = null;
    this.raidClock = 110;
    this.turfPay = 0;
    this.turfTold = false;
    this.gang = null;
    this.taxi = null;
    this.fare = null;
    this.hail = null;
    this.hailNpc = null;
    this.fareClock = 14;
    this.fareOut = 0;
    this.lastFareId = '';
    this.fareRing = null;
    this.hailRing = null;
    this.objectiveShown = '';
    this.atmUse = 0;
    this.photoUse = 0;
    this.liq = null;
    this.liqCar = null;
    this.liqClock = 0;
    this.seed = null;
    this.seedCar = null;
    this.seedEscort = null;
    this.seedClock = 0;
    this.rug = null;
    this.rugCar = null;
    this.rugBoat = null;
    this.rugRing = null;
    this.rugClock = 0;
    this.eventTimer = 20;
    this.daily = null;
    this.progress = restoreProgress(null);
    this.customs = emptyCustoms();
    this.journalReturn = 'play';
    this.storyChapter = 0;
    this.asGuest = true;
    this.session = null;
    this.profile = null;
    this.scoreFloor = null;
    this.storyCast = [];
    this.remotes = new Map();
    this.worldChannel = null;
    this.poseTimer = 0;
    this.cloudTimer = 0;
    this.cutscene = null;
    this.boardReturn = 'play';
    this.onlineCount = 0;
    this.localTag = null;
    this.remoteCap = Math.min(window.innerWidth, window.innerHeight) <= 520 || window.innerWidth <= 700 ? 4 : 8;
    this.vehicle = null;
    this.rng = mulberry32(11);
    this.wireUi();
    this.ui.setContinueEnabled(!!loadSave());
    this.ui.setBoot(true, '正在铺设城区…');
    this.debug = this.makeDebug();
  }

  wireUi() {
    this.ui.onNew = () => this.newGame();
    this.ui.onContinue = () => this.continueGame();
    this.ui.onResume = () => this.setMode('play');
    this.ui.onQuit = () => {
      this.save();
      this.setMode('title');
    };
    this.ui.onSave = () => {
      this.save();
      this.ui.toast('已写入本地存档');
    };
    this.ui.onToggleSound = () => this.ui.setSoundLabel(this.audio.toggle());
    this.ui.onCycleQuality = () => this.cycleQuality();
    this.ui.onHeistLock = (index) => this.tapHeistLock(index);
    this.ui.onOpenExchange = () => this.openModal('exchange');
    this.ui.onTrade = (id, side, amount) => this.trade(id, side, amount);
    this.ui.onExTab = (tab) => {
      this.exTab = tab;
      this.refreshExchange();
    };
    this.ui.onExPick = (id) => {
      this.exCoin = id;
      this.refreshExchange();
    };
    this.ui.onExAmount = (value) => {
      this.exAmount = value;
    };
    this.ui.onExMargin = (value) => {
      this.exMargin = value;
    };
    this.ui.onPerp = (side, lev) => {
      const msg = openPerp(this, side, lev);
      if (msg) this.ui.toast(msg);
      this.refreshExchange();
    };
    this.ui.onClosePerp = () => {
      this.ui.toast(closePerp(this));
      this.refreshExchange();
    };
    this.ui.onMoveCold = (id, dir) => {
      this.ui.toast(moveCold(this, id, dir));
      this.refreshExchange();
    };
    this.ui.onKol = (id) => shoutCoin(this, id);
    this.ui.onAcceptMission = (id) => this.acceptMission(id);
    this.ui.onAbandon = () => this.abandonMission();
    this.ui.onBuy = (id, pay) => this.buy(id, pay);
    this.ui.onCustoms = (kind, id) => this.buyCustoms(kind, id);
    this.ui.onCloseModal = () => this.closeModal();
    this.ui.onGuest = () => this.playGuest();
    this.ui.onLogout = () => this.logout();
    this.ui.onAuth = (form) => this.submitAuth(form);
    this.ui.onBoard = (tab) => this.openBoard(tab);
    this.ui.onBoardClose = () => this.closeBoard();
    this.ui.onJournal = () => this.toggleJournal();
    this.ui.onCut = () => this.advanceCutscene();
    this.ui.setSoundLabel(true);
    this.ui.setAccountLine('还没登录。游客进度只留在这台设备。', false);
  }

  makeDebug() {
    return {
      tp: (x, z, y = null) => this.teleport(x, z, y),
      cam: (yaw, pitch, dist) => {
        if (yaw != null) this.camYaw = yaw;
        if (pitch != null) this.camPitch = pitch;
        if (dist != null) this.camDist = dist;
      },
      setWanted: (n) => {
        this.wanted = clamp(n, 0, 5);
        this.wantedTimer = 0;
        this.ensurePolice(true);
      },
      setFreezePolice: (v) => {
        this.freezePolice = !!v;
      },
      holdFor: (seconds, spec = {}) => {
        this.script = {
          until: this.time + seconds,
          axis: spec.axis || { x: 0, y: 0 },
          fire: !!spec.fire,
          boost: !!spec.boost,
          descend: !!spec.descend,
          jump: !!spec.jump,
        };
      },
      clearHold: () => {
        this.script = null;
      },
      give: (weapon) => {
        if (WEAPONS[weapon]) this.weapon = weapon;
      },
      hurt: (n) => this.hurt(n),
      enter: () => this.toggleVehicle(),
      interact: () => this.interact(),
      spawnDummy: (dist = 6) => this.spawnDummy(dist),
      snapshot: () => this.snapshot(),
      signUp: (email, password, nickname) => this.submitAuth({ mode: 'register', email, password, nickname }),
      signIn: (email, password) => this.submitAuth({ mode: 'login', email, password }),
      setNick: (nickname) => this.submitAuth({ mode: 'nick', nickname }),
      startVault: () => this.debugStartVault(),
      startRaid: () => this.debugStartRaid(),
      startBell: () => this.debugStartBell(),
      startMeme: () => this.debugStartMeme(),
      startArb: () => this.debugStartArb(),
      beginMeme: () => this.beginMeme(),
      beginArb: () => this.beginArb(),
      startNye: () => this.debugStartNye(),
      beginNye: () => this.beginNye(),
      nyeState: () => ({
        on: !!this.nye,
        phase: this.nye?.phase || '',
        left: this.nye?.left || 0,
        held: this.nye?.held || 0,
        runs: this.nyeRuns || 0,
        story: this.mission?.id === 'story-nye' ? { phase: this.mission.phase, left: this.mission.left || 0, held: this.mission.held || 0 } : null,
      }),
      arbState: () => ({
        on: !!this.arb,
        phase: this.arb?.phase || '',
        left: this.arb?.left || 0,
        spread: this.arb ? spreadNow(this.arb.left, this.arb.total, this.arb.start) : 0,
        from: this.arb?.from?.name || '',
        to: this.arb?.to?.name || '',
        runs: this.arbRuns || 0,
      }),
      beginSalvage: () => this.beginSalvage(),
      salvageState: () => ({
        on: !!this.salvage,
        got: this.salvage?.got || 0,
        left: this.salvage?.left || 0,
        best: this.salvageBest || 0,
        boat: this.offshoreBoat ? { x: this.offshoreBoat.x, z: this.offshoreBoat.z } : null,
      }),
      memeState: () => ({
        on: !!this.meme,
        stop: this.meme?.stop || 0,
        left: this.meme?.left || 0,
      }),
      forceShock: (kind, x, z) => this.beginShock(kind || 'drop', x != null ? { x, z, name: '这里' } : null),
      grant: (track, amount = 1) => this.noteTrack(track, amount),
      progress: () => this.progress,
      startRace: (id) => this.beginRace(id),
      startWar: (id) => this.beginWar(id || 'west'),
      startLeek: () => this.debugStartLeek(),
      forceRaid: () => this.beginRaid(true),
      arriveRaid: () => this.debugArriveRaid(),
      killGang: () => {
        for (const npc of this.gang || []) {
          if (npc.alive) this.damageNpc(npc, 999);
        }
      },
      turfState: () => ({
        owned: [...this.turf.owned],
        war: this.war?.id || '',
        raid: this.raid?.id || '',
        phase: this.raid?.phase || '',
        left: this.raid?.left || 0,
        hold: this.raid?.hold || 0,
        wave: this.raid?.wave || 0,
        alive: this.gangAlive(),
        boost: { ...(this.turf.boost || {}) },
        weak: { ...(this.turf.weak || {}) },
        defended: this.turf.defended || 0,
        income: this.turfIncomeNow(),
      }),
      renderFrame: () => this.renderFrame(),
      spawnFare: () => this.debugSpawnFare(),
      spawnLiq: () => this.beginLiq(),
      spawnSeed: () => this.beginSeed(),
      spawnRug: () => this.beginRug(),
      startHeist: () => this.debugStartHeist(),
      customsState: () => ({ ...this.customs, paints: [...(this.customs?.paints || [])], glows: [...(this.customs?.glows || [])] }),
      openCustoms: () => this.openCustoms(),
      buyCustoms: (kind, id) => this.buyCustoms(kind, id),
      socialState: () => ({
        line: this.saySprite?.userData?.line || '',
        show: !!this.saySprite?.visible,
        bags: this.giftBags?.length || 0,
        gifts: this.progress?.stats?.gifts || 0,
        chats: this.progress?.stats?.chats || 0,
        usd: this.usd,
      }),
      motoState: () => ({
        on: !!this.moto,
        stop: this.moto?.stop || 0,
        left: this.moto?.left || 0,
        motos: this.progress?.stats?.motos || 0,
        bikes: this.vehicles.filter((item) => item.kind === 'bike').length,
        pitch: this.vehicle?.pitch || 0,
        roll: this.vehicle?.roll || 0,
        riding: this.vehicle?.kind || '',
        usd: this.usd,
        orng: this.bal?.ORNG || 0,
      }),
      startMoto: () => this.beginMoto(),
      startHeist: () => this.debugStartHeist(),
      heistState: () => ({
        on: !!this.heist,
        phase: this.heist?.phase || '',
        hold: this.heist?.hold || 0,
        left: this.heist?.left || 0,
        scouted: this.heist?.scouted?.length || 0,
        lockRound: this.heist?.lock?.round || 0,
        accepting: !!this.heist?.lock?.accepting,
        wanted: this.wanted,
        heists: this.progress?.stats?.heists || 0,
        runs: this.heistRuns || 0,
      }),
      scoutHeist: () => this.debugScoutHeist(),
      solveHeistLock: () => this.debugSolveHeistLock(),
      tapHeistLock: (i) => this.tapHeistLock(i),
      qualityState: () => ({
        pref: this.qualityPref,
        tier: this.tier,
        assets: this.assetPack,
        dpr: this.renderer?.getPixelRatio?.() || 0,
        shadows: !!this.renderer?.shadowMap?.enabled,
        far: this.camera?.far || 0,
        composer: !!this.useComposer,
        hint: this.deviceHint || null,
        bootMs: this.bootMs || 0,
        calls: this.renderer?.info?.render?.calls || 0,
        triangles: this.renderer?.info?.render?.triangles || 0,
        fps: this.fps || 0,
      }),
      raceState: () => ({
        on: !!this.race,
        id: this.race?.track?.id || '',
        phase: this.race?.phase || '',
        gate: this.race?.gate ?? -1,
        best: this.raceBest?.chain || 0,
        bests: { ...(this.raceBest || {}) },
        chains: this.progress?.stats?.chains || 0,
        liqRaces: this.progress?.stats?.liqRaces || 0,
        gasRaces: this.progress?.stats?.gasRaces || 0,
      }),
      seedState: () => ({
        on: !!this.seed,
        phase: this.seed?.phase || '',
        x: this.seedCar?.x ?? null,
        z: this.seedCar?.z ?? null,
        life: this.seed?.life ?? 0,
        points: this.seed?.points?.length ?? 0,
        seeds: this.progress?.stats?.seeds ?? 0,
      }),
      liqState: () => ({
        on: !!this.liq,
        x: this.liqCar?.x ?? null,
        z: this.liqCar?.z ?? null,
        life: this.liq?.life ?? 0,
        i: this.liq?.i ?? 0,
        points: this.liq?.points?.length ?? 0,
        liqs: this.progress?.stats?.liqs ?? 0,
      }),
      rugState: () => ({
        on: !!this.rug,
        phase: this.rug?.phase || '',
        x: this.rugCar?.x ?? null,
        z: this.rugCar?.z ?? null,
        bx: this.rugBoat?.x ?? null,
        bz: this.rugBoat?.z ?? null,
        life: this.rug?.life ?? 0,
        points: this.rug?.points?.length ?? 0,
        rugs: this.progress?.stats?.rugs ?? 0,
        buoy: { x: RUG_BUOY.x, z: RUG_BUOY.z },
      }),
      fareState: () => ({
        hail: this.hail?.id || '',
        phase: this.fare?.phase || '',
        dest: this.fare?.dest?.name || '',
        x: this.hail?.x ?? this.fare?.dest?.x ?? null,
        z: this.hail?.z ?? this.fare?.dest?.z ?? null,
      }),
    };
  }

  async boot() {
    this.bootAt = performance.now();
    this.setupThree();
    const composerPromise = this.tier === 'high' && !this.phoneBoot ? this.attachComposer() : null;
    try {
      this.assets = await loadGameAssets(this.renderer, (text) => this.ui.setBoot(true, text), this.assetPack);
      if (composerPromise) await composerPromise;
    } catch (error) {
      this.ui.setBoot(true, '城区加载失败');
      throw error;
    }
    if (this.assets.environment) this.scene.environment = this.assets.environment;
    this.world = buildWorld(this.scene, this.assets, this.assetPack);
    this.world.setSight?.(TIER_CAPS[this.tier]);
    this.prepareTemplates();
    this.spawnCast();
    this.ready = true;
    this.bootMs = Math.round(performance.now() - this.bootAt);
    this.boardCache = {};
    this.boardToken = 0;
    this.miniAt = 0;
    const rows = performance.getEntriesByType('resource');
    this.bootSnap = {
      req: rows.length,
      transfer: rows.reduce((sum, row) => sum + (row.transferSize || 0), 0),
      js: rows.filter((row) => row.name.endsWith('.js')).map((row) => row.name.split('/').pop()),
      glb: rows.filter((row) => row.name.endsWith('.glb')).map((row) => row.name.split('/').pop()),
    };
    this.mode = 'title';
    this.ui.setBoot(false);
    this.ui.showTitle();
    this.ui.setQualityLabel(this.qualityPref);
    this.finishFleet();
    this.pushPrices();
    refreshPrices(this.rng).then(() => {
      if (this.mode !== 'boot') this.pushPrices();
    });
    this.last = performance.now();
    this.loop();
    this.bindAccount();
    this.prefetchBoard();
  }

  setupThree() {
    const lite = window.innerWidth <= 700 || (window.innerHeight <= 520 && window.innerWidth <= 1100);
    this.phoneBoot = lite;
    this.qualityPref = readQualityPref();
    this.deviceHint = readDeviceHint();
    const boot = resolveBoot(this.qualityPref, lite, this.deviceHint);
    this.tier = boot.tier;
    this.assetPack = boot.assets;
    this.dprCut = 1;
    this.qSamples = [];
    this.quality = lite ? 'low' : 'high';
    this.scene = new THREE.Scene();
    this.scene.environmentIntensity = 1;
    this.scene.fog = new THREE.FogExp2(0xc5dff2, lite ? 0.00185 : 0.00105);
    this.camera = new THREE.PerspectiveCamera(62, 1, 0.1, lite ? 1100 : 2200);
    this.renderer = new THREE.WebGLRenderer({
      canvas: this.ui.canvas,
      antialias: !lite && this.tier === 'high',
      powerPreference: 'high-performance',
      preserveDrawingBuffer: false,
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.renderer.shadowMap.enabled = !lite;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.useComposer = false;
    this.sun = new THREE.DirectionalLight(0xfff3df, lite ? 2.4 : 3.1);
    this.sun.castShadow = !lite;
    const shadow = lite ? 256 : 2048;
    const span = lite ? 42 : 70;
    this.sun.shadow.mapSize.set(shadow, shadow);
    this.sun.shadow.camera.near = 1;
    this.sun.shadow.camera.far = lite ? 110 : 190;
    this.sun.shadow.camera.left = -span;
    this.sun.shadow.camera.right = span;
    this.sun.shadow.camera.top = span;
    this.sun.shadow.camera.bottom = -span;
    this.sun.shadow.bias = -0.00025;
    this.sun.shadow.normalBias = lite ? 0.05 : 0.03;
    this.scene.add(this.sun, this.sun.target);
    this.hemi = new THREE.HemisphereLight(0xb7dcff, 0xc4a574, lite ? 1.15 : 0.85);
    this.scene.add(this.hemi);
    this.fill = new THREE.DirectionalLight(0x88b4ff, 0.25);
    this.scene.add(this.fill);
    this.scene.add(this.fill.target);
    const skyGeo = new THREE.SphereGeometry(900, 24, 16);
    const skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        uTop: { value: new THREE.Color(0x6eb6e6) },
        uHorizon: { value: new THREE.Color(0xf0c39a) },
        uSun: { value: new THREE.Vector3(0.4, 0.6, 0.2) },
      },
      vertexShader: `
        varying vec3 vPos;
        void main() {
          vec4 w = modelMatrix * vec4(position, 1.0);
          vPos = w.xyz;
          gl_Position = projectionMatrix * viewMatrix * w;
        }
      `,
      fragmentShader: `
        varying vec3 vPos;
        uniform vec3 uTop;
        uniform vec3 uHorizon;
        uniform vec3 uSun;
        void main() {
          vec3 n = normalize(vPos);
          float h = smoothstep(-0.08, 0.55, n.y);
          vec3 col = mix(uHorizon, uTop, h);
          float sun = pow(max(dot(n, normalize(uSun)), 0.0), 180.0);
          float halo = pow(max(dot(n, normalize(uSun)), 0.0), 8.0);
          col += vec3(1.0, 0.88, 0.62) * sun;
          col += vec3(1.0, 0.52, 0.28) * halo * 0.32;
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });
    this.sky = new THREE.Mesh(skyGeo, skyMat);
    this.scene.add(this.sky);
    this.composer = null;
    this.bloom = null;
    this.fxaa = null;
    this.resize();
    window.addEventListener('resize', () => this.resize());
    window.addEventListener('orientationchange', () => this.resize());
    window.visualViewport?.addEventListener('resize', () => this.resize());
  }

  async attachComposer() {
    const [{ EffectComposer }, { RenderPass }, { UnrealBloomPass }, { OutputPass }, { ShaderPass }, { FXAAShader }] = await Promise.all([
      import('three/addons/postprocessing/EffectComposer.js'),
      import('three/addons/postprocessing/RenderPass.js'),
      import('three/addons/postprocessing/UnrealBloomPass.js'),
      import('three/addons/postprocessing/OutputPass.js'),
      import('three/addons/postprocessing/ShaderPass.js'),
      import('three/addons/shaders/FXAAShader.js'),
    ]);
    this.composer = new EffectComposer(this.renderer);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.bloom = new UnrealBloomPass(new THREE.Vector2(800, 600), 0.34, 0.42, 0.84);
    this.composer.addPass(this.bloom);
    this.fxaa = new ShaderPass(FXAAShader);
    this.composer.addPass(this.fxaa);
    this.composer.addPass(new OutputPass());
    this.useComposer = true;
    this.resize();
  }

  resize() {
    this.ui?.syncLayout?.();
    const canvas = this.ui.canvas;
    const w = canvas.clientWidth || window.innerWidth;
    const h = Math.max(1, canvas.clientHeight || window.innerHeight);
    const phone = document.documentElement.classList.contains('phone');
    const portrait = document.documentElement.classList.contains('portrait');
    const mode = phone ? (portrait ? 'port' : 'land') : 'desk';
    if (mode !== this.layoutMode) {
      this.layoutMode = mode;
      if (mode === 'port') {
        this.camDist = 11;
        this.camPitch = -0.22;
        this.camera.fov = 68;
      } else if (mode === 'land') {
        this.camDist = 9.4;
        this.camPitch = -0.18;
        this.camera.fov = 64;
      } else {
        this.camDist = 7.2;
        this.camPitch = 0.35;
        this.camera.fov = 62;
      }
    }
    const spec = TIER_CAPS[this.tier] || TIER_CAPS.low;
    let far = spec.far;
    let dprCap = spec.dpr * (this.dprCut || 1);
    let shadow = spec.shadow;
    if (phone) {
      dprCap = Math.min(dprCap, spec.phoneDpr || 1);
      far = this.tier === 'high' ? Math.min(far, 1400) : spec.far;
      shadow = Math.min(shadow, this.tier === 'high' ? 1024 : 256);
    }
    if (far < 900) far = 900;
    this.camera.far = far;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    const ratio = Math.min(window.devicePixelRatio || 1, dprCap);
    this.renderer.setPixelRatio(ratio);
    this.renderer.setSize(w, h, false);
    this.renderer.shadowMap.enabled = !!spec.shadows && !(phone && this.tier === 'low');
    if (this.sun) {
      this.sun.castShadow = this.renderer.shadowMap.enabled;
      const span = phone ? Math.min(spec.span, 48) : spec.span;
      this.sun.shadow.camera.left = -span;
      this.sun.shadow.camera.right = span;
      this.sun.shadow.camera.top = span;
      this.sun.shadow.camera.bottom = -span;
      this.sun.shadow.camera.updateProjectionMatrix();
    }
    if (this.scene?.fog) this.scene.fog.density = spec.fog;
    if (this.sun.shadow.mapSize.x !== shadow) {
      this.sun.shadow.mapSize.set(shadow, shadow);
      this.sun.shadow.map?.dispose();
      this.sun.shadow.map = null;
    }
    const bloomOn = !phone && this.tier === 'high';
    this.useComposer = !!(this.composer && bloomOn);
    if (this.composer) {
      this.composer.setPixelRatio(ratio);
      this.composer.setSize(w, h);
    }
    if (this.bloom) {
      this.bloom.strength = bloomOn ? spec.bloom : 0;
      this.bloom.enabled = bloomOn;
    }
    if (this.fxaa) {
      this.fxaa.enabled = bloomOn;
      this.fxaa.uniforms.resolution.value.set(1 / (w * ratio), 1 / (h * ratio));
    }
    this.renderer.toneMappingExposure = spec.exposure;
  }

  prepareTemplates() {
    this.templates = {
      sedan: this.assets.cars.sedan,
      bike: buildBike(),
      heli: buildHeli(),
      plane: buildPlane(),
    };
    this.adoptExtraTemplates();
  }

  adoptExtraTemplates() {
    const cars = this.assets?.cars || {};
    const map = {
      suv: 'suv',
      sport: 'hatchback-sports',
      taxi: 'taxi',
      race: 'race',
      flame: 'sedan-sports',
      police: 'police',
    };
    for (const [id, key] of Object.entries(map)) {
      if (cars[key]) this.templates[id] = cars[key];
    }
    if (this.assets?.boat) this.templates.boat = this.assets.boat;
    this.ensureSkiff();
  }

  ensureSkiff() {
    if (this.skiff || !this.templates?.boat) return;
    const skiff = this.templates.boat.clone(true);
    skiff.traverse((obj) => {
      if (obj.isMesh) obj.castShadow = false;
    });
    this.skiff = skiff;
    this.scene.add(skiff);
  }

  finishFleet() {
    if (this.extraP) return this.extraP;
    this.extraP = (async () => {
      try {
        await loadExtraCars(this.assets);
        this.adoptExtraTemplates();
        this.spawnFleet();
      } catch (error) {
        console.error(error);
      }
    })();
    return this.extraP;
  }

  ensureCloud() {
    if (!this.cloudMod) this.cloudMod = import('./cloud.js');
    return this.cloudMod;
  }

  cycleQuality() {
    const order = ['auto', 'high', 'mid', 'low'];
    const next = order[(order.indexOf(this.qualityPref) + 1) % order.length];
    this.qualityPref = next;
    writeQualityPref(next);
    this.qSamples = [];
    this.dprCut = 1;
    const phone = this.phoneLayout?.() || this.phoneBoot;
    const tier = next === 'auto' ? resolveBoot('auto', phone, this.deviceHint).tier : next;
    this.applyTier(tier);
    this.ui.setQualityLabel(next);
    const heavyNow = this.assetPack === 'high';
    const heavyNext = !phone && (next === 'high' || (next === 'auto' && !phone));
    this.ui.toast(heavyNow !== heavyNext
      ? `画质：${QUALITY_LABEL[next]}。贴图下次打开再生效`
      : `画质：${QUALITY_LABEL[next]}`);
  }

  applyTier(tier) {
    if (!TIER_CAPS[tier]) return;
    this.tier = tier;
    this.world?.setSight?.(TIER_CAPS[tier]);
    this.resize();
  }

  noteQuality(dt) {
    if (this.qualityPref !== 'auto' || this.mode !== 'play') return;
    if (!(dt > 0) || dt > 0.2) return;
    this.qSamples.push(dt);
    if (this.qSamples.length > 28) this.qSamples.shift();
    if (this.qSamples.length < 24) return;
    const avg = this.qSamples.reduce((sum, item) => sum + item, 0) / this.qSamples.length;
    this.qSamples = [];
    if (1 / avg >= 26) return;
    if (this.tier === 'high') {
      this.applyTier('mid');
      this.ui.toast('帧率偏低，画质调到中');
    } else if (this.tier === 'mid') {
      this.applyTier('low');
      this.ui.toast('帧率偏低，画质调到低');
    } else if (this.dprCut > 0.8) {
      this.dprCut = 0.75;
      this.applyTier('low');
      this.ui.toast('帧率偏低，像素比降到 0.75');
    }
  }

  makeVehicle(id, x, z, yaw, flags = {}) {
    const def = VEHICLES.find((item) => item.id === id) || VEHICLES.find((item) => item.id === 'sedan');
    const src = this.templates[id] || this.templates.sedan;
    if (!def || !src) return null;
    const mesh = src.clone(true);
    const cast = this.quality !== 'low' && !flags.ai && !flags.traffic && !flags.parked && !flags.street;
    mesh.traverse((obj) => {
      if (!obj.isMesh) return;
      obj.castShadow = cast;
      obj.receiveShadow = true;
    });
    this.scene.add(mesh);
    const vehicle = {
      id,
      def,
      kind: def.kind,
      mesh,
      x,
      z,
      y: def.kind === 'boat' ? 0.2 : def.kind === 'heli' ? 0.35 : 0,
      yaw,
      speed: 0,
      throttle: 0,
      pitch: 0,
      roll: 0,
      vy: 0,
      collective: 0.42,
      personal: !!flags.personal,
      traffic: !!flags.traffic,
      police: !!flags.police,
      ai: !!flags.ai,
      hotwired: !!flags.personal && this.ownedCars.has(id),
      seg: Math.floor(this.rng() * Math.max(1, this.world.roads.length)),
      segT: this.rng(),
      dir: this.rng() > 0.5 ? 1 : -1,
      propeller: null,
      rotor: null,
      tailRotor: null,
      frontWheel: null,
      rearWheel: null,
      cargo: null,
      streetBike: !!flags.street,
    };
    vehicle.propeller = mesh.getObjectByName('propeller');
    vehicle.rotor = mesh.getObjectByName('rotor');
    vehicle.tailRotor = mesh.getObjectByName('tailRotor');
    vehicle.frontWheel = mesh.getObjectByName('frontWheel');
    vehicle.rearWheel = mesh.getObjectByName('rearWheel');
    vehicle.cargo = mesh.getObjectByName('cargo');
    this.vehicles.push(vehicle);
    this.syncRide(vehicle, 0);
    return vehicle;
  }

  makeNpc(kind, dummy = false) {
    const actor = createActor(this.assets.people[PACK[kind] || 'male']);
    this.scene.add(actor.model);
    const npc = {
      actor,
      kind,
      x: 0,
      z: 0,
      yaw: 0,
      hp: 100,
      alive: true,
      team: 'civ',
      state: 'walk',
      behavior: 'walk',
      brave: this.rng() > 0.7,
      armed: false,
      speed: 0,
      tx: 0,
      tz: 0,
      timer: 2,
      shootCd: 1,
      animLock: 0,
      down: 0,
      active: true,
      placed: false,
      dummy,
    };
    actor.model.traverse((obj) => {
      if (obj.isMesh) obj.castShadow = false;
    });
    actor.play('Idle');
    return npc;
  }

  spawnCast() {
    this.actor = createActor(this.assets.people.male);
    this.waveMark = makeWaveMark();
    this.actor.model.add(this.waveMark);
    this.saySprite = this.makeSayBubble();
    this.actor.model.add(this.saySprite);
    this.scene.add(this.actor.model);
    this.gun = this.assets.pistol.clone(true);
    this.gun.position.set(0.02, 0.04, 0.08);
    this.rifle = new THREE.Group();
    const rifleMat = new THREE.MeshStandardMaterial({ color: 0x24282e, metalness: 0.65, roughness: 0.38 });
    const rifleBody = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.07, 0.62), rifleMat);
    rifleBody.position.z = 0.16;
    this.rifle.add(rifleBody);
    const stock = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.1, 0.16), rifleMat);
    stock.position.set(0, -0.02, -0.12);
    this.rifle.add(stock);
    this.scene.add(this.gun, this.rifle);
    this.dressHero(this.actor);
    this.gun.visible = false;
    this.rifle.visible = false;

    this.makeVehicle('sedan', 4, 40, 0, { personal: true });
    this.makeVehicle('bike', -50, 22, 0.2, { personal: true });
    for (const [x, z, yaw] of [[0, 116, 0.4], [174, 58, 1.2], [-116, -58, 3.1], [250, 66, 0.2], [70, 58, 1.4]]) {
      this.makeVehicle('bike', x, z, yaw, { street: true });
    }
    this.makeVehicle('heli', -380, 239, Math.PI / 2, { personal: true });
    this.makeVehicle('plane', -510, -390, Math.PI / 2, { personal: true });
    this.spawnDressing();
    this.spawnCustoms();
    this.spawnContact();
    this.spawnWake();
  }

  spawnFleet() {
    if (this.fleetSpawned) return;
    this.fleetSpawned = true;
    this.makeVehicle('suv', -50, 36, Math.PI, { personal: true });
    this.makeVehicle('sport', -50, 48, Math.PI, { personal: true });
    this.makeVehicle('taxi', -66, 36, 0, { personal: true });
    this.makeVehicle('race', -66, 48, 0, { personal: true });
    this.makeVehicle('flame', -78, 62, Math.PI, { personal: true });
    this.makeVehicle('boat', -400, 280, 0.4, { personal: true });
    this.spawnOffshoreBoat();
    this.makeVehicle('police', 86, -36, Math.PI, { police: true });
    const lite = this.quality === 'low';
    const trafficN = lite ? 5 : 14;
    for (let i = 0; i < trafficN; i += 1) {
      const id = ['sedan', 'taxi', 'suv', 'sport'][i % 4];
      const car = this.makeVehicle(id, 0, 0, 0, { traffic: true });
      if (!car) continue;
      car.mesh.traverse((obj) => {
        if (obj.isMesh) obj.castShadow = false;
      });
      this.parkOnRoad(car);
    }
    for (let i = 0; i < (lite ? 3 : 8); i += 1) {
      const id = ['sedan', 'taxi', 'suv'][i % 3];
      const car = this.makeVehicle(id, 0, 0, 0, { parked: true });
      if (!car) continue;
      car.parked = true;
      car.mesh.traverse((obj) => {
        if (obj.isMesh) obj.castShadow = false;
      });
      this.parkOnRoad(car);
      if (i < LIVERIES.length) this.addRoofBanner(car, LIVERIES[i]);
      const seg = this.world.roads[car.seg % this.world.roads.length];
      const dx = seg.bx - seg.ax;
      const dz = seg.bz - seg.az;
      const len = Math.hypot(dx, dz) || 1;
      car.x += (-dz / len) * (seg.half + 1.6);
      car.z += (dx / len) * (seg.half + 1.6);
      car.yaw = Math.atan2(dx, dz);
    }

    this.applyFleetLook();
    this.raceAiCar = this.makeVehicle('race', 0, -400, 0, { ai: true });
    if (this.raceAiCar) {
      this.raceAiCar.mesh.visible = false;
      this.raceAiCar.mesh.traverse((obj) => {
        if (!obj.isMesh || !obj.material) return;
        const mat = obj.material.clone();
        mat.color = new THREE.Color(0x9fd4ff);
        obj.material = mat;
        obj.castShadow = false;
      });
    }
  }

  spawnDressing() {
    const coinGeo = new THREE.TorusGeometry(0.38, 0.12, 8, 14);
    const drops = [
      { id: 'ORNG', amt: 40 },
      { id: 'DOGE', amt: 25 },
      { id: 'SOL', amt: 0.2 },
      { id: 'ETH', amt: 0.01 },
      { id: 'BTC', amt: 0.0004 },
    ];
    this.world.roads.forEach((seg, i) => {
      if (i % 3 !== 0 || this.coins.length >= 16) return;
      const t = 0.35 + (i % 4) * 0.12;
      const drop = drops[this.coins.length % drops.length];
      const color = new THREE.Color(COINS.find((c) => c.id === drop.id).color);
      const mesh = new THREE.Mesh(
        coinGeo,
        new THREE.MeshStandardMaterial({ color, metalness: 0.7, roughness: 0.25, emissive: color, emissiveIntensity: 0.25 }),
      );
      mesh.rotation.x = Math.PI / 2;
      const coin = {
        id: `c${i}`,
        drop,
        mesh,
        x: seg.ax + (seg.bx - seg.ax) * t,
        z: seg.az + (seg.bz - seg.az) * t,
      };
      this.scene.add(mesh);
      this.coins.push(coin);
    });

    this.beacon = new THREE.Group();
    const glow = {
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
    };
    const shaft = new THREE.Mesh(
      new THREE.CylinderGeometry(0.55, 1.15, 16, 10, 1, true),
      new THREE.MeshBasicMaterial({ color: 0xffb15a, opacity: 0.42, ...glow }),
    );
    shaft.position.y = 8;
    const core = new THREE.Mesh(
      new THREE.CylinderGeometry(0.16, 0.28, 16, 8, 1, true),
      new THREE.MeshBasicMaterial({ color: 0xfff1c2, opacity: 0.7, ...glow }),
    );
    core.position.y = 8;
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(1.7, 0.09, 6, 20),
      new THREE.MeshBasicMaterial({ color: 0xffd15a, opacity: 0.85, transparent: true, depthWrite: false }),
    );
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.16;
    this.beacon.add(shaft, core, ring);
    this.beacon.visible = false;
    this.scene.add(this.beacon);
    this.buildChevrons();
    this.rings = GATES.map((gate) => {
      const mesh = new THREE.Mesh(
        new THREE.TorusGeometry(7, 0.25, 8, 24),
        new THREE.MeshStandardMaterial({ color: 0xff8a1e, emissive: 0xff6a00, emissiveIntensity: 0.8 }),
      );
      mesh.position.set(gate.x, gate.y, gate.z);
      mesh.visible = false;
      this.scene.add(mesh);
      return mesh;
    });
    this.bags = SPOTS.loot.map((spot) => {
      const mesh = new THREE.Mesh(
        new THREE.BoxGeometry(0.7, 0.45, 0.4),
        new THREE.MeshStandardMaterial({ color: 0xffb020, roughness: 0.5 }),
      );
      mesh.position.set(spot.x, 0.4, spot.z);
      mesh.visible = false;
      this.scene.add(mesh);
      return mesh;
    });
    this.caseMesh = new THREE.Mesh(
      new THREE.BoxGeometry(0.55, 0.28, 0.4),
      new THREE.MeshStandardMaterial({ color: 0x222833, metalness: 0.5, roughness: 0.35 }),
    );
    this.caseMesh.visible = false;
    this.scene.add(this.caseMesh);
    const vault = CHAPTERS.find((item) => item.id === 'story-vault');
    const vaultMat = new THREE.MeshStandardMaterial({ color: 0xd4af37, metalness: 0.65, roughness: 0.32, emissive: 0x6a4a10, emissiveIntensity: 0.35 });
    this.vaultDoor = new THREE.Mesh(new THREE.BoxGeometry(2.2, 2.6, 0.35), vaultMat);
    this.vaultDoor.position.set(vault.door.x, 1.3, vault.door.z);
    this.vaultDoor.visible = false;
    this.scene.add(this.vaultDoor);
    this.vaultBags = vault.bags.map((spot) => {
      const mesh = new THREE.Mesh(
        new THREE.BoxGeometry(0.7, 0.45, 0.4),
        new THREE.MeshStandardMaterial({ color: 0xffd56a, roughness: 0.45, emissive: 0xaa7710, emissiveIntensity: 0.25 }),
      );
      mesh.position.set(spot.x, 0.45, spot.z);
      mesh.visible = false;
      this.scene.add(mesh);
      return mesh;
    });
    this.buildRaidProps();
    this.buildCrate();
    this.buildLife();
    const sparkGeo = new THREE.SphereGeometry(0.12, 6, 6);
    const sparkMat = new THREE.MeshBasicMaterial({ color: 0xffc14a });
    for (let i = 0; i < 8; i += 1) {
      const mesh = new THREE.Mesh(sparkGeo, sparkMat);
      mesh.visible = false;
      this.scene.add(mesh);
      this.sparks.push({ mesh, life: 0 });
    }
  }

  parkOnRoad(vehicle) {
    const seg = this.world.roads[vehicle.seg % this.world.roads.length];
    vehicle.x = seg.ax + (seg.bx - seg.ax) * vehicle.segT;
    vehicle.z = seg.az + (seg.bz - seg.az) * vehicle.segT;
    vehicle.yaw = Math.atan2(seg.bx - seg.ax, seg.bz - seg.az);
  }

  placeWalker(npc, index) {
    const seg = this.world.roads[(index * 3) % this.world.roads.length];
    const t = 0.2 + this.rng() * 0.6;
    npc.x = seg.ax + (seg.bx - seg.ax) * t + 8;
    npc.z = seg.az + (seg.bz - seg.az) * t + (index % 2 ? 8 : -8);
    if (inWater(npc.x, npc.z) || this.world.blocked(npc.x, npc.z, 0.4, 'walk')) {
      npc.x = SPOTS.spawn.x + 6 + index;
      npc.z = SPOTS.spawn.z + 4;
    }
    npc.tx = npc.x + 12;
    npc.tz = npc.z;
  }

  loop = (now) => {
    requestAnimationFrame(this.loop);
    if (document.hidden) {
      this.last = now;
      return;
    }
    const raw = (now - this.last) / 1000 || 0;
    const wall = Math.min(0.05, raw);
    this.last = now;
    this.frameDt = wall;
    const step = this.mode === 'play' ? wall : 0;
    if (step) this.time += step;
    this.update(step, wall);
    this.renderFrame();
    this.fpsAccum = (this.fpsAccum || 0) + wall;
    this.fpsFrames = (this.fpsFrames || 0) + 1;
    if (this.fpsAccum > 0.4) {
      this.fps = Math.round(this.fpsFrames / this.fpsAccum);
      this.fpsAccum = 0;
      this.fpsFrames = 0;
      const clock = this.clockLabel();
      this.ui.setFps(`${this.fps} FPS · ${clock}`);
    }
    this.noteQuality(raw);
  };

  clockLabel() {
    const mins = Math.floor(this.tod * 24 * 60);
    const h = Math.floor(mins / 60);
    const m = mins % 60;
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
  }

  renderFrame() {
    if (this.useComposer) this.composer.render();
    else this.renderer.render(this.scene, this.camera);
  }

  async ensureWorldPeople() {
    if (this.peopleReady) return;
    if (!this.peopleLoad) {
      this.peopleLoad = loadExtraPeople(this.assets).catch((error) => {
        console.error(error);
      });
    }
    await this.peopleLoad;
    this.spawnCrowd();
    if (!this.storySpawned) {
      this.spawnStoryCast();
      this.storySpawned = true;
    }
    this.peopleReady = true;
  }

  spawnCrowd() {
    if (this.crowdSpawned) return;
    this.crowdSpawned = true;
    const lite = this.quality === 'low';
    const kinds = ['female', 'worker', 'male', 'suit', 'casual2', 'classy', 'suitf', 'male'];
    const behaviors = ['walk', 'jog', 'chat', 'idle'];
    const crowd = lite ? 5 : 18;
    for (let i = 0; i < crowd; i += 1) {
      const kind = this.assets.people[kinds[i % kinds.length]] ? kinds[i % kinds.length] : 'male';
      const npc = this.makeNpc(kind);
      npc.behavior = behaviors[i % behaviors.length];
      this.placeWalker(npc, i);
      if (i < 10) {
        const ang = (i / 10) * Math.PI * 2;
        npc.x = Math.cos(ang) * (6 + (i % 3) * 2);
        npc.z = 24 + Math.sin(ang) * (5 + (i % 2) * 3);
        npc.tx = npc.x + 6;
        npc.tz = npc.z + 4;
      } else if (i % 5 === 0) {
        npc.x = 96 + (i % 4) * 6;
        npc.z = 208;
        npc.behavior = 'idle';
      }
      dressPed(npc.actor, i, this.assets.clothMaps || {}, lite);
      if (lite) {
        npc.actor.model.traverse((obj) => {
          if (obj.isMesh) obj.castShadow = false;
        });
      }
      this.npcs.push(npc);
    }
    const copKind = this.assets.people.suit ? 'suit' : 'male';
    for (let i = 0; i < 4; i += 1) {
      const cop = this.makeNpc(copKind);
      cop.team = 'police';
      cop.armed = true;
      cop.hp = 80;
      cop.active = false;
      cop.actor.model.visible = false;
      this.npcs.push(cop);
      this.police.push(cop);
    }
  }

  update(dt, wall) {
    this.consumeKeys();
    if (this.mode === 'title') {
      this.camYaw += wall * 0.05;
      this.focusAt(SPOTS.spawn.x, 0, SPOTS.spawn.z);
    } else if (this.mode === 'play') {
      const ctrl = this.controls();
      if (this.downTimer > 0) {
        this.downTimer -= dt;
        if (this.downTimer <= 0) this.respawn();
      } else {
        this.updateRideOrPlayer(dt, ctrl);
        this.updateCombat(dt, ctrl);
      }
      this.updateTraffic(dt);
      this.tickFares(dt);
      this.updateNpcs(dt);
      this.updateWanted(dt);
      this.updateMission(dt);
      this.updateLife(dt);
      this.updateTurf(dt);
      this.updateShock(dt);
      this.tickLiq(dt);
      this.tickSeed(dt);
      this.tickRug(dt);
      this.tickHeist(dt);
      this.tickMoto(dt);
      this.tickMeme(dt);
      this.tickSalvage(dt);
      this.tickArb(dt);
      this.tickNye(dt);
      this.updateWake(dt);
      this.histTimer += dt;
      if (this.histTimer > 1.5) {
        this.histTimer = 0;
        noteHistory();
      }
      tickChain(this, dt);
      this.updateGps();
      this.updateCoins();
      this.updateRemotes(dt);
      this.tickGifts(dt);
      if (this.waveMark) this.waveMark.visible = this.time < (this.waveUntil || 0);
      if (this.saySprite) this.saySprite.visible = this.time < (this.shoutUntil || 0);
      this.poseTimer += dt;
      if (this.poseTimer > 0.12) {
        this.poseTimer = 0;
        this.sendPose();
      }
      this.cloudTimer += dt;
      if (this.cloudTimer > 20) {
        this.cloudTimer = 0;
        this.syncScore();
      }
      this.invuln = Math.max(0, this.invuln - dt);
      this.combatWantedCd = Math.max(0, this.combatWantedCd - dt);
      this.cooldown = Math.max(0, this.cooldown - dt);
      this.reload = Math.max(0, this.reload - dt);
      this.animLock = Math.max(0, this.animLock - dt);
      this.priceTimer += dt;
      if (this.priceTimer > 24) {
        this.priceTimer = 0;
        tickSimulated(this.rng);
        refreshPrices(this.rng).then(() => this.pushPrices());
      }
    }
    this.syncActors(dt);
    this.updateCamera(wall);
    this.updateTod(wall);
    const focus = this.focus();
    this.world.update(focus.x, focus.z, this.time);
    this.updateContact();
    this.updateSparks(wall);
    this.updateHud(dt);
    if (this.mode === 'play') this.paintFareLine();
    this.input.endFrame();
    this.fireLatch = false;
  }

  controls() {
    if (this.script && this.time < this.script.until) {
      return {
        axis: this.script.axis,
        fire: this.script.fire,
        boost: this.script.boost,
        descend: this.script.descend,
        jump: this.script.jump,
      };
    }
    return {
      axis: this.input.axis(),
      fire: this.input.fireHeld() || this.fireLatch,
      boost: this.input.boost(),
      descend: this.input.descend(),
      jump: this.input.jumpHeld(),
    };
  }

  consumeKeys() {
    if (!this.ready) return;
    if (this.input.pressed('Escape')) {
      if (this.mode === 'journal') {
        this.closeJournal();
        return;
      }
      if (this.ui.modalOpen()) this.closeModal();
      else if (this.ui.helpOpen()) this.ui.hideHelp();
      else if (this.mode === 'board') this.closeBoard();
      else if (this.mode === 'play') this.setMode('pause');
      else if (this.mode === 'pause') this.setMode('play');
    }
    if (this.input.pressed('KeyJ')) this.toggleJournal();
    if (this.mode === 'cutscene' && (this.input.pressed('Space') || this.input.pressed('KeyE') || this.input.clicked())) {
      this.advanceCutscene();
      return;
    }
    if (this.mode !== 'play') return;
    if (this.input.pressed('KeyT')) this.sendEmote();
    if (this.input.pressed('KeyY') || this.input.pad.shout) this.shout();
    if (this.input.pressed('KeyG') || this.input.pad.gift) this.tossGift();
    if (this.input.clicked() && this.heist?.phase !== 'crack') this.input.requestLock();
    if (this.input.pressed('KeyH')) this.ui.showHelp();
    if (this.input.pressed('Escape')) return;
    if (this.input.pressed('KeyP') || this.input.pad.pause) this.setMode('pause');
    if (this.input.pressed('KeyM') || this.input.pad.mission) this.openModal('missions');
    if (this.input.pressed('KeyE') || this.input.pad.interact) this.interact();
    if (this.input.pressed('KeyF') || this.input.pad.car) this.toggleVehicle();
    if (this.heist?.phase === 'crack' && this.heist.lock?.accepting) {
      if (this.input.pressed('Digit1')) this.tapHeistLock(0);
      if (this.input.pressed('Digit2')) this.tapHeistLock(1);
      if (this.input.pressed('Digit3')) this.tapHeistLock(2);
      if (this.input.pressed('Digit4')) this.tapHeistLock(3);
    } else {
      if (this.input.pressed('Digit1')) this.weapon = 'fist';
      if (this.input.pressed('Digit2')) this.weapon = 'pistol';
      if (this.input.pressed('Digit3')) this.weapon = 'rifle';
    }
    if (this.input.pressed('KeyR')) this.startReload();
    if (this.input.pressed('Space') && this.vehicle && this.vehicle.kind !== 'heli' && this.vehicle.kind !== 'plane') this.audio.horn();
  }

  updateRideOrPlayer(dt, ctrl) {
    if (this.race?.phase === 'count' && this.vehicle && this.race.grid) {
      const grid = this.race.grid;
      this.vehicle.speed = 0;
      this.vehicle.x = grid.x;
      this.vehicle.z = grid.z;
      this.vehicle.yaw = grid.yaw;
      this.vehicle.y = 0;
      ctrl = { ...ctrl, axis: { x: 0, y: 0 }, boost: false };
    }
    if (this.vehicle) {
      const riding = this.vehicle;
      this.updateVehicle(riding, dt, ctrl);
      if (this.vehicle !== riding) this.player.y = Math.max(this.player.y, 0.2);
    } else this.updatePlayer(dt, ctrl);
  }

  updatePlayer(dt, ctrl) {
    const moving = Math.hypot(ctrl.axis.x, ctrl.axis.y) > 0.08;
    const wish = moving ? (ctrl.boost ? 8.8 : 5.25) : 0;
    const rate = wish > this.player.glide ? 18 : 11;
    this.player.glide = THREE.MathUtils.damp(this.player.glide, wish, rate, dt);
    const yaw = this.camYaw;
    const sin = Math.sin(yaw);
    const cos = Math.cos(yaw);
    const mx = sin * ctrl.axis.y + cos * ctrl.axis.x;
    const mz = cos * ctrl.axis.y - sin * ctrl.axis.x;
    if (moving) {
      const face = Math.atan2(mx, mz);
      this.player.yaw += angNorm(face - this.player.yaw) * Math.min(1, dt * 16);
      this.player.pushX = mx;
      this.player.pushZ = mz;
    }
    const airborne = this.player.y > 0.08;
    const spd = airborne ? Math.max(this.player.glide, 4.2) : this.player.glide;
    const ix = moving ? mx : (this.player.pushX || 0);
    const iz = moving ? mz : (this.player.pushZ || 0);
    const nx = this.player.x + ix * spd * dt;
    const nz = this.player.z + iz * spd * dt;
    const next = this.world.slide(this.player.x, this.player.z, nx, nz, 0.38, 'walk');
    const blocked = Math.hypot(next.x - nx, next.z - nz) > 0.12;
    if (blocked && airborne && spd > 3) {
      this.player.x = nx;
      this.player.z = nz;
    } else {
      this.player.x = next.x;
      this.player.z = next.z;
    }
    if (ctrl.jump && this.player.y <= 0.04) {
      this.player.vy = blocked ? 8.2 : 7.5;
      this.actor?.play('Roll', { once: true, fade: 0.06 });
      this.animLock = 0.32;
    }
    this.player.vy -= 26 * dt;
    this.player.y = Math.max(0, this.player.y + this.player.vy * dt);
    if (this.player.y <= 0) this.player.vy = 0;
    const moved = Math.hypot(this.player.x - (this.player.prevX ?? this.player.x), this.player.z - (this.player.prevZ ?? this.player.z));
    this.player.prevX = this.player.x;
    this.player.prevZ = this.player.z;
    this.player.speed = dt > 0 ? moved / dt : 0;
  }

  updateVehicle(v, dt, ctrl) {
    if (v.kind === 'plane') this.updatePlane(v, dt, ctrl);
    else if (v.kind === 'heli') this.updateHeli(v, dt, ctrl);
    else if (this.updateGround(v, dt, ctrl)) return;
    this.player.x = v.x;
    this.player.z = v.z;
    this.player.y = v.y;
    this.player.speed = Math.abs(v.speed);
    this.player.yaw = v.yaw;
    if ((v.kind === 'car' || v.kind === 'bike') && Math.abs(v.speed) > 2) {
      this.driveBuf = (this.driveBuf || 0) + Math.abs(v.speed) * dt;
      if (this.driveBuf >= 100) {
        const meters = Math.floor(this.driveBuf);
        this.driveBuf -= meters;
        this.noteTrack('drive', meters);
      }
    }
  }

  updateGround(v, dt, ctrl) {
    const water = inWater(v.x, v.z);
    let accel = v.def.accel;
    let max = v.def.max;
    if (v.kind === 'boat') {
      if (!water) {
        accel *= 0.05;
        max = 2.4;
      }
    } else if (water) {
      accel *= 0.08;
      max = 3;
    }
    const tune = this.rideTune(v);
    accel *= tune.accel;
    max *= tune.max;
    if (ctrl.boost && v.kind !== 'boat') max *= tune.boost;
    const throttle = ctrl.axis.y;
    if (throttle > 0.05) v.speed += accel * throttle * dt;
    else if (throttle < -0.05) v.speed -= accel * 0.7 * dt;
    else v.speed *= Math.pow(0.5, dt);
    v.speed = clamp(v.speed, -max * 0.35, max);
    const steer = ctrl.axis.x * (v.kind === 'bike' ? 3.05 : 2.2);
    if (Math.abs(v.speed) > 0.4) v.yaw += steer * dt * clamp(v.speed, -10, 10) / 10;
    if (v.kind === 'bike') {
      const lean = -ctrl.axis.x * Math.min(1, Math.abs(v.speed) / 16) * 0.78;
      v.roll = THREE.MathUtils.damp(v.roll || 0, lean, 7, dt);
      const popping = throttle > 0.7 && ctrl.boost && v.speed > 7 && v.speed < 42;
      v.pitch = THREE.MathUtils.damp(v.pitch || 0, popping ? 0.62 : 0, 5, dt);
      if (Math.abs(v.roll) > 0.28) v.speed *= Math.pow(0.78, dt);
      if (v === this.vehicle && Math.abs(ctrl.axis.x) > 0.92 && Math.abs(v.speed) > 36) v.leanHot = (v.leanHot || 0) + dt;
      else v.leanHot = Math.max(0, (v.leanHot || 0) - dt * 1.6);
      if (v === this.vehicle && v.leanHot > 0.42) return this.wipeBike(v, '压弯太狠，人飞出去了');
      if (v === this.vehicle && v.pitch > 0.5 && v.speed > 40) return this.wipeBike(v, '头翘太高，摔了');
    } else {
      v.roll = 0;
      v.pitch = 0;
    }
    v.y = v.kind === 'boat' && water ? 0.18 + Math.sin(this.time * 2.2) * 0.05 : Math.max(0, v.pitch || 0) * 0.28;
    const hitSpeed = Math.abs(v.speed);
    const blocked = this.moveRide(v, dt, v.kind === 'boat' ? 'boat' : 'car');
    if (blocked && v.kind === 'bike' && v === this.vehicle && hitSpeed > 16) {
      return this.wipeBike(v, '撞上了，人飞出去了');
    }
    return false;
  }

  wipeBike(v, msg) {
    if (this.time < (this.wipeLock || 0)) return true;
    this.wipeLock = this.time + 1.1;
    v.speed *= 0.15;
    v.pitch = 0;
    v.roll = 0;
    v.leanHot = 0;
    v.y = 0;
    this.player.hp = Math.max(8, this.player.hp - 14);
    this.exitVehicle();
    this.player.y = 0.35;
    this.player.vy = 5.5;
    this.audio.fail();
    this.ui.toast(msg);
    return true;
  }

  updatePlane(v, dt, ctrl) {
    if (ctrl.boost) v.throttle = Math.min(1, v.throttle + dt * 0.4);
    if (ctrl.descend) v.throttle = Math.max(0, v.throttle - dt * 0.5);
    v.pitch = clamp(v.pitch + ctrl.axis.y * dt * 0.85, -0.75, 0.85);
    v.roll = clamp(v.roll + ctrl.axis.x * dt * 1.25, -1.05, 1.05);
    if (Math.abs(ctrl.axis.x) < 0.08) v.roll *= Math.pow(0.18, dt);
    if (Math.abs(ctrl.axis.y) < 0.08) v.pitch *= Math.pow(0.4, dt);
    v.yaw += -v.roll * dt * 0.85;
    const target = v.throttle * v.def.max;
    v.speed += (target - v.speed) * Math.min(1, dt * 0.4);
    const airborne = v.speed > 23 || v.y > 1.2;
    if (!airborne) {
      v.y = 0;
      v.vy = 0;
    } else {
      const climb = Math.max(0, v.speed - 21) * 0.24 + v.pitch * 18;
      v.y = Math.max(0, v.y + climb * dt);
    }
    this.moveRide(v, dt, v.y > 3 ? 'fly' : 'car');
  }

  updateHeli(v, dt, ctrl) {
    const up = ctrl.boost || this.input.horn() || (this.script && this.time < this.script.until && this.script.boost);
    if (up) v.collective = Math.min(1, v.collective + dt * 0.5);
    if (ctrl.descend) v.collective = Math.max(0, v.collective - dt * 0.55);
    const lift = (v.collective - 0.48) * 16;
    v.vy += (lift - v.vy) * Math.min(1, dt * 2.2);
    v.y += v.vy * dt;
    if (v.y < 0.35) {
      v.y = 0.35;
      v.vy = Math.max(0, v.vy);
    }
    v.yaw += ctrl.axis.x * dt * 1.35;
    v.pitch = THREE.MathUtils.lerp(v.pitch, -ctrl.axis.y * 0.4, Math.min(1, dt * 3));
    v.roll = THREE.MathUtils.lerp(v.roll, ctrl.axis.x * 0.28, Math.min(1, dt * 3));
    v.speed = ctrl.axis.y * 30;
    const nx = v.x + Math.sin(v.yaw) * v.speed * dt;
    const nz = v.z + Math.cos(v.yaw) * v.speed * dt;
    const mode = v.y > 4 ? 'fly' : 'walk';
    const next = this.world.slide(v.x, v.z, nx, nz, 1.4, mode);
    v.x = next.x;
    v.z = next.z;
  }

  moveRide(v, dt, mode) {
    const nx = v.x + Math.sin(v.yaw) * v.speed * dt;
    const nz = v.z + Math.cos(v.yaw) * v.speed * dt;
    const radius = v.kind === 'bike' ? 0.55 : v.kind === 'plane' ? 1.6 : 1.2;
    const next = this.world.slide(v.x, v.z, nx, nz, radius, mode);
    const step = Math.hypot(nx - v.x, nz - v.z);
    const missed = Math.hypot(next.x - nx, next.z - nz);
    const blocked = step > 0.35 && missed > step * 0.55;
    if (Math.abs(v.speed) > 3 && next.x === v.x && next.z === v.z) v.speed *= this.rideTune(v).bump;
    v.x = next.x;
    v.z = next.z;
    return blocked;
  }

  updateTraffic(dt) {
    const focus = this.focus();
    for (const v of this.vehicles) {
      if (!v.traffic || v === this.vehicle) continue;
      const seg = this.world.roads[v.seg % this.world.roads.length];
      if (!seg) continue;
      const dx = seg.bx - seg.ax;
      const dz = seg.bz - seg.az;
      const len = Math.hypot(dx, dz) || 1;
      const red = this.signalRed && this.signals?.some((light) => Math.hypot(light.x - v.x, light.z - v.z) < 12);
      v.speed = red ? 1.4 : 16;
      v.segT += v.dir * (v.speed * dt) / len;
      if (v.segT > 1 || v.segT < 0) {
        v.segT = clamp(v.segT, 0, 1);
        v.dir *= -1;
        if (this.rng() > 0.4) v.seg = (v.seg + 1 + Math.floor(this.rng() * 4)) % this.world.roads.length;
      }
      v.x = seg.ax + dx * v.segT;
      v.z = seg.az + dz * v.segT;
      v.yaw = Math.atan2(dx * v.dir, dz * v.dir);
      v.y = 0;
      if (Math.hypot(v.x - focus.x, v.z - focus.z) > 190) {
        v.seg = Math.floor(this.rng() * this.world.roads.length);
        v.segT = this.rng();
        this.parkOnRoad(v);
      }
    }
    if (this.wanted >= 2 && !this.freezePolice) {
      const car = this.vehicles.find((item) => item.police && item !== this.vehicle);
      if (car) {
        const dx = focus.x - car.x;
        const dz = focus.z - car.z;
        car.yaw = Math.atan2(dx, dz);
        car.speed = 16;
        this.moveRide(car, dt, 'car');
      }
    }
  }

  updateNpcs(dt) {
    const focus = this.focus();
    for (const npc of this.npcs) {
      if (npc.team === 'hail') {
        const dist = Math.hypot(npc.x - focus.x, npc.z - focus.z);
        npc.actor.model.visible = npc.alive && dist < (this.quality === 'low' ? 90 : 140);
        npc.actor.model.position.set(npc.x, 0, npc.z);
        npc.actor.model.rotation.y = npc.yaw;
        if (npc.actor.model.visible) npc.actor.mixer.update(dt);
        continue;
      }
      if (npc.shockRunner) {
        this.stepShockRunner(npc, dt);
        continue;
      }
      if (npc.team === 'story') {
        const d = Math.hypot(npc.x - focus.x, npc.z - focus.z);
        npc.actor.model.visible = d < (this.quality === 'low' ? 120 : 170);
        npc.actor.model.position.set(npc.x, 0, npc.z);
        npc.actor.model.rotation.y = npc.yaw;
        if (d < 72) npc.actor.mixer.update(dt);
        continue;
      }
      if (npc.team === 'police' && !npc.active) {
        npc.actor.model.visible = false;
        continue;
      }
      if (npc.team === 'guard' && this.mission?.id !== 'harbor') {
        npc.actor.model.visible = false;
        continue;
      }
      const gangWar = npc.team === 'gang' && npc.alive;
      const see = gangWar ? 160 : (this.quality === 'low' ? 52 : 120);
      const d = Math.hypot(npc.x - focus.x, npc.z - focus.z);
      npc.actor.model.visible = d < see;
      if (!npc.alive) {
        npc.down += dt;
        npc.animLock = 5;
        if (npc.down > 12 && npc.team === 'civ' && !npc.dummy) this.placeWalker(npc, Math.floor(this.rng() * 20));
        if (npc.down > 12 && npc.team === 'civ' && !npc.dummy) {
          npc.alive = true;
          npc.hp = 100;
          npc.state = 'walk';
          npc.down = 0;
          npc.animLock = 0;
        }
        continue;
      }
      if (d > (gangWar ? 150 : this.quality === 'low' ? 48 : 95)) continue;
      npc.animLock = Math.max(0, npc.animLock - dt);
      npc.shootCd = Math.max(0, npc.shootCd - dt);
      const hostile = npc.state === 'fight' || (npc.team !== 'civ' && d < 55);
      if (npc.state === 'flee') {
        npc.timer -= dt;
        const away = Math.atan2(npc.x - focus.x, npc.z - focus.z);
        this.stepNpc(npc, away, 5.2, dt);
        if (npc.timer <= 0) npc.state = 'walk';
      } else if (hostile && !this.freezePolice) {
        const toward = Math.atan2(focus.x - npc.x, focus.z - npc.z);
        npc.yaw = toward;
        const chase = npc.slow ? 2.5 : 4.4;
        if (d > 12 && npc.armed) this.stepNpc(npc, toward, chase, dt);
        else if (d > 2.1 && !npc.armed) this.stepNpc(npc, toward, 4.6, dt);
        else npc.speed = 0;
        if (npc.armed && d < 26 && npc.shootCd <= 0 && this.clearLos(npc.x, npc.z, focus.x, focus.z)) {
          npc.shootCd = npc.team === 'gang' ? (npc.slow ? 2.05 : 1.35) : 0.95;
          npc.actor.play('Shoot_OneHanded', { once: true, fade: 0.05 });
          npc.animLock = 0.35;
          this.spark(focus.x, 1.2, focus.z);
          if (this.invuln <= 0 && d < 28) {
            const bite = npc.team === 'police' ? 8 : npc.team === 'gang' ? 4 : 7;
            this.hurt(bite);
          }
        } else if (!npc.armed && d < 2.05 && npc.shootCd <= 0) {
          npc.shootCd = 0.7;
          npc.actor.play('Punch', { once: true, fade: 0.05 });
          npc.animLock = 0.4;
          if (this.invuln <= 0) this.hurt(12);
        }
      } else if (npc.state !== 'fight') {
        npc.timer -= dt;
        if (npc.behavior === 'idle' || npc.behavior === 'chat') {
          npc.speed = 0;
          if (npc.behavior === 'chat' && npc.animLock <= 0 && Math.floor(this.time + npc.x) % 7 === 0) {
            npc.actor.play('Wave', { once: true, fade: 0.08 });
            npc.animLock = 1.15;
          }
        } else {
          const pace = npc.behavior === 'jog' ? 3.6 : 2.35;
          const toward = Math.atan2(npc.tx - npc.x, npc.tz - npc.z);
          this.stepNpc(npc, toward, pace, dt);
          if (npc.timer <= 0 || Math.hypot(npc.tx - npc.x, npc.tz - npc.z) < 1.4) {
            npc.tx = npc.x + (this.rng() - 0.5) * 28;
            npc.tz = npc.z + (this.rng() - 0.5) * 28;
            npc.timer = 2.4 + this.rng() * 3.5;
          }
        }
        const heist = this.mission?.id === 'story-raid' && (this.mission.phase === 'loot' || this.mission.phase === 'run');
        if (npc.team === 'civ' && ((this.weapon !== 'fist' && d < 10 && this.rng() > 0.4) || (heist && d < 22))) {
          npc.state = 'flee';
          npc.timer = heist ? 2.5 : 4;
        }
      }
      if (npc.alive) locomotion(npc.actor, npc.speed, npc.animLock);
    }
  }

  stepNpc(npc, yaw, speed, dt) {
    npc.yaw = yaw;
    npc.speed = speed;
    const nx = npc.x + Math.sin(yaw) * speed * dt;
    const nz = npc.z + Math.cos(yaw) * speed * dt;
    const next = this.world.slide(npc.x, npc.z, nx, nz, 0.4, 'walk');
    npc.x = next.x;
    npc.z = next.z;
  }

  updateCombat(dt, ctrl) {
    if (!ctrl.fire || this.downTimer > 0) return;
    if (this.cooldown > 0 || this.reload > 0) return;
    const spec = WEAPONS[this.weapon];
    if (this.weapon !== 'fist') {
      const mag = this.ammo[this.weapon];
      if (mag.mag <= 0) {
        this.startReload();
        return;
      }
      mag.mag -= 1;
      this.actor.play('Shoot_OneHanded', { once: true, fade: 0.04 });
      this.animLock = 0.22;
      this.audio.shot(this.weapon);
      this.rayDamage(spec);
    } else {
      this.actor.play('Punch', { once: true, fade: 0.04 });
      this.animLock = 0.42;
      this.melee(spec);
    }
    this.cooldown = spec.cd;
  }

  rayDamage(spec) {
    this.camera.updateMatrixWorld();
    const origin = this.camera.position;
    const dir = this.shotDir || (this.shotDir = new THREE.Vector3());
    this.camera.getWorldDirection(dir);
    let best = null;
    let bestT = spec.range;
    for (const npc of this.npcs) {
      if (!npc.alive || !npc.actor.model.visible) continue;
      const ox = npc.x - origin.x;
      const oy = 1.05 - origin.y;
      const oz = npc.z - origin.z;
      const b = ox * dir.x + oy * dir.y + oz * dir.z;
      const c = ox * ox + oy * oy + oz * oz - 0.6 * 0.6;
      const h = b * b - c;
      if (h < 0) continue;
      const t = b - Math.sqrt(h);
      if (t > 0.6 && t < bestT) {
        bestT = t;
        best = npc;
      }
    }
    const hit = origin.clone().addScaledVector(dir, Math.min(bestT, 12));
    this.spark(hit.x, hit.y, hit.z);
    if (!best) return;
    if (!this.clearLos(origin.x, origin.z, best.x, best.z)) return;
    this.damageNpc(best, spec.dmg);
  }

  melee(spec) {
    const fx = Math.sin(this.player.yaw);
    const fz = Math.cos(this.player.yaw);
    let hit = false;
    for (const npc of this.npcs) {
      if (!npc.alive) continue;
      const dx = npc.x - this.player.x;
      const dz = npc.z - this.player.z;
      const dist = Math.hypot(dx, dz);
      if (dist > spec.range) continue;
      const dot = (dx * fx + dz * fz) / (dist || 1);
      if (dot < 0.2 && dist > 1.2) continue;
      this.damageNpc(npc, spec.dmg);
      this.spark(npc.x, 1.2, npc.z);
      hit = true;
    }
    if (hit) this.audio.shot('fist');
  }

  damageNpc(npc, amount) {
    npc.hp -= amount;
    this.spark(npc.x, 1.3, npc.z);
    const dead = npc.hp <= 0;
    if (npc.team === 'civ' || npc.team === 'guard') {
      if (this.combatWantedCd <= 0) {
        this.addWanted(dead ? 2 : 1, dead ? '有人倒下了' : '动手了');
        this.combatWantedCd = dead ? 1 : 2.2;
      }
    }
    if (dead) {
      npc.alive = false;
      npc.down = 0;
      npc.hp = 0;
      npc.actor.play('Death', { once: true, hold: true, fade: 0.05 });
      npc.animLock = 8;
      if (npc.team === 'police') this.player.armor = Math.min(100, this.player.armor + 15);
      return;
    }
    npc.actor.play('RecieveHit', { once: true, fade: 0.04 });
    npc.animLock = 0.35;
    if (npc.team === 'civ') {
      npc.state = npc.brave ? 'fight' : 'flee';
      npc.timer = 5;
      npc.armed = false;
    }
  }

  startReload() {
    if (this.weapon === 'fist' || this.reload > 0) return;
    const mag = this.ammo[this.weapon];
    const size = WEAPONS[this.weapon].mag;
    if (mag.mag >= size || mag.res <= 0) return;
    this.reload = this.weapon === 'rifle' ? 1.5 : 1.05;
    const need = size - mag.mag;
    const take = Math.min(need, mag.res);
    mag.mag += take;
    mag.res -= take;
    this.ui.toast(this.weapon === 'rifle' ? '步枪换弹' : '手枪换弹');
  }

  hurt(amount) {
    if (this.invuln > 0 || this.downTimer > 0 || this.player.hp <= 0) return;
    let left = amount;
    if (this.player.armor > 0) {
      const soak = Math.min(this.player.armor, left * 0.65);
      this.player.armor -= soak;
      left -= soak;
    }
    this.player.hp = Math.max(0, this.player.hp - left);
    this.ui.flashHurt();
    this.actor.play('RecieveHit', { once: true, fade: 0.04 });
    this.animLock = 0.25;
    if (this.player.hp <= 0) {
      this.player.hp = 0;
      this.downTimer = 1.15;
      this.actor.play('Death', { once: true, hold: true, fade: 0.05 });
      this.audio.fail();
      this.ui.toast('你倒下了');
    }
  }

  respawn() {
    const fine = Math.min(this.usd, Math.max(100, this.usd * 0.12));
    this.usd -= fine;
    this.walletSig = '';
    this.player.hp = 100;
    this.player.armor = Math.max(this.player.armor, 10);
    this.wanted = Math.max(0, this.wanted - 2);
    this.invuln = 2.5;
    this.downTimer = 0;
    this.ammo.pistol.mag = WEAPONS.pistol.mag;
    this.ammo.rifle.mag = WEAPONS.rifle.mag;
    if (this.vehicle) this.exitVehicle();
    if (this.fare || this.hail) this.clearFare('送到医院，这一单黄了');
    if (this.raid?.phase === 'fight') this.endRaid(false);
    else if (this.war) this.abortTurf('送到医院，地盘战中断');
    if (this.heist) this.failHeist('送到医院，抢劫失败');
    if (this.meme) this.failMeme('送到医院，喊单中断');
    if (this.salvage) this.failSalvage('送到医院，打捞中断');
    if (this.arb) this.failArb('送到医院，搬砖中断');
    if (this.nye) this.failNye('送到医院，跨年行情中断');
    this.teleport(SPOTS.hospital.x, SPOTS.hospital.z, 0);
    this.ensurePolice(true);
    const failed = this.mission && (['sec', 'rug', 'harbor'].includes(this.mission.id) || this.mission.id === 'story-vault' || this.mission.id === 'story-raid' || this.mission.id === 'story-bell' || this.mission.id === 'story-meme' || this.mission.id === 'story-arb' || this.mission.id === 'story-nye');
    if (failed) this.failMission('送到医院，任务失败');
    this.ui.toast(`橙子医院把你捞回来了，账单 ${fmtUsd(fine)}`);
    this.actor.play('Idle', { fade: 0.05 });
    this.animLock = 0;
  }

  clearLos(ax, az, bx, bz) {
    const steps = 7;
    for (let i = 1; i < steps; i += 1) {
      const t = i / steps;
      const x = ax + (bx - ax) * t;
      const z = az + (bz - az) * t;
      if (this.world.blocked(x, z, 0.2, 'walk')) return false;
    }
    return true;
  }

  spark(x, y, z) {
    const spark = this.sparks.find((item) => item.life <= 0) || this.sparks[0];
    spark.life = 0.16;
    spark.mesh.visible = true;
    spark.mesh.position.set(x, y, z);
  }

  updateSparks(dt) {
    for (const spark of this.sparks) {
      if (spark.life <= 0) continue;
      spark.life -= dt;
      spark.mesh.scale.setScalar(1 + (0.16 - spark.life) * 6);
      if (spark.life <= 0) spark.mesh.visible = false;
    }
  }

  updateWanted(dt) {
    this.ensurePolice(false);
    let nearest = Infinity;
    for (const cop of this.police) {
      if (!cop.active || !cop.alive) continue;
      nearest = Math.min(nearest, Math.hypot(cop.x - this.player.x, cop.z - this.player.z));
    }
    const need = this.ownedProps.size ? 3.5 : 6;
    if (this.wanted > 0 && nearest > 54) this.wantedTimer += dt;
    else this.wantedTimer = 0;
    if (this.wanted > 0 && this.wantedTimer >= need) {
      this.wanted -= 1;
      this.wantedTimer = 0;
      if (this.wanted === 0) {
        this.ui.toast('通缉解除');
        this.noteTrack('clear', 1);
      }
    }
    const speed = this.vehicle ? Math.abs(this.vehicle.speed) : this.player.speed;
    const airborne = this.vehicle && this.vehicle.y > 3;
    if (this.wanted > 0 && nearest < 2.7 && speed < 4 && !airborne) this.bustTimer += dt;
    else this.bustTimer = Math.max(0, this.bustTimer - dt);
    if (this.bustTimer > 1.55) this.bust();
    if (this.mission?.id === 'sec' && this.wanted === 0) this.completeMission();
  }

  ensurePolice(forcePlace) {
    const need = this.wanted === 0 ? 0 : Math.min(4, this.wanted);
    const focus = this.focus();
    this.police.forEach((cop, index) => {
      const active = index < need;
      if (!active) {
        cop.active = false;
        cop.placed = false;
        return;
      }
      cop.active = true;
      if (!cop.alive && cop.down > 5) cop.placed = false;
      const dist = Math.hypot(cop.x - focus.x, cop.z - focus.z);
      if (!cop.placed || forcePlace || (!this.freezePolice && dist > 110)) {
        const ang = this.rng() * Math.PI * 2;
        const distOut = 32 + this.rng() * 10;
        cop.x = focus.x + Math.cos(ang) * distOut;
        cop.z = focus.z + Math.sin(ang) * distOut;
        if (this.world.blocked(cop.x, cop.z, 0.4, 'walk') || inWater(cop.x, cop.z)) {
          cop.x = focus.x + 28;
          cop.z = focus.z;
        }
        cop.placed = true;
        cop.alive = true;
        cop.hp = 80;
        cop.down = 0;
      }
    });
  }

  bust() {
    this.bustTimer = 0;
    this.wanted = 0;
    const fine = Math.min(this.usd, Math.max(150, this.usd * 0.12));
    this.usd -= fine;
    this.walletSig = '';
    if (this.vehicle) this.exitVehicle();
    this.teleport(SPOTS.safehouse.x + 6, SPOTS.safehouse.z, 0);
    this.ensurePolice(true);
    const failed = this.mission && (this.mission.id === 'sec' || this.mission.id === 'rug' || this.mission.id === 'story-vault' || this.mission.id === 'story-raid' || this.mission.id === 'story-bell' || this.mission.id === 'story-meme' || this.mission.id === 'story-arb' || this.mission.id === 'story-nye');
    if (failed) this.failMission('被 SEC 约谈，任务失败');
    if (this.heist) this.failHeist('被 SEC 约谈，抢劫失败');
    if (this.meme) this.failMeme('被 SEC 约谈，喊单中断');
    if (this.salvage) this.failSalvage('被 SEC 约谈，打捞中断');
    if (this.arb) this.failArb('被 SEC 约谈，搬砖中断');
    if (this.nye) this.failNye('被 SEC 约谈，跨年行情中断');
    this.audio.fail();
    this.ui.toast(`约谈结束，罚款 ${fmtUsd(fine)}`);
  }

  addWanted(amount, reason) {
    const next = clamp(this.wanted + amount, 0, 5);
    if (next === this.wanted) return;
    this.wanted = next;
    this.wantedTimer = 0;
    this.ensurePolice(false);
    if (reason) this.ui.toast(`${reason} · ${this.wanted} 星`);
  }

  updateMission(dt) {
    this.syncVaultProps();
    this.syncRaidProps();
    const mission = this.mission;
    this.bags.forEach((bag, i) => {
      bag.visible = mission?.id === 'rug' && mission.phase === 'loot' && !mission.got[i];
      bag.rotation.y = this.time;
    });
    this.caseMesh.visible = mission?.id === 'cold' && mission.phase === 'pickup';
    if (this.caseMesh.visible) this.caseMesh.position.set(SPOTS.coldPickup.x, 0.4, SPOTS.coldPickup.z);
    this.rings.forEach((ring, i) => {
      ring.visible = mission?.id === 'sky' && mission.phase === 'gates' && i >= mission.gate;
      ring.rotation.y = this.time * 0.4;
    });
    if (this.bellRing && mission?.id !== 'story-bell') this.bellRing.visible = false;
    if (this.memeRing && mission?.id !== 'story-meme' && !this.meme) this.memeRing.visible = false;
    if (this.arbRing && mission?.id !== 'story-arb' && !this.arb) this.arbRing.visible = false;
    if (this.nyeRing && mission?.id !== 'story-nye' && !this.nye) this.nyeRing.visible = false;
    if (mission?.id && String(mission.id).startsWith('story-')) {
      this.updateStoryMission(mission, dt);
      return;
    }
    if (!mission) {
      if (this.war || this.raidFight()) return;
      this.beacon.visible = false;
      if (this.objectiveSig !== 'idle') {
        this.objectiveSig = 'idle';
        this.ui.setObjective('收集硬币，按 M 接任务。市中心有橙子交易所。');
      }
      return;
    }
    const here = this.focus();
    let target = null;
    let text = '';
    if (mission.id === 'cold') {
      mission.time -= dt;
      if (mission.time <= 0) {
        this.failMission('冷钱包专送超时');
        return;
      }
      if (mission.phase === 'pickup') {
        target = SPOTS.coldPickup;
        text = `冷钱包专送 · 去港口取货 · ${Math.ceil(mission.time)}s`;
        if (dist2(here.x, here.z, target.x, target.z) < target.r * target.r) {
          mission.phase = 'deliver';
          this.ui.toast('拿到冷钱包，送到海滩公寓');
        }
      } else {
        target = SPOTS.coldDrop;
        text = `冷钱包专送 · 送到海滩公寓 · ${Math.ceil(mission.time)}s`;
        if (dist2(here.x, here.z, target.x, target.z) < target.r * target.r) {
          this.completeMission();
          return;
        }
      }
    } else if (mission.id === 'sec') {
      text = `甩掉 SEC · 当前 ${this.wanted} 星，拉开距离直到归零`;
    } else if (mission.id === 'pump') {
      if (mission.phase === 'goto') {
        target = SPOTS.pump;
        text = '模因币拉盘 · 到海滩拉盘点按 E';
      } else if (mission.phase === 'sell') {
        mission.time -= dt;
        target = SPOTS.exchange;
        text = `拉盘中 · 到交易所卖掉至少 1000 ORNG · ${Math.ceil(mission.time)}s`;
        if (mission.time <= 0) {
          setOrngMult(0.22);
          mission.phase = 'dump';
          mission.time = 8;
          this.ui.toast('崩了。大橙子币正在归零');
          this.pushPrices();
        }
      } else if (mission.phase === 'dump') {
        mission.time -= dt;
        text = '已经崩盘。这次拉盘失败了';
        if (mission.time <= 0) this.failMission('拉盘窗口错过了');
      }
    } else if (mission.id === 'rug') {
      if (mission.phase === 'loot') {
        const left = mission.got.findIndex((flag) => !flag);
        target = SPOTS.loot[left];
        text = `Rug Pull · 抢走资金袋 ${mission.got.filter(Boolean).length}/3`;
        mission.got.forEach((flag, i) => {
          if (flag) return;
          const spot = SPOTS.loot[i];
          if (dist2(here.x, here.z, spot.x, spot.z) < 3.2 * 3.2) mission.got[i] = true;
        });
        if (mission.got.every(Boolean)) {
          mission.phase = 'escape';
          this.wanted = Math.max(this.wanted, 4);
          this.ensurePolice(true);
          this.ui.toast('袋子齐了，回安全屋');
        }
      } else {
        target = SPOTS.safehouse;
        text = 'Rug Pull · 逃回橙子安全屋';
        if (dist2(here.x, here.z, target.x, target.z) < target.r * target.r) {
          this.completeMission();
          return;
        }
      }
    } else if (mission.id === 'sky') {
      if (mission.phase === 'board') {
        target = SPOTS.airport;
        text = '航线投送 · 到机场登上轻航';
        if (this.vehicle?.kind === 'plane') {
          mission.phase = 'gates';
          mission.gate = 0;
          this.ui.toast('拉满油门，穿过三道橙环');
        }
      } else {
        const gate = GATES[mission.gate];
        target = gate;
        text = `航线投送 · 穿过橙环 ${mission.gate + 1}/3`;
        if (this.vehicle?.kind === 'plane' && here.y > 8) {
          const d = Math.hypot(here.x - gate.x, here.y - gate.y, here.z - gate.z);
          if (d < 16) {
            mission.gate += 1;
            this.ui.toast(`橙环 ${mission.gate}/3`);
            if (mission.gate >= GATES.length) {
              this.completeMission();
              return;
            }
          }
        }
      }
    } else if (mission.id === 'harbor') {
      if (mission.phase === 'go') {
        target = SPOTS.marina;
        text = '港口清场 · 前往码头';
        if (dist2(here.x, here.z, target.x, target.z) < target.r * target.r) {
          mission.phase = 'clear';
          this.spawnGuards();
          this.ui.toast('护卫在码头上');
        }
      } else if (mission.phase === 'clear') {
        const left = this.guards.filter((npc) => npc.alive).length;
        text = `港口清场 · 剩余护卫 ${left}`;
        if (left === 0 && this.guards.length) {
          mission.phase = 'lift';
          this.ui.toast('上去，把直升机拉高');
        }
      } else {
        target = SPOTS.marina;
        text = '港口清场 · 直升机拉到 12 米以上';
        if (this.vehicle?.kind === 'heli' && here.y > 12) {
          this.completeMission();
          return;
        }
      }
    }
    this.placeBeacon(target);
    if (text !== this.objectiveSig) {
      this.objectiveSig = text;
      this.ui.setObjective(text);
    }
  }

  spawnGuards() {
    this.guards.forEach((npc) => {
      npc.alive = false;
      npc.actor.model.visible = false;
    });
    this.guards = [];
    GUARD_SPOTS.forEach((spot) => {
      const npc = this.makeNpc('worker');
      npc.team = 'guard';
      npc.armed = true;
      npc.state = 'fight';
      npc.hp = 70;
      npc.x = spot.x;
      npc.z = spot.z;
      this.npcs.push(npc);
      this.guards.push(npc);
    });
  }

  updateCoins() {
    const here = this.focus();
    for (const coin of this.coins) {
      const got = this.collected.has(coin.id);
      coin.mesh.visible = !got;
      if (got) continue;
      coin.mesh.position.set(coin.x, 0.8 + Math.sin(this.time * 2 + coin.x) * 0.15, coin.z);
      coin.mesh.rotation.z = this.time;
      if (!this.vehicle && dist2(here.x, here.z, coin.x, coin.z) < 1.6 * 1.6) {
        this.collected.add(coin.id);
        this.bal[coin.drop.id] += coin.drop.amt;
        this.audio.coin();
        const meta = COINS.find((c) => c.id === coin.drop.id);
        this.ui.toast(`捡到 ${fmtNum(coin.drop.amt, meta.dec)} ${coin.drop.id}`);
        this.noteDaily('coins');
        this.noteTrack('coins', 1);
        this.rep += 2;
        this.walletSig = '';
      }
    }
  }

  syncActors(dt) {
    const step = this.mode === 'play' ? dt : 0;
    if (this.vehicle) {
      const car = this.vehicle.kind === 'car';
      const fit = car ? 0.36 : 1;
      this.actor.model.scale.setScalar(fit);
      this.actor.model.position.set(0, car ? 0.06 : this.vehicle.def.seat, car ? 0.18 : 0.05);
      this.actor.model.rotation.set(0, 0, 0);
      const seated = this.actor.current === 'SitDown' || this.actor.current === 'Idle' || this.actor.current === 'Death';
      if (this.animLock <= 0 && !seated) {
        this.actor.play(this.actor.actions.SitDown ? 'SitDown' : 'Idle', { once: true, hold: true });
      }
    } else {
      if (this.actor.model.parent !== this.scene) this.scene.add(this.actor.model);
      if (this.actor.model.scale.x !== 1) this.actor.model.scale.setScalar(1);
      this.actor.model.position.set(this.player.x, this.player.y, this.player.z);
      this.actor.model.rotation.set(0, this.player.yaw, 0);
      if (this.downTimer <= 0) locomotion(this.actor, this.player.speed, this.animLock);
    }
    this.gun.visible = !this.vehicle && this.weapon === 'pistol';
    this.rifle.visible = !this.vehicle && this.weapon === 'rifle';
    this.actor.mixer.update(step);
    if (!this.vehicle) poseLife(this.actor, this.player.speed, this.time);
    this.placeWeapon(this.weapon === 'rifle' ? this.rifle : this.gun);
    if (this.localTag) this.localTag.position.y = this.vehicle ? 3.15 : 2.62;
    const phone = this.phoneLayout();
    const nearMix = phone ? 34 : 72;
    const midMix = phone ? 52 : 96;
    this.animTick = (this.animTick || 0) + 1;
    for (const npc of this.npcs) {
      if (!npc.actor.model.visible) continue;
      npc.actor.model.position.set(npc.x, 0, npc.z);
      npc.actor.model.rotation.y = npc.yaw;
      const d = Math.hypot(npc.x - this.player.x, npc.z - this.player.z);
      if (npc.actor.gear) {
        const showGear = d < (phone ? 26 : 54);
        for (const gear of npc.actor.gear) gear.visible = showGear;
      }
      if (d < nearMix || (d < midMix && this.animTick % 2 === 0)) {
        npc.actor.mixer.update(step);
        if (d < nearMix && !phone) poseLife(npc.actor, npc.speed || 0, this.time + npc.x);
      }
    }
    const farDist = (TIER_CAPS[this.tier] || TIER_CAPS.low).cars;
    for (const v of this.vehicles) {
      if (v.ai && (this.race?.track?.solo || (this.race?.phase !== 'run' && this.race?.phase !== 'count'))) {
        v.mesh.visible = false;
        continue;
      }
      const far = Math.hypot(v.x - this.player.x, v.z - this.player.z) > farDist && v !== this.vehicle;
      v.mesh.visible = !far;
      if (far) continue;
      this.syncRide(v, step);
    }
  }

  spawnContact() {
    if (this.contact) return;
    const geo = new THREE.CircleGeometry(1, this.quality === 'low' ? 8 : 12);
    const mat = new THREE.MeshBasicMaterial({
      color: 0x120c14,
      transparent: true,
      opacity: 0.34,
      depthWrite: false,
    });
    this.contact = new THREE.InstancedMesh(geo, mat, 36);
    this.contactSpots = [];
    this.contact.count = 0;
    this.contact.frustumCulled = false;
    this.contact.renderOrder = 1;
    this.contact.castShadow = false;
    this.contact.receiveShadow = false;
    this.contactDummy = new THREE.Object3D();
    this.scene.add(this.contact);
  }

  updateContact() {
    if (!this.contact) return;
    const cap = this.quality === 'low' ? 8 : this.quality === 'mid' ? 16 : 36;
    const focus = this.focus();
    const spots = this.contactSpots || (this.contactSpots = []);
    spots.length = 0;
    const push = (x, z, scale) => {
      if (spots.length >= cap * 3) return;
      spots.push(x, z, scale);
    };
    if (this.vehicle) {
      if (this.vehicle.kind !== 'plane' && this.vehicle.kind !== 'heli' && this.vehicle.y < 2.2) {
        const bike = this.vehicle.kind === 'bike';
        const glow = this.vehicle.underglow?.visible;
        push(this.vehicle.x, this.vehicle.z, glow ? 0.62 : bike ? 0.72 : 1.15);
      }
    } else {
      push(this.player.x, this.player.z, 0.48);
    }
    for (const ride of this.vehicles) {
      if (spots.length >= cap * 3) break;
      if (ride === this.vehicle || !ride.mesh?.visible) continue;
      if (ride.kind === 'plane' || ride.kind === 'heli' || ride.kind === 'boat') continue;
      if (Math.hypot(ride.x - focus.x, ride.z - focus.z) > 34) continue;
      push(ride.x, ride.z, ride.underglow?.visible ? 0.58 : ride.kind === 'bike' ? 0.62 : 1);
    }
    for (const npc of this.npcs) {
      if (spots.length >= cap * 3) break;
      if (!npc.alive || !npc.actor?.model?.visible) continue;
      if (Math.hypot(npc.x - focus.x, npc.z - focus.z) > (this.quality === 'low' ? 18 : 28)) continue;
      push(npc.x, npc.z, 0.42);
    }
    const dummy = this.contactDummy;
    for (let i = 0; i < spots.length; i += 3) {
      dummy.position.set(spots[i], 0.05, spots[i + 1]);
      dummy.rotation.set(-Math.PI / 2, 0, 0);
      dummy.scale.set(spots[i + 2], spots[i + 2], 1);
      dummy.updateMatrix();
      this.contact.setMatrixAt(i / 3, dummy.matrix);
    }
    this.contact.count = spots.length / 3;
    this.contact.instanceMatrix.needsUpdate = true;
  }

  syncRide(v, dt) {
    v.mesh.position.set(v.x, v.y, v.z);
    v.mesh.rotation.order = 'YXZ';
    v.mesh.rotation.set(v.pitch || 0, v.yaw, v.roll || 0);
    if (v.cargo) v.cargo.visible = !!this.moto && v === this.vehicle;
    if (dt) spinParts(v, dt);
  }

  focus() {
    if (this.vehicle) return { x: this.vehicle.x, y: this.vehicle.y, z: this.vehicle.z };
    return { x: this.player.x, y: this.player.y, z: this.player.z };
  }

  focusAt(x, y, z) {
    this.player.x = x;
    this.player.y = y;
    this.player.z = z;
  }

  updateCamera(wall) {
    const look = this.input.consumeLook();
    const phone = this.layoutMode === 'port' || this.layoutMode === 'land';
    if (this.mode === 'play') {
      this.camYaw -= look.x * 0.0022;
      this.camPitch = clamp(this.camPitch - look.y * 0.0016, phone ? -0.55 : -0.35, phone ? 0.85 : 1.05);
      const minDist = this.layoutMode === 'port' ? 8.5 : this.layoutMode === 'land' ? 7.4 : 2.8;
      this.camDist = clamp(this.camDist + look.wheel * 0.55, minDist, 18);
    }
    const focus = this.focus();
    if (phone && Math.abs(look.x) + Math.abs(look.y) > 2) this.lookHold = 0.6;
    else if (this.lookHold) this.lookHold = Math.max(0, this.lookHold - wall);
    if (this.vehicle && this.mode === 'play') {
      const groundRide = this.vehicle.kind === 'car' || this.vehicle.kind === 'bike';
      const rate = phone && groundRide && !(this.lookHold > 0) ? 7 : 2.4;
      this.camYaw += angNorm(this.vehicle.yaw - this.camYaw) * Math.min(1, wall * rate);
    }
    if (!this.lookSmooth) this.lookSmooth = new THREE.Vector3(focus.x, focus.y, focus.z);
    const ease = 1 - Math.exp(-9 * Math.max(0.001, wall));
    this.lookSmooth.x += (focus.x - this.lookSmooth.x) * ease;
    this.lookSmooth.y += (focus.y - this.lookSmooth.y) * ease;
    this.lookSmooth.z += (focus.z - this.lookSmooth.z) * ease;
    let dist = this.camDist + Math.min(phone ? 1.6 : 3.2, Math.abs(this.player.speed) * 0.16);
    if (this.vehicle?.kind === 'plane') dist = Math.max(dist, 14);
    else if (this.vehicle?.kind === 'heli') dist = Math.max(dist, 11);
    else if (this.vehicle) dist = Math.max(dist, phone ? 9.2 : 8);
    const cp = Math.cos(this.camPitch);
    const sp = Math.sin(this.camPitch);
    const fx = this.lookSmooth.x;
    const fy = this.lookSmooth.y;
    const fz = this.lookSmooth.z;
    let cx = fx - Math.sin(this.camYaw) * cp * dist;
    let cz = fz - Math.cos(this.camYaw) * cp * dist;
    let cy = fy + (phone ? 2.05 : 1.6) - sp * dist;
    const floorY = phone ? 1.8 : 0.45;
    if (cy < floorY) cy = floorY;
    this.camera.position.set(cx, cy, cz);
    const lookH = phone ? 1.45 : 1.35;
    this.camera.lookAt(fx, fy + lookH, fz);
    if (phone) {
      this.fill.color.set(0xfff1dc);
      this.fill.intensity = 1.2;
      this.fill.position.set(cx + 1.6, cy + 1.1, cz + 1.4);
      this.fill.target.position.set(focus.x, focus.y + 1.3, focus.z);
    } else {
      this.fill.color.set(0xfff4e4);
      this.fill.intensity = 0.72;
      this.fill.position.set(cx + 2.2, cy + 1.4, cz + 1.2);
      this.fill.target.position.set(fx, fy + 1.45, fz);
    }
    this.sky.position.copy(this.camera.position);
  }

  updateTod(wall) {
    if (this.mode === 'play') this.tod = (this.tod + wall * 0.004) % 1;
    const elev = Math.sin(this.tod * Math.PI);
    const az = this.tod * Math.PI * 2;
    const day = clamp(elev, 0, 1);
    const focus = this.focus();
    const phone = this.layoutMode === 'port' || this.layoutMode === 'land';
    const night = 1 - day;
    this.sun.intensity = 0.08 + day * (phone ? 2.5 : 3.15);
    this.sun.color.set(day > 0.25 ? 0xfff1d4 : 0x9eb6ff);
    this.hemi.intensity = (0.16 + day * 0.7) * (phone ? 1.55 : 1);
    this.hemi.color.set(day > 0.2 ? 0xb7dcff : 0x1a2040);
    this.hemi.groundColor.set(day > 0.2 ? 0xc4a574 : 0x1a120c);
    this.scene.environmentIntensity = 0.18 + day * 0.9;
    const spec = TIER_CAPS[this.tier] || TIER_CAPS.low;
    this.renderer.toneMappingExposure = spec.exposure + night * (phone ? 0.1 : 0.08);
    this.sun.position.set(focus.x + Math.cos(az) * 80, 12 + Math.max(0.2, elev) * 90, focus.z + Math.sin(az) * 40);
    this.sun.target.position.set(focus.x, 0, focus.z);
    this.sun.shadow.camera.updateProjectionMatrix();
    const dusk = elev > 0.16 && elev < 0.4;
    const horizon = (this.skyHorizon || (this.skyHorizon = new THREE.Color())).setHSL(
      dusk ? 0.05 : (day > 0.18 ? 0.08 : 0.68),
      dusk ? 0.82 : (day > 0.18 ? 0.48 : 0.48),
      dusk ? 0.5 : 0.04 + day * 0.5,
    );
    const top = (this.skyTop || (this.skyTop = new THREE.Color())).setHSL(night > 0.7 ? 0.68 : 0.54, night > 0.7 ? 0.58 : 0.66, 0.025 + day * 0.46);
    this.sky.material.uniforms.uTop.value.copy(top);
    this.sky.material.uniforms.uHorizon.value.copy(horizon);
    this.sky.material.uniforms.uSun.value.set(Math.cos(az), Math.max(0.02, elev), Math.sin(az) * 0.55);
    this.scene.fog.color.copy(horizon);
    this.scene.fog.density = spec.fog + night * (this.tier === 'low' ? 0.0007 : 0.0012);
    const duskAmt = clamp(1 - Math.abs(elev - 0.28) / 0.2, 0, 1);
    this.world?.setAtmosphere?.({
      night,
      dusk: duskAmt,
      sun: this.sky.material.uniforms.uSun.value,
      horizon,
      neon: spec.neon,
    });
    setCarLamps(night);
    this.syncUnderglow(night);
  }

  updateHud(dt) {
    const sig = `${this.usd.toFixed(0)}|${COINS.map((c) => (this.bal[c.id] || 0).toFixed(4)).join(',')}|${getOrngMult()}|${this.chain?.jobs || 0}`;
    if (sig !== this.walletSig) {
      this.walletSig = sig;
      this.ui.setWallet({ usd: this.usd, bal: this.bal, net: this.netWorth() });
    }
    if (this.wanted !== this.starSig) {
      this.starSig = this.wanted;
      this.ui.setStars(this.wanted);
    }
    const weapon = WEAPONS[this.weapon];
    const ammo = this.weapon === 'fist' ? '近战' : `${this.ammo[this.weapon].mag}/${this.ammo[this.weapon].res}`;
    this.ui.setVitals(this.player.hp, this.player.armor, `${weapon.name} ${ammo}`);
    this.ui.setCrosshair(this.mode === 'play' && this.weapon !== 'fist');
    const prompt = this.mode === 'play' ? this.currentPrompt() : '';
    if (prompt !== this.promptSig) {
      this.promptSig = prompt;
      this.ui.setPrompt(prompt);
    }
    const speed = this.vehicle ? Math.abs(this.vehicle.speed) : 0;
    const extra = this.vehicle?.kind === 'plane' || this.vehicle?.kind === 'heli' ? ` · ${Math.round(this.vehicle.y)} m` : '';
    this.ui.setSpeed(this.vehicle ? `${Math.round(speed * 3.6)} km/h${extra}` : '');
    this.miniAt = (this.miniAt || 0) + dt;
    if (!this.phoneLayout() || this.miniAt >= 0.12) {
      this.miniAt = 0;
      this.drawMinimap();
    }
    this.headlineTimer += dt;
    if (this.headlineTimer > 14) {
      this.headlineTimer = 0;
      this.ui.setHeadline();
    }
    this.audio.setSiren(this.mode === 'play' ? this.wanted : 0);
    this.audio.setEngine(this.mode === 'play' && this.vehicle ? Math.abs(this.vehicle.speed) : 0);
    const bed = this.mode !== 'play' ? 'off' : this.vehicle?.kind === 'car' || this.vehicle?.kind === 'bike' ? 'car' : 'foot';
    this.audio.setBed(bed);
  }

  currentPrompt() {
    const bits = [];
    if (!this.vehicle) {
      const car = this.nearestVehicle();
      if (car) bits.push(`按 F 进入${car.def.name}`);
    } else if (this.vehicle.y > 3) bits.push('按住 Shift / Ctrl 控制高度，降落后再按 F');
    else bits.push('按 F 下车');
    if (this.vehicle?.kind === 'plane') bits.push('Shift 油门，W/S 俯仰，A/D 滚转');
    if (this.vehicle?.kind === 'heli') bits.push('Shift 或空格上升，Ctrl 下降');
    if (this.vehicle?.kind === 'boat' && !inWater(this.vehicle.x, this.vehicle.z)) bits.push('快艇离开水面几乎不动');
    if (this.vehicle?.kind === 'bike') bits.push('按住 Shift 或奔跑翘头，弯压太狠会摔');
    const here = this.nearestSpot();
    if (here) bits.push(here.prompt);
    const customsLine = this.customsPrompt();
    if (customsLine) bits.push(customsLine);
    if (!this.race) {
      const focus = this.focus();
      const meet = ACTIVITIES.find((job) => job.kind === 'race' && dist2(focus.x, focus.z, job.x, job.z) < ((this.phoneLayout() && job.rPhone) || job.r) ** 2);
      if (meet) {
        const best = this.raceBest?.[meet.track] || 0;
        const extra = best
          ? ` · 最佳 ${formatRaceTime(best)}`
          : (meet.track === 'chain' ? ' · 计时一圈，只跟自己比' : '');
        bits.push(`${this.phoneLayout() ? '按互动发车' : '按 E 或互动键发车'} · ${meet.name}${extra}`);
      }
      const photo = ACTIVITIES.find((job) => job.kind === 'photo' && dist2(focus.x, focus.z, job.x, job.z) < job.r * job.r);
      if (photo) bits.push('按 E 拍一张街景');
      const liqDesk = ACTIVITIES.find((job) => job.kind === 'liq' && dist2(focus.x, focus.z, job.x, job.z) < job.r * job.r);
      if (liqDesk && !this.liq) bits.push('按 E 接爆仓追缴');
      const seedDesk = ACTIVITIES.find((job) => job.kind === 'seed' && dist2(focus.x, focus.z, job.x, job.z) < job.r * job.r);
      if (seedDesk && !this.seed) bits.push('按 E 接种子押运');
      const rugDesk = ACTIVITIES.find((job) => job.kind === 'rug' && dist2(focus.x, focus.z, job.x, job.z) < job.r * job.r);
      if (rugDesk && !this.rug) bits.push('按 E 接跑路出海');
      const motoDesk = ACTIVITIES.find((job) => job.kind === 'moto' && dist2(focus.x, focus.z, job.x, job.z) < ((this.phoneLayout() && job.rPhone) || job.r) ** 2);
      if (motoDesk && !this.moto) bits.push('按 E 接空投快递 · 要骑链轮摩托');
      const memeDesk = ACTIVITIES.find((job) => job.kind === 'meme' && dist2(focus.x, focus.z, job.x, job.z) < ((this.phoneLayout() && job.rPhone) || job.r) ** 2);
      if (memeDesk && !this.meme) bits.push('按 E 接午夜喊单');
      const salvageDesk = ACTIVITIES.find((job) => job.kind === 'salvage' && dist2(focus.x, focus.z, job.x, job.z) < ((this.phoneLayout() && job.rPhone) || job.r) ** 2);
      if (salvageDesk && !this.salvage) {
        const best = this.salvageBest ? ` · 最佳 ${formatRaceTime(this.salvageBest)}` : '';
        bits.push(`${this.phoneLayout() ? '按互动接公海空投打捞' : '按 E 接公海空投打捞'}${best}`);
      }
      const arbDesk = ACTIVITIES.find((job) => job.kind === 'arb' && dist2(focus.x, focus.z, job.x, job.z) < ((this.phoneLayout() && job.rPhone) || job.r) ** 2);
      if (arbDesk && !this.arb) {
        const lit = this.storyChapter >= 13 ? ' · 已解锁' : '';
        bits.push(`${this.phoneLayout() ? '按互动接跨所闪贷搬砖' : '按 E 接跨所闪贷搬砖'}${lit}`);
      }
      const nyeDesk = ACTIVITIES.find((job) => job.kind === 'nye' && dist2(focus.x, focus.z, job.x, job.z) < ((this.phoneLayout() && job.rPhone) || job.r) ** 2);
      if (nyeDesk && !this.nye) {
        const lit = this.storyChapter >= 14 ? ' · 已解锁' : '';
        bits.push(`${this.phoneLayout() ? '按互动接跨年行情' : '按 E 接跨年行情'}${lit}`);
      }
    }
    if (!this.war && !this.raid && !this.race && !this.mission) {
      const focus = this.focus();
      const turf = flagHere(focus.x, focus.z);
      if (turf) {
        const owner = this.ownsTurf(turf.id) ? '橙焰帮' : gangOf(turf.gang).name;
        const verb = this.ownsTurf(turf.id) ? '已是你的地盘' : `按 E 向${owner}宣战`;
        bits.push(`${verb} · ${turf.name}`);
      }
    }
    if (this.mission?.id === 'pump' && this.mission.phase === 'goto') {
      const d = dist2(this.player.x, this.player.z, SPOTS.pump.x, SPOTS.pump.z);
      if (d < SPOTS.pump.r * SPOTS.pump.r) bits.push('按 E 启动拉盘');
    }
    const shockPrompt = this.shockPrompt();
    if (shockPrompt) bits.push(shockPrompt);
    const chainLine = chainPrompt(this);
    if (chainLine) bits.push(chainLine);
    const fareLine = this.farePrompt();
    if (fareLine) bits.push(fareLine);
    const liqLine = this.liqPrompt();
    if (liqLine) bits.push(liqLine);
    const seedLine = this.seedPrompt();
    if (seedLine) bits.push(seedLine);
    const rugLine = this.rugPrompt();
    if (rugLine) bits.push(rugLine);
    if (this.mission?.id === 'story-raid') {
      if (this.mission.phase === 'gear' && this.vehicle) bits.push('先下车拿切割器');
      if (this.mission.phase === 'wheel') bits.push('按 F 上黄色 SUV');
      if ((this.mission.phase === 'drive' || this.mission.phase === 'in') && this.vehicle) bits.push('到了按 F 下车');
      if (this.mission.phase === 'run' && this.wanted > 0) bits.push('星星没灭，先开远一点');
    }
    return bits.join('  ·  ');
  }

  nearestSpot() {
    const spots = [
      { ...SPOTS.kiosk, prompt: '按 E 任务终端' },
      { ...SPOTS.dealer, prompt: '按 E 车行' },
      { ...SPOTS.safehouse, prompt: '按 E 在安全屋存档' },
      { ...PROPS[0], r: 5, prompt: '按 E 看海滩公寓' },
      { ...PROPS[1], r: 5, prompt: '按 E 看霓虹阁楼' },
    ];
    let best = null;
    let bestD = Infinity;
    const here = this.focus();
    for (const spot of spots) {
      const d = dist2(here.x, here.z, spot.x, spot.z);
      const r = spot.r || 4.5;
      if (d < r * r && d < bestD) {
        best = spot;
        bestD = d;
      }
    }
    return best;
  }

  nearestVehicle() {
    let best = null;
    let bestD = Infinity;
    const here = this.focus();
    for (const v of this.vehicles) {
      if (v === this.vehicle || v.ai || v.liqRun || v.convoy || v.rugRun) continue;
      if (v.heistRun && this.heist?.phase !== 'run') continue;
      const reach = v.kind === 'plane' || v.kind === 'heli'
        ? 9
        : v.offshore
          ? (this.phoneLayout() ? 16 : 13)
          : v.kind === 'boat'
            ? (this.phoneLayout() ? 11 : 8)
            : 4.8;
      const d = Math.hypot(v.x - here.x, v.z - here.z);
      if (d < reach && d < bestD) {
        best = v;
        bestD = d;
      }
    }
    return best;
  }

  interact() {
    if (this.mode === 'cutscene') {
      this.advanceCutscene();
      return;
    }
    if (this.tryStoryTalk()) return;
    if (this.storyInteract()) return;
    if (this.tryFare()) return;
    if (this.trySeed()) return;
    if (this.tryLiq()) return;
    if (this.tryRug()) return;
    if ((this.shock?.kind === 'pin' || this.shock?.kind === 'crash') && this.tryShock()) return;
    if (chainInteract(this)) return;
    if (this.tryShock()) return;
    if (this.tryActivity()) return;
    if (this.tryCustoms()) return;
    if (this.trySalvage()) return;
    if (this.tryTurf()) return;
    if (!this.mission && this.guideStep < GUIDE.length && GUIDE[this.guideStep].until === 'interact') {
      this.guideStep += 1;
      this.rep += 40;
      this.audio.success();
      this.ui.toast('教程完成。按 M 接任务，或按 E 做路边的活。');
    }
    if (this.mission?.id === 'pump' && this.mission.phase === 'goto') {
      const d = dist2(this.player.x, this.player.z, SPOTS.pump.x, SPOTS.pump.z);
      if (d < SPOTS.pump.r * SPOTS.pump.r) {
        this.mission.phase = 'sell';
        this.mission.time = 22;
        setOrngMult(7);
        this.pushPrices();
        this.audio.success();
        this.ui.toast('拉盘开始！22 秒内把 ORNG 卖掉');
        return;
      }
    }
    const spot = this.nearestSpot();
    if (!spot) return;
    if (spot.x === SPOTS.exchange.x && spot.z === SPOTS.exchange.z) {
      this.openModal('exchange');
      return;
    }
    if (spot.x === SPOTS.kiosk.x && spot.z === SPOTS.kiosk.z) {
      this.openModal('missions');
      return;
    }
    if (spot.x === SPOTS.dealer.x && spot.z === SPOTS.dealer.z) {
      this.openModal('dealer');
      return;
    }
    if (spot.x === SPOTS.safehouse.x && spot.z === SPOTS.safehouse.z) {
      this.save();
      this.ui.toast('安全屋已存档');
      return;
    }
    const prop = PROPS.find((item) => item.x === spot.x && item.z === spot.z);
    if (prop) {
      this.mode = 'modal';
      this.input.exitLock();
      this.ui.openShop({
        title: prop.name,
        usd: this.usd,
        bal: this.bal,
        prices: getPrices(),
        items: [{ ...prop, owned: this.ownedProps.has(prop.id) }],
      });
    }
  }

  toggleVehicle() {
    if (this.vehicle) {
      if (this.vehicle.y > 2.5) {
        this.ui.toast('先降落再下车');
        return;
      }
      this.exitVehicle();
      return;
    }
    const car = this.nearestVehicle();
    if (!car) return;
    const owned = car.personal && this.ownedCars.has(car.id);
    if (!car.streetBike && !owned && !car.hotwired) {
      const waived = (this.mission?.id === 'sky' && car.kind === 'plane')
        || (this.mission?.id === 'harbor' && car.kind === 'heli')
        || (this.mission?.id === 'story-hack' && (car.kind === 'heli' || car.kind === 'plane'))
        || (this.mission?.id === 'story-end' && (car.kind === 'heli' || car.kind === 'plane'));
      if (!waived && !car.offshore) this.addWanted(1, `征用${car.def.name}`);
      car.hotwired = true;
    }
    if (car.traffic) {
      car.traffic = false;
      this.makeVehicle(['sedan', 'taxi', 'suv'][Math.floor(this.rng() * 3)], 0, 0, 0, { traffic: true });
    }
    this.vehicle = car;
    car.mesh.add(this.actor.model);
    this.actor.play('SitDown', { once: true, hold: true, fade: 0.1 });
    this.camYaw = car.yaw;
    this.audio.resume();
  }

  exitVehicle() {
    const car = this.vehicle;
    if (!car) return;
    const side = car.yaw + Math.PI / 2;
    let x = car.x + Math.sin(side) * 2.4;
    let z = car.z + Math.cos(side) * 2.4;
    if (this.world.blocked(x, z, 0.4, 'walk')) {
      x = car.x - Math.sin(side) * 2.4;
      z = car.z - Math.cos(side) * 2.4;
    }
    if (car.kind === 'boat' && (inWater(x, z) || this.world.blocked(x, z, 0.4, 'walk'))) {
      const land = this.boatLanding(car);
      x = land.x;
      z = land.z;
    }
    this.scene.add(this.actor.model);
    this.actor.model.scale.setScalar(1);
    this.player.x = x;
    this.player.z = z;
    this.player.y = 0;
    this.player.vy = 0;
    this.player.yaw = car.yaw;
    car.speed = 0;
    this.vehicle = null;
    this.actor.play('Idle', { fade: 0.1 });
    if (this.race) this.abortRace('下车了，这场作废');
  }

  addRoofBanner(car, text) {
    if (car.banner) {
      car.banner.material?.map?.dispose();
      car.banner.material?.dispose();
      car.banner.geometry?.dispose();
      car.banner.removeFromParent();
      car.banner = null;
    }
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 64;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#14080f';
    ctx.fillRect(0, 0, 256, 64);
    ctx.fillStyle = '#ff8a1e';
    ctx.fillRect(0, 0, 256, 6);
    ctx.fillStyle = '#fff6ea';
    ctx.font = '700 36px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, 128, 36);
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    const board = new THREE.Mesh(
      new THREE.PlaneGeometry(1.7, 0.42),
      new THREE.MeshBasicMaterial({ map: tex, transparent: true }),
    );
    board.position.set(0, 1.85, 0);
    board.rotation.y = Math.PI;
    car.mesh.add(board);
    car.banner = board;
  }

  teleport(x, z, y = null) {
    if (this.vehicle) {
      this.vehicle.x = x;
      this.vehicle.z = z;
      if (y != null) this.vehicle.y = y;
    this.player.x = x;
    this.player.z = z;
    this.player.y = this.vehicle.y;
    this.player.vy = 0;
    this.lookSmooth?.set(x, this.player.y, z);
    return;
  }
  this.player.x = x;
  this.player.z = z;
  this.player.vy = 0;
  if (y != null) this.player.y = y;
  this.lookSmooth?.set(x, this.player.y, z);
  }

  trade(id, side, amount) {
    const coin = COINS.find((c) => c.id === id);
    if (!coin || !Number.isFinite(amount) || amount <= 0) {
      this.ui.toast('数量不对');
      return;
    }
    this.bal = fillBal(this.bal);
    const price = getPrices()[id];
    const fee = venueById(this.venueId).fee || 0;
    if (side === 'buy') {
      const cost = amount * price * (1 + fee);
      if (this.usd + 1e-6 < cost) {
        this.ui.toast('现金不够');
        return;
      }
      this.usd -= cost;
      this.bal[id] += amount;
      nudgeCoin(id, 1 + tradeImpact(cost));
      this.ui.toast(`买入 ${fmtNum(amount, coin.dec)} ${id}`);
    } else {
      const qty = Math.min(amount, this.bal[id]);
      if (qty <= 0) {
        this.ui.toast('没有仓位');
        return;
      }
      const payout = qty * price * (1 - fee);
      this.bal[id] -= qty;
      this.usd += payout;
      nudgeCoin(id, 1 - tradeImpact(payout));
      this.ui.toast(`卖出 ${fmtNum(qty, coin.dec)} ${id}，到账 ${fmtUsd(payout)}`);
      if (this.mission?.id === 'pump' && this.mission.phase === 'sell' && id === 'ORNG' && qty >= 1000) {
        this.audio.buy();
        this.noteTrack('trade', 1);
        this.completeMission();
        return;
      }
    }
    this.audio.buy();
    this.noteTrack('trade', 1);
    this.walletSig = '';
    this.save();
    this.refreshExchange();
  }

  buy(id, payWith) {
    const car = VEHICLES.find((item) => item.id === id && !item.unsold);
    const prop = PROPS.find((item) => item.id === id);
    const item = car || prop;
    if (!item) return;
    if ((car && this.ownedCars.has(id)) || (prop && this.ownedProps.has(id))) return;
    const price = item.price;
    if (price <= 0) {
      this.ownedCars.add(id);
      return;
    }
    if (payWith === 'USD') {
      if (this.usd < price) {
        this.ui.toast('现金不够');
        return;
      }
      this.usd -= price;
    } else {
      const cost = price / getPrices()[payWith];
      if (this.bal[payWith] + 1e-9 < cost) {
        this.ui.toast('币不够');
        return;
      }
      this.bal[payWith] -= cost;
    }
    if (car) this.ownedCars.add(id);
    if (prop) this.ownedProps.add(id);
    this.applyFleetLook();
    this.audio.success();
    this.ui.toast(`已买入 ${item.name}`);
    this.walletSig = '';
    this.save();
    this.closeModal();
  }

  rideTune(v) {
    if (!v || v !== this.vehicle) return { max: 1, accel: 1, boost: 1.06, bump: 0.55 };
    return tuneOf(this.customs);
  }

  customsReach() {
    return this.phoneLayout() ? CUSTOMS.rPhone : CUSTOMS.r;
  }

  nearCustoms() {
    const here = this.focus();
    const reach = this.customsReach();
    return dist2(here.x, here.z, CUSTOMS.x, CUSTOMS.z) <= reach * reach;
  }

  customsPrompt() {
    if (!this.nearCustoms()) return '';
    return this.layoutMode === 'port' || this.layoutMode === 'land' ? '按互动进链上改装车库' : '按 E 进链上改装车库';
  }

  tryCustoms() {
    if (!this.nearCustoms()) return false;
    this.openCustoms();
    return true;
  }

  openCustoms() {
    this.mode = 'modal';
    this.modalKind = 'customs';
    this.input.exitLock();
    this.ui.openCustoms(this.customsModel());
  }

  customsModel() {
    const data = readCustoms(this.customs);
    return {
      usd: this.usd,
      paint: data.paint,
      glow: data.glow,
      engine: data.engine,
      nitro: data.nitro,
      armor: data.armor,
      paints: PAINTS.map((item) => ({ ...item, owned: data.paints.includes(item.id), on: data.paint === item.id })),
      glows: GLOWS.map((item) => ({ ...item, owned: data.glows.includes(item.id), on: data.glow === item.id })),
      upgrades: UPGRADES.map((item) => ({
        ...item,
        level: data[item.id] || 0,
        next: (data[item.id] || 0) >= 2 ? 0 : item.steps[data[item.id] || 0],
      })),
    };
  }

  buyCustoms(kind, id) {
    const data = readCustoms(this.customs);
    if (kind === 'paint') {
      const item = paintById(id);
      if (!data.paints.includes(item.id)) {
        if (this.usd < item.price) {
          this.ui.toast('现金不够喷这层漆');
          return;
        }
        this.usd -= item.price;
        data.paints.push(item.id);
      }
      data.paint = item.id;
      this.customs = data;
      this.applyFleetLook();
      this.noteTrack('tune', 1);
      this.ui.toast(item.id === 'stock' ? '漆回到原厂。街上又老实了' : `喷好了 ${item.name}`);
    } else if (kind === 'glow') {
      const item = glowById(id);
      if (item.id && !data.glows.includes(item.id)) {
        if (this.usd < item.price) {
          this.ui.toast('现金不够装这圈灯');
          return;
        }
        this.usd -= item.price;
        data.glows.push(item.id);
      }
      data.glow = item.id;
      this.customs = data;
      this.applyFleetLook();
      this.noteTrack('tune', 1);
      if (item.id) this.noteTrack('glow', 1);
      this.ui.toast(item.id ? `底盘灯换成 ${item.name}` : '底盘灯关了');
    } else if (kind === 'upgrade') {
      const item = UPGRADES.find((row) => row.id === id);
      if (!item) return;
      const level = data[item.id] || 0;
      if (level >= 2) {
        this.ui.toast(`${item.name}已经顶满`);
        return;
      }
      const price = item.steps[level];
      if (this.usd < price) {
        this.ui.toast('现金不够升级');
        return;
      }
      this.usd -= price;
      data[item.id] = level + 1;
      this.customs = data;
      this.noteTrack('tune', 1);
      this.ui.toast(`${item.name}升到 ${level + 1} 档`);
    } else {
      return;
    }
    this.audio.success();
    this.walletSig = '';
    this.save();
    if (this.modalKind === 'customs') this.ui.openCustoms(this.customsModel());
  }

  applyFleetLook() {
    const night = 1 - clamp(Math.sin((this.tod || 0.56) * Math.PI), 0, 1);
    for (const car of this.vehicles || []) {
      if (!car.personal || car.ai) continue;
      applyRideLook(car, this.customs, night);
    }
  }

  syncUnderglow(night) {
    for (const car of this.vehicles || []) {
      if (!car.underglow) continue;
      const on = car.underglow.visible;
      car.underglow.material.opacity = on ? 0.28 + night * 0.5 : 0;
    }
  }

  spawnCustoms() {
    if (this.customsBay) return;
    const group = new THREE.Group();
    group.position.set(CUSTOMS.x, 0, CUSTOMS.z);
    const pad = new THREE.Mesh(
      new THREE.BoxGeometry(8.4, 0.08, 10.2),
      new THREE.MeshStandardMaterial({ color: 0x1a1424, roughness: 0.42, metalness: 0.28 }),
    );
    pad.position.y = 0.04;
    pad.receiveShadow = true;
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(4.4, 0.08, 8, 28),
      new THREE.MeshStandardMaterial({ color: 0x3df0ff, emissive: 0x3df0ff, emissiveIntensity: 1.4, roughness: 0.28 }),
    );
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.1;
    const postMat = new THREE.MeshStandardMaterial({ color: 0x22262c, roughness: 0.46, metalness: 0.4 });
    const postL = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 3.4, 6), postMat);
    const postR = postL.clone();
    postL.position.set(-2.6, 1.7, -3.6);
    postR.position.set(2.6, 1.7, -3.6);
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 192;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#120814';
    ctx.fillRect(0, 0, 512, 192);
    ctx.fillStyle = '#3df0ff';
    ctx.fillRect(0, 0, 512, 10);
    ctx.fillStyle = '#fff6ea';
    ctx.font = '700 54px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('链上改装', 256, 88);
    ctx.fillStyle = '#ffb15e';
    ctx.font = '28px sans-serif';
    ctx.fillText('VICE CHAIN CUSTOMS', 256, 140);
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    const sign = new THREE.Mesh(
      new THREE.PlaneGeometry(5.6, 2.1),
      new THREE.MeshStandardMaterial({
        map: tex,
        emissiveMap: tex,
        emissive: 0xffffff,
        emissiveIntensity: 0.85,
        roughness: 0.35,
      }),
    );
    sign.position.set(0, 3.15, -3.6);
    group.add(pad, ring, postL, postR, sign);
    this.scene.add(group);
    this.customsBay = group;
  }

  acceptMission(id) {
    if (this.mission) {
      this.ui.toast('先完成或放弃当前任务');
      return;
    }
    if (this.war || this.raidFight()) {
      this.ui.toast('先把地盘战打完');
      return;
    }
    if (this.done.has(id)) {
      /* 可以重做已经完成的单 */
    }
    if (id === 'cold') this.mission = { id, phase: 'pickup', time: 110 };
    if (id === 'sec') {
      this.mission = { id, phase: 'escape' };
      this.wanted = Math.max(this.wanted, 3);
      this.ensurePolice(true);
    }
    if (id === 'pump') {
      if (this.bal.ORNG < 4000) {
        this.bal.ORNG = 4000;
        this.ui.toast('空投 4000 ORNG，拿去拉盘');
      }
      this.mission = { id, phase: 'goto', time: 0 };
    }
    if (id === 'rug') {
      this.mission = { id, phase: 'loot', got: [false, false, false] };
      this.wanted = Math.max(this.wanted, 2);
      this.ensurePolice(true);
    }
    if (id === 'sky') this.mission = { id, phase: 'board', gate: 0 };
    if (id === 'harbor') this.mission = { id, phase: 'go' };
    if (!this.mission) return;
    this.objectiveSig = '';
    this.ui.toast(`已接受：${missionName(id)}`);
    this.audio.buy();
    this.closeModal();
    this.save();
  }

  abandonMission() {
    if (!this.mission) return;
    if (this.mission.id === 'pump') setOrngMult(1);
    if (this.mission.id === 'harbor') {
      for (const npc of this.guards) npc.alive = false;
    }
    const chapter = CHAPTERS.find((item) => item.id === this.mission.id);
    this.ui.toast(`已放弃 ${chapter?.title || missionName(this.mission.id)}`);
    this.mission = null;
    this.objectiveSig = '';
    this.pushPrices();
    this.closeModal();
    this.save();
  }

  completeMission() {
    const mission = this.mission;
    if (!mission) return;
    if (String(mission.id).startsWith('story-')) {
      const chapter = CHAPTERS.find((item) => item.id === mission.id);
      if (chapter) this.finishStory(chapter);
      return;
    }
    if (mission.id === 'cold') this.bal.ETH += 0.2;
    if (mission.id === 'sec') {
      this.bal.SOL += 3;
      this.usd += 2000;
    }
    if (mission.id === 'pump') {
      this.usd += 3000;
      setOrngMult(1);
    }
    if (mission.id === 'rug') this.bal.BTC += 0.015;
    if (mission.id === 'sky') this.bal.BTC += 0.02;
    if (mission.id === 'harbor') this.bal.SOL += 5;
    this.done.add(mission.id);
    this.mission = null;
    this.objectiveSig = '';
    this.walletSig = '';
    this.audio.success();
    this.ui.toast(`任务完成：${missionName(mission.id)}`);
    if (this.done.size >= MISSIONS.length) this.ui.toast('六单都做完了。海边的霓虹还亮着。');
    this.pushPrices();
    if (this.ui.modalOpen()) this.closeModal();
    this.save();
  }

  failMission(reason) {
    const raid = this.mission?.id === 'story-raid';
    if (this.mission?.id === 'pump' || this.mission?.id === 'story-nye') setOrngMult(1);
    if (this.mission?.id === 'harbor') {
      for (const npc of this.guards) npc.alive = false;
    }
    this.mission = null;
    this.objectiveSig = '';
    if (this.bellRing) this.bellRing.visible = false;
    if (this.memeRing) this.memeRing.visible = false;
    if (this.arbRing) this.arbRing.visible = false;
    if (this.nyeRing) this.nyeRing.visible = false;
    if (this.crate && this.shock?.kind !== 'drop') this.crate.visible = false;
    this.audio.fail();
    this.ui.toast(reason);
    if (raid) this.ui.toast('零日还在西码头。再去找他，可以从头再来');
    this.pushPrices();
    this.save();
  }

  refreshExchange() {
    if (this.mode === 'modal' && this.modalKind === 'exchange') this.ui.openExchange(this.marketModel());
  }

  openModal(kind) {
    this.mode = 'modal';
    this.modalKind = kind;
    this.input.exitLock();
    if (kind === 'exchange') this.ui.openExchange(this.marketModel());
    if (kind === 'kol') this.ui.openKol({});
    if (kind === 'missions') {
      this.ui.openMissions({
        active: this.mission?.id || '',
        activeName: this.mission ? (CHAPTERS.find((item) => item.id === this.mission.id)?.title || missionName(this.mission.id)) : '',
        done: [...this.done],
      });
    }
    if (kind === 'dealer') {
      this.ui.openShop({
        title: '车行',
        usd: this.usd,
        bal: this.bal,
        prices: getPrices(),
        items: VEHICLES.filter((item) => !item.unsold).map((item) => ({
          ...item,
          owned: this.ownedCars.has(item.id),
        })),
      });
    }
  }

  closeModal() {
    this.ui.closeModal();
    this.modalKind = '';
    if (this.mode === 'modal') this.setMode('play');
  }

  marketModel() {
    const prices = getPrices();
    const perp = this.chain?.perp;
    return {
      prices,
      bal: { ...fillBal(this.bal) },
      cold: { ...(this.chain?.cold || {}) },
      usd: this.usd,
      source: getPriceSource(),
      venue: venueById(this.venueId),
      tab: this.exTab || 'spot',
      coin: this.exCoin || 'ORNG',
      amount: this.exAmount || '1',
      margin: this.exMargin || '400',
      perp: perp ? { ...perp, pnl: perpPnl(perp, prices[perp.coin]) } : null,
    };
  }

  pushPrices() {
    const shock = this.shock ? { kind: this.shock.kind, coin: this.shock.coin, label: this.shock.ticker } : null;
    this.ui.setTicker(getPrices(), getPriceSource(), getOrngMult() >= 3, shock);
    this.walletSig = '';
  }

  setMode(mode) {
    if (!this.ready && mode !== 'boot') return;
    this.mode = mode;
    if (mode === 'play') {
      this.ui.hidePause();
      this.ui.closeModal();
      this.ui.setPlayVisible(true);
      this.audio.resume();
      this.ensureWorldPeople();
    } else if (mode === 'pause') {
      this.input.exitLock();
      const net = this.netWorth();
      const held = this.turf?.owned.size || 0;
      this.ui.showPause(`${this.displayName()} · 现金 ${fmtUsd(this.usd)} · 净值 ${fmtUsd(net)} · 声望 ${this.rep} · 地盘 ${held} · 故事 ${Math.min(this.storyChapter + 1, CHAPTERS.length)}/${CHAPTERS.length}`);
    } else if (mode === 'title') {
      this.input.exitLock();
      this.ui.showTitle();
      this.vehicle = null;
      this.race = null;
      this.ui.setRace('');
      if (this.raceAiCar) this.raceAiCar.mesh.visible = false;
      this.abortTurf('');
      this.endShock('quiet');
      this.leavePresence();
    }
  }

  async newGame() {
    if (!this.ready) return;
    if (this.session && this.profile) this.asGuest = false;
    if (loadSave(this.saveUserId()) && !this.confirmNew) {
      this.confirmNew = true;
      this.ui.toast('再点一次新游戏，将覆盖存档');
      return;
    }
    this.confirmNew = false;
    await this.ensureWorldPeople();
    this.resetProgress();
    if (this.vehicle) this.exitVehicle();
    this.teleport(SPOTS.spawn.x, SPOTS.spawn.z, 0);
    this.objectiveSig = '';
    this.walletSig = '';
    this.setMode('play');
    this.ui.toast('跟着橙色光柱。Shift 冲刺，空格跳跃，F 上车。');
    this.refreshIdentity();
    this.joinPresence();
    this.save();
  }

  async continueGame() {
    if (this.session && this.profile) this.asGuest = false;
    await this.ensureWorldPeople();
    const data = loadSave(this.saveUserId());
    if (!data && !(this.session && !this.asGuest && this.scoreFloor)) {
      this.ui.toast('没有存档');
      return;
    }
    if (data) this.applySave(data);
    else this.resetProgress();
    this.applyCloudFloor();
    this.setMode('play');
    this.refreshIdentity();
    this.joinPresence();
    this.ui.toast(this.session && !this.asGuest ? '已接上云端进度' : '继续本地进度');
  }

  applySave(data) {
    this.usd = data.usd;
    this.bal = fillBal(data.bal);
    this.chain = readChain(data.chain);
    this.clearFare('');
    this.fare = readFare(data.fare);
    this.fareClock = this.fare ? 8 : 14;
    this.fareOut = 0;
    this.lastFareId = this.fare?.id || '';
    this.ownedCars = new Set(data.ownedCars || ['sedan']);
    this.ownedProps = new Set(data.ownedProps || []);
    this.done = new Set(data.done || []);
    this.collected = new Set(data.collected || []);
    this.wanted = data.wanted || 0;
    this.mission = data.mission || null;
    this.rep = data.rep || 0;
    this.guideStep = data.guideStep ?? (data.done?.length ? GUIDE.length : 0);
    this.finishedJobs = new Set(data.finishedJobs || []);
    this.storyChapter = data.storyChapter || 0;
    this.daily = data.daily || null;
    this.raceBest = readRaceBests(data.raceBest);
    this.salvageBest = readSalvageBest(data.salvageBest);
    this.endSalvage('quiet');
    this.arbRuns = readArbRuns(data.arbRuns);
    this.heistRuns = readHeistRuns(data.heistRuns);
    this.nyeRuns = readNyeRuns(data.nyeRuns);
    this.endArb('quiet');
    this.endNye('quiet');
    this.heist = null;
    this.hideHeistLock();
    this.showHeistScout(false);
    if (this.heistCar) {
      this.heistCar.mesh.visible = false;
      this.heistCar.speed = 0;
    }
    this.turf = readTurf(data.turf);
    this.shocks = readShocks(data.shocks);
    this.customs = readCustoms(data.customs);
    this.applyFleetLook();
    this.endShock('quiet');
    this.endLiq('quiet');
    this.endSeed('quiet');
    this.endRug('quiet');
    this.war = null;
    this.raid = null;
    this.raidClock = 110;
    this.turfPay = 0;
    this.abortTurf('');
    this.refreshFlags();
    this.race = null;
    this.progress = restoreProgress(data);
    this.progress.stats.heists = Math.max(this.progress.stats.heists || 0, this.heistRuns || 0);
    this.legacyAchievements = !Object.prototype.hasOwnProperty.call(data, 'achievements');
    this.player.hp = data.hp ?? 100;
    this.player.armor = data.armor ?? 0;
    this.weapon = data.weapon || 'fist';
    if (data.ammo) this.ammo = data.ammo;
    setOrngMult(data.orngMult || 1);
    if (this.vehicle) this.exitVehicle();
    this.teleport(data.player?.x ?? SPOTS.spawn.x, data.player?.z ?? SPOTS.spawn.z, 0);
    if (data.player?.camYaw != null) this.camYaw = data.player.camYaw;
    this.objectiveSig = '';
    this.walletSig = '';
    this.ensurePolice(true);
    this.pushPrices();
    if (this.legacyAchievements) this.legacyAchievements = false;
    this.noteTrack(null, 0, { turfHeld: this.turf.owned.size });
  }

  save() {
    if (!this.ready || this.mode === 'boot') return;
    const here = this.focus();
    writeSave({
      v: 2,
      usd: this.usd,
      bal: this.bal,
      ownedCars: [...this.ownedCars],
      ownedProps: [...this.ownedProps],
      done: [...this.done],
      collected: [...this.collected],
      wanted: this.wanted,
      mission: this.mission ? structuredClone(this.mission) : null,
      rep: this.rep,
      guideStep: this.guideStep,
      finishedJobs: [...this.finishedJobs],
      storyChapter: this.storyChapter,
      daily: this.daily,
      raceBest: this.raceBest || {},
      salvageBest: this.salvageBest || 0,
      arbRuns: this.arbRuns || 0,
      heistRuns: this.heistRuns || 0,
      nyeRuns: this.nyeRuns || 0,
      turf: {
        owned: [...(this.turf?.owned || [])],
        taken: this.turf?.taken || 0,
        defended: this.turf?.defended || 0,
        boost: { ...(this.turf?.boost || {}) },
        weak: { ...(this.turf?.weak || {}) },
      },
      shocks: {
        claimed: this.shocks?.claimed || 0,
        crashes: this.shocks?.crashes || 0,
        pumps: this.shocks?.pumps || 0,
      },
      customs: readCustoms(this.customs),
      quests: this.progress?.quests || null,
      achievements: this.progress?.achievements || [],
      stats: this.progress?.stats || null,
      chain: chainSave(this.chain),
      fare: this.fare?.phase === 'drop'
        ? { id: this.fare.id, fromX: this.fare.fromX, fromZ: this.fare.fromZ }
        : null,
      orngMult: getOrngMult(),
      hp: this.player.hp,
      armor: this.player.armor,
      weapon: this.weapon,
      ammo: this.ammo,
      player: { x: here.x, z: here.z, camYaw: this.camYaw, camPitch: this.camPitch },
    }, this.saveUserId());
    this.ui.setContinueEnabled(true);
    this.syncScore();
  }

  spawnDummy(dist) {
    let npc = this.npcs.find((item) => item.dummy);
    if (!npc) {
      npc = this.makeNpc('worker', true);
      npc.dummy = true;
      this.npcs.push(npc);
    }
    const here = this.focus();
    const yaw = this.vehicle ? this.vehicle.yaw : this.camYaw;
    if (!this.vehicle) this.player.yaw = yaw;
    npc.x = here.x + Math.sin(yaw) * dist;
    npc.z = here.z + Math.cos(yaw) * dist;
    npc.hp = 48;
    npc.alive = true;
    npc.state = 'idle';
    npc.team = 'civ';
    npc.armed = false;
    npc.down = 0;
    npc.animLock = 0;
    npc.actor.model.visible = true;
    npc.actor.play('Idle', { fade: 0.05 });
    return npc;
  }

  dressHero(actor) {
    const cloth = new THREE.MeshStandardMaterial({ color: 0xff6a14, roughness: 0.8, metalness: 0.03 });
    const bag = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.26, 0.14), cloth);
    bag.castShadow = true;
    bag.position.set(0, 1.18, -0.2);
    actor.model.add(bag);
    const chain = new THREE.Mesh(
      new THREE.TorusGeometry(0.09, 0.012, 6, 14),
      new THREE.MeshStandardMaterial({ color: 0xffd56a, metalness: 0.85, roughness: 0.22 }),
    );
    chain.rotation.x = Math.PI / 2;
    chain.position.set(0, 1.4, 0.1);
    actor.model.add(chain);
    dressHeroLook(actor);
    this.localTag = makeNameTag(this.displayName(), '#ff6a14');
    actor.model.add(this.localTag);
  }

  placeWeapon(mesh) {
    const hand = this.actor?.hand;
    if (!mesh || !hand) return;
    hand.updateWorldMatrix(true, false);
    if (!this.weaponPos) {
      this.weaponPos = new THREE.Vector3();
      this.weaponQuat = new THREE.Quaternion();
      this.weaponOff = new THREE.Vector3();
    }
    hand.getWorldPosition(this.weaponPos);
    hand.getWorldQuaternion(this.weaponQuat);
    this.weaponOff.set(0.02, 0.03, 0.08).applyQuaternion(this.weaponQuat);
    mesh.position.copy(this.weaponPos).add(this.weaponOff);
    mesh.quaternion.copy(this.weaponQuat);
    mesh.scale.set(1, 1, 1);
  }

  buildLife() {
    this.signals = [
      [8, 8],
      [66, 8],
      [-50, 8],
      [8, 66],
    ].map(([x, z]) => {
      const pole = new THREE.Mesh(
        new THREE.BoxGeometry(0.18, 3.4, 0.18),
        new THREE.MeshStandardMaterial({ color: 0x2a2a2a, roughness: 0.8 }),
      );
      const lamp = new THREE.Mesh(
        new THREE.BoxGeometry(0.42, 0.42, 0.42),
        new THREE.MeshStandardMaterial({ color: 0x39ff7a, emissive: 0x1ecf5a, emissiveIntensity: 0.9 }),
      );
      pole.position.set(x, 1.7, z);
      lamp.position.set(x, 3.45, z);
      this.scene.add(pole, lamp);
      return { x, z, lamp };
    });
    const birdGeo = new THREE.ConeGeometry(0.18, 0.55, 4);
    birdGeo.rotateX(Math.PI / 2);
    this.birds = new THREE.InstancedMesh(
      birdGeo,
      new THREE.MeshBasicMaterial({ color: 0xf7f3ea }),
      8,
    );
    this.birds.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.scene.add(this.birds);
    this.birdDummy = new THREE.Object3D();
    this.routeCount = 0;
    this.routePoints = null;
    this.jobMarks = ACTIVITIES.map((job) => {
      const raceMark = job.kind === 'race';
      const chainMark = job.track === 'chain';
      const zeroMark = job.track === 'zero';
      const liqRaceMark = job.track === 'liqrace';
      const gasMark = job.track === 'gas';
      const heistMark = job.kind === 'heist';
      const motoMark = job.kind === 'moto';
      const memeMark = job.kind === 'meme';
      const salvageMark = job.kind === 'salvage';
      const arbMark = job.kind === 'arb';
      const nyeMark = job.kind === 'nye';
      const mesh = new THREE.Mesh(
        new THREE.OctahedronGeometry(raceMark ? 1.15 : 0.85),
        new THREE.MeshStandardMaterial({
          color: nyeMark ? 0xffe14a : arbMark ? 0x7dffa6 : salvageMark ? 0x3df0ff : memeMark ? 0xff4fad : heistMark ? 0xf0c14a : zeroMark ? 0x7dffa6 : liqRaceMark ? 0xff5d7a : gasMark ? 0x3df0ff : motoMark ? 0xff8a1e : chainMark ? 0xffd15a : raceMark ? 0xff4fa3 : 0x3df0ff,
          emissive: nyeMark ? 0xffb000 : arbMark ? 0x2ea85a : salvageMark ? 0x1490aa : memeMark ? 0xff2d78 : heistMark ? 0xc48a12 : zeroMark ? 0x2ea85a : liqRaceMark ? 0xc42848 : gasMark ? 0x1490aa : motoMark ? 0xff4f16 : chainMark ? 0xffb000 : raceMark ? 0xff2d78 : 0x1490aa,
          emissiveIntensity: 0.85,
        }),
      );
      mesh.position.set(job.x, 2.2, job.z);
      this.scene.add(mesh);
      return { job, mesh };
    });
    this.heistRing = new THREE.Mesh(
      new THREE.TorusGeometry(6, 0.16, 6, 28),
      new THREE.MeshStandardMaterial({ color: 0xf0c14a, emissive: 0xc48a12, emissiveIntensity: 0.8, roughness: 0.4 }),
    );
    this.heistRing.rotation.x = Math.PI / 2;
    this.heistRing.position.set(HEIST.x, 0.22, HEIST.z);
    this.heistRing.visible = false;
    this.scene.add(this.heistRing);
    this.heistScoutRings = HEIST.scout.map((spot) => {
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(2.4, 0.12, 6, 20),
        new THREE.MeshStandardMaterial({ color: 0xffe08a, emissive: 0xc48a12, emissiveIntensity: 0.7, roughness: 0.4 }),
      );
      ring.rotation.x = Math.PI / 2;
      ring.position.set(spot.x, 0.2, spot.z);
      ring.visible = false;
      this.scene.add(ring);
      return ring;
    });
    this.motoRing = new THREE.Mesh(
      new THREE.TorusGeometry(8, 0.16, 6, 24),
      new THREE.MeshStandardMaterial({ color: 0xff8a1e, emissive: 0xff4f16, emissiveIntensity: 0.85, roughness: 0.4 }),
    );
    this.motoRing.rotation.x = Math.PI / 2;
    this.motoRing.visible = false;
    this.scene.add(this.motoRing);
    this.memeRing = new THREE.Mesh(
      new THREE.TorusGeometry(8, 0.16, 6, 24),
      new THREE.MeshStandardMaterial({ color: 0xff4fad, emissive: 0xff2d78, emissiveIntensity: 0.95, roughness: 0.35 }),
    );
    this.memeRing.rotation.x = Math.PI / 2;
    this.memeRing.visible = false;
    this.scene.add(this.memeRing);
    this.arbRing = new THREE.Mesh(
      new THREE.TorusGeometry(8, 0.16, 6, 24),
      new THREE.MeshStandardMaterial({ color: 0x7dffa6, emissive: 0x2ea85a, emissiveIntensity: 0.95, roughness: 0.35 }),
    );
    this.arbRing.rotation.x = Math.PI / 2;
    this.arbRing.visible = false;
    this.scene.add(this.arbRing);
    this.nyeRing = new THREE.Mesh(
      new THREE.TorusGeometry(8, 0.16, 6, 24),
      new THREE.MeshStandardMaterial({ color: 0xffe14a, emissive: 0xffb000, emissiveIntensity: 0.95, roughness: 0.35 }),
    );
    this.nyeRing.rotation.x = Math.PI / 2;
    this.nyeRing.visible = false;
    this.scene.add(this.nyeRing);
    this.addChainBanner();
    this.raceMarks = [0, 1].map((i) => {
      const mesh = new THREE.Mesh(
        new THREE.TorusGeometry(4.4, 0.18, 8, 20),
        new THREE.MeshStandardMaterial({
          color: i === 0 ? 0xffe14a : 0xff8a1e,
          emissive: i === 0 ? 0xffb000 : 0xff4f16,
          emissiveIntensity: i === 0 ? 1.1 : 0.45,
          transparent: true,
          opacity: i === 0 ? 0.95 : 0.45,
        }),
      );
      mesh.visible = false;
      this.scene.add(mesh);
      return mesh;
    });
    const flyer = new THREE.Group();
    const body = new THREE.Mesh(
      new THREE.BoxGeometry(3.2, 0.45, 0.7),
      new THREE.MeshStandardMaterial({ color: 0xf4f7fb, roughness: 0.4 }),
    );
    const wing = new THREE.Mesh(
      new THREE.BoxGeometry(0.4, 0.08, 6.4),
      new THREE.MeshStandardMaterial({ color: 0xff8a1e, roughness: 0.45 }),
    );
    flyer.add(body, wing);
    this.airliner = flyer;
    this.scene.add(flyer);
    this.ensureSkiff();
    this.buildFlags();
  }

  ownsTurf(id) {
    return !!this.turf?.owned.has(id);
  }

  heldCount() {
    return this.turf?.owned.size || 0;
  }

  gangAlive() {
    return (this.gang || []).filter((npc) => npc.alive).length;
  }

  buildFlags() {
    this.flags = TURFS.map((turf) => {
      const group = new THREE.Group();
      const pole = new THREE.Mesh(
        new THREE.CylinderGeometry(0.07, 0.09, 3.1, 6),
        new THREE.MeshStandardMaterial({ color: 0x2c261c, roughness: 0.7 }),
      );
      pole.position.y = 1.55;
      pole.castShadow = false;
      const clothMat = new THREE.MeshStandardMaterial({
        color: 0xff6a14,
        emissive: 0xff6a14,
        emissiveIntensity: 0.35,
        side: THREE.DoubleSide,
        roughness: 0.55,
      });
      const cloth = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 1.05), clothMat);
      cloth.position.set(0.9, 2.7, 0);
      cloth.castShadow = false;
      const ringMat = new THREE.MeshStandardMaterial({
        color: 0xff6a14,
        emissive: 0xff6a14,
        emissiveIntensity: 0.45,
        roughness: 0.4,
      });
      const ring = new THREE.Mesh(new THREE.TorusGeometry(5.2, 0.16, 6, 20), ringMat);
      ring.rotation.x = Math.PI / 2;
      ring.position.y = 0.22;
      if (turf.hold) ring.scale.setScalar(Math.max(turf.hw, turf.hd) / 5.2);
      group.add(pole, cloth, ring);
      group.position.set(turf.flag.x, 0, turf.flag.z);
      this.scene.add(group);
      return { turf, group, clothMat, ringMat };
    });
    this.refreshFlags();
  }

  refreshFlags() {
    if (!this.flags) return;
    for (const flag of this.flags) {
      const gang = gangOf(this.ownsTurf(flag.turf.id) ? 'flame' : flag.turf.gang);
      flag.clothMat.color.setHex(gang.hex);
      flag.clothMat.emissive.setHex(gang.hex);
      flag.ringMat.color.setHex(gang.hex);
      flag.ringMat.emissive.setHex(gang.hex);
    }
  }

  ensureGang() {
    if (this.gang) return;
    this.gang = [];
    for (let i = 0; i < 6; i += 1) {
      const npc = this.makeNpc('male');
      npc.team = 'gang';
      npc.armed = true;
      npc.alive = false;
      npc.active = false;
      npc.actor.model.visible = false;
      npc.vestMat = dressGang(npc.actor, GANGS.short.hex);
      this.npcs.push(npc);
      this.gang.push(npc);
    }
  }

  placeGang(npc, x, z, hex, turf) {
    if (this.world.blocked(x, z, 0.4, 'walk') || inWater(x, z)) {
      x = turf.flag.x + (this.rng() - 0.5) * 5;
      z = turf.flag.z + 3.2;
    }
    npc.x = x;
    npc.z = z;
    npc.hp = 52;
    npc.alive = true;
    npc.active = true;
    npc.team = 'gang';
    npc.armed = true;
    npc.state = 'fight';
    npc.down = 0;
    npc.animLock = 0;
    npc.shootCd = 0.8;
    npc.yaw = Math.atan2(turf.flag.x - x, turf.flag.z - z);
    npc.actor.model.visible = true;
    npc.vestMat?.color.setHex(hex);
    npc.vestMat?.emissive.setHex(hex);
    npc.actor.play('Idle', { fade: 0.05 });
  }

  clearGang() {
    for (const npc of this.gang || []) {
      npc.alive = false;
      npc.active = false;
      npc.hp = 0;
      npc.actor.model.visible = false;
    }
  }

  abortTurf(reason) {
    const busy = this.war || this.raid || (this.gang || []).some((npc) => npc.alive);
    const holding = this.war && turfById(this.war.id)?.hold;
    this.war = null;
    this.raid = null;
    if (holding) this.leekCool = this.time + 20;
    if (busy) this.clearGang();
    if (busy) this.objectiveSig = '';
    if (reason) this.ui.toast(reason);
  }

  tryTurf() {
    const here = this.focus();
    const turf = flagHere(here.x, here.z);
    if (!turf) return false;
    if (this.war || this.raid) {
      this.ui.toast('这场地盘战还没结束');
      return true;
    }
    if (this.ownsTurf(turf.id)) {
      this.ui.toast(`${turf.name}挂着橙焰帮的旗。地盘每分钟约 $${this.turfIncomeNow()}`);
      return true;
    }
    this.beginWar(turf.id);
    return true;
  }

  beginWar(id) {
    if (this.war || this.raid) {
      this.ui.toast('先把这场打完');
      return;
    }
    if (this.mission) {
      this.ui.toast('先把当前任务做完，再来抢地盘');
      return;
    }
    if (this.race) {
      this.ui.toast('这场车还没跑完');
      return;
    }
    if (this.guideStep < GUIDE.length) {
      this.ui.toast('先把教程走完');
      return;
    }
    const turf = turfById(id);
    if (!turf || turf.home) return;
    if (this.ownsTurf(turf.id)) {
      this.ui.toast('这已经是你的地盘');
      return;
    }
    if (this.vehicle) {
      this.ui.toast('下车再宣战');
      return;
    }
    if (this.fare || this.hail) this.clearFare('要开打了，乘客跑了');
    if (turf.hold) {
      const phone = this.phoneLayout();
      this.war = { id: turf.id, leash: 0, wave: 0, waves: holdWaves(), hold: 0, need: holdNeed(phone), gap: 0 };
      this.spawnHoldWave(turf, 0);
      this.invuln = Math.max(this.invuln, 1.1);
      this.objectiveSig = '';
      this.audio.resume();
      this.ui.toast(`割韭菜帮占着${turf.name}。清掉两波，再在街区内站住`);
      return;
    }
    this.spawnWave(turf);
    this.war = { id: turf.id, leash: 0 };
    this.invuln = Math.max(this.invuln, 1.1);
    this.objectiveSig = '';
    this.audio.resume();
    this.ui.toast(`向${gangOf(turf.gang).name}宣战。清掉他们，${turf.name}就归橙焰帮`);
  }

  spawnWave(turf) {
    this.ensureGang();
    const count = waveSize(this.quality === 'low');
    const points = wavePoints(turf, count);
    const hex = gangOf(turf.gang).hex;
    this.gang.forEach((npc, index) => {
      if (index >= count) {
        npc.alive = false;
        npc.active = false;
        npc.actor.model.visible = false;
        return;
      }
      npc.slow = false;
      this.placeGang(npc, points[index].x, points[index].z, hex, turf);
    });
  }

  phoneLayout() {
    return this.layoutMode === 'port' || this.layoutMode === 'land';
  }

  holdBox(turf) {
    if (!turf?.hold || !this.phoneLayout()) return turf;
    return { ...turf, hw: turf.hw + 10, hd: turf.hd + 8 };
  }

  spawnHoldWave(turf, index) {
    this.ensureGang();
    const phone = this.phoneLayout();
    const count = holdWaveSize(phone, index);
    const points = wavePoints(turf, count);
    const hex = gangOf(turf.gang).hex;
    this.gang.forEach((npc, i) => {
      if (i >= count) {
        npc.alive = false;
        npc.active = false;
        npc.slow = false;
        npc.actor.model.visible = false;
        return;
      }
      npc.slow = phone;
      this.placeGang(npc, points[i].x, points[i].z, hex, turf);
      if (phone) npc.hp = 40;
    });
  }

  debugStartLeek() {
    const turf = turfById('leek');
    if (!turf) return;
    this.guideStep = 99;
    this.mission = null;
    this.race = null;
    this.war = null;
    this.raid = null;
    this.leekCool = 0;
    if (this.vehicle) this.exitVehicle();
    this.teleport(turf.flag.x, turf.flag.z + 3, 0);
    this.turf.owned.delete(turf.id);
    this.beginWar(turf.id);
  }

  finishCapture(turf) {
    this.turf.owned.add(turf.id);
    this.turf.taken += 1;
    this.war = null;
    this.clearGang();
    this.refreshFlags();
    this.usd += turf.prize;
    if (turf.orng) this.bal.ORNG += turf.orng;
    this.rep += 28;
    this.walletSig = '';
    this.objectiveSig = '';
    this.raidClock = 75;
    if (turf.hold) this.leekCool = this.time + 25;
    this.audio.success();
    const orngBit = turf.orng ? `，+${turf.orng} ORNG` : '';
    this.ui.toast(`${turf.name}插上橙焰旗，+${fmtUsd(turf.prize)}${orngBit}，每分钟约 $${this.turfIncomeNow()}`);
    this.noteTrack('turf', 1, { turfHeld: this.heldCount() });
    if (turf.hold) this.noteTrack('occupy', 1, { turfHeld: this.heldCount() });
  }

  raidFight() {
    return this.raid?.phase === 'fight';
  }

  raidBusy() {
    return !!(this.mission || this.race || this.salvage || this.heist || this.rug || this.liq || this.seed || this.moto || this.meme || this.arb || this.nye || this.fare || this.taxi || this.war);
  }

  turfIncomeNow() {
    return incomePerMin(this.turf?.owned || new Set(), this.turf?.boost || {}, this.turf?.weak || {});
  }

  tickTurfBuffs(dt) {
    if (!this.turf) return;
    if (!this.turf.boost) this.turf.boost = {};
    if (!this.turf.weak) this.turf.weak = {};
    for (const bag of [this.turf.boost, this.turf.weak]) {
      for (const id of Object.keys(bag)) {
        bag[id] -= dt;
        if (bag[id] <= 0) delete bag[id];
      }
    }
  }

  turfJournalLine() {
    const held = this.heldCount();
    const pay = this.turfIncomeNow();
    if (this.raid) {
      const turf = turfById(this.raid.id);
      const left = Math.max(1, Math.ceil(this.raid.left || 0));
      const name = turf?.name || '地盘';
      if (this.raid.phase === 'warn') return `踢馆预警 · ${name} · ${left}s 内赶到 · 每分钟约 $${pay}`;
      return `保卫战 · ${name} · 还剩 ${left}s · 每分钟约 $${pay}`;
    }
    return `橙焰帮 · 占 ${held}/${TURFS.length} · 每分钟约 $${pay}`;
  }

  turfJournalDesc(turf, owned, gang) {
    if (!owned) return `${gang.name}占据 · 奖 ${fmtUsd(turf.prize)}`;
    if (this.raid?.id === turf.id) {
      const left = Math.max(1, Math.ceil(this.raid.left || 0));
      return this.raid.phase === 'warn' ? `踢馆预警 · ${left}s 内赶到据点` : `保卫战进行中 · 还剩 ${left}s`;
    }
    const boost = Math.ceil(this.turf.boost?.[turf.id] || 0);
    const weak = Math.ceil(this.turf.weak?.[turf.id] || 0);
    if (boost > 0) return `${gang.name} · 士气高涨 · 抽成翻倍 · ${boost}s`;
    if (weak > 0) return `${gang.name} · 暂时降效 · 抽成减半 · ${weak}s`;
    return `${gang.name} · 每分钟 $${turf.income}`;
  }

  turfJournalMeta(turf, owned) {
    if (this.raid?.id === turf.id) return this.raid.phase === 'warn' ? '踢馆' : '保卫';
    if ((this.turf.boost?.[turf.id] || 0) > 0) return '士气';
    if ((this.turf.weak?.[turf.id] || 0) > 0) return '降效';
    return owned ? '已占领' : '敌对';
  }

  debugArriveRaid() {
    const turf = this.raid ? turfById(this.raid.id) : null;
    if (!turf) return false;
    this.teleport(turf.flag.x, turf.flag.z + 2, 0);
    return true;
  }

  beginRaid(force = false) {
    if (this.war || this.raid || this.guideStep < GUIDE.length) {
      this.raidClock = 40;
      return;
    }
    if (!force && this.raidBusy()) {
      this.raidClock = 28;
      return;
    }
    const pool = TURFS.filter((turf) => !turf.home && this.ownsTurf(turf.id));
    if (!pool.length) {
      this.raidClock = force ? 25 : 80;
      return;
    }
    const turf = pool[Math.floor(this.rng() * pool.length)];
    const phone = this.phoneLayout();
    this.raid = {
      id: turf.id,
      phase: 'warn',
      left: raidWarnTime(phone),
      wave: 0,
      waves: raidWaves(phone),
      hold: 0,
      need: raidHoldNeed(phone),
      gap: 0,
    };
    this.objectiveSig = '';
    this.ui.toast(`${gangOf(turf.gang).name}要来踢${turf.name}。${Math.ceil(this.raid.left)}秒内赶到`);
    this.audio.resume();
  }

  startRaidFight(turf) {
    if (!this.raid || this.raid.phase === 'fight') return;
    const phone = this.phoneLayout();
    this.raid.phase = 'fight';
    this.raid.left = raidFightTime(phone);
    this.raid.wave = 0;
    this.raid.waves = raidWaves(phone);
    this.raid.hold = 0;
    this.raid.need = raidHoldNeed(phone);
    this.raid.gap = 0;
    this.spawnRaidWave(turf, 0);
    this.invuln = Math.max(this.invuln, 1.1);
    this.objectiveSig = '';
    this.audio.resume();
    this.ui.toast(`${gangOf(turf.gang).name}踢馆了。清掉来人，或在据点核心站住`);
  }

  spawnRaidWave(turf, index) {
    this.ensureGang();
    const phone = this.phoneLayout();
    const count = raidWaveSize(phone, index);
    const points = wavePoints(turf, count);
    const hex = gangOf(turf.gang).hex;
    this.gang.forEach((npc, i) => {
      if (i >= count) {
        npc.alive = false;
        npc.active = false;
        npc.slow = false;
        npc.actor.model.visible = false;
        return;
      }
      npc.slow = phone;
      this.placeGang(npc, points[i].x, points[i].z, hex, turf);
      if (phone) npc.hp = 40;
    });
  }

  ramRaidGang() {
    if (!this.vehicle || Math.abs(this.vehicle.speed) < 7) return;
    const here = this.focus();
    for (const npc of this.gang || []) {
      if (!npc.alive) continue;
      if (Math.hypot(npc.x - here.x, npc.z - here.z) < 3.4) this.damageNpc(npc, 80);
    }
  }

  endRaid(won) {
    const turf = this.raid ? turfById(this.raid.id) : null;
    this.raid = null;
    this.clearGang();
    this.objectiveSig = '';
    this.raidClock = 120;
    if (!turf) return;
    if (!this.turf.boost) this.turf.boost = {};
    if (!this.turf.weak) this.turf.weak = {};
    if (won) {
      this.turf.defended += 1;
      this.usd += 1600;
      this.bal.ORNG += 420;
      this.rep += 22;
      this.turf.boost[turf.id] = 90;
      delete this.turf.weak[turf.id];
      this.walletSig = '';
      this.audio.success();
      this.ui.toast(`守住了${turf.name}，+${fmtUsd(1600)}，+420 ORNG，士气高涨`);
      this.noteTrack('defend', 1, { turfHeld: this.heldCount() });
      this.save();
      return;
    }
    this.turf.weak[turf.id] = 75;
    delete this.turf.boost[turf.id];
    this.audio.fail();
    this.ui.toast(`${turf.name}暂时降效，地盘还在`);
    this.save();
  }

  updateTurf(dt) {
    if (!this.turf) return;
    for (const flag of this.flags || []) {
      flag.group.rotation.y = Math.sin(this.time * 0.8 + flag.turf.x) * 0.18;
    }
    this.tickTurfBuffs(dt);
    this.tickTurfIncome(dt);
    if (this.war) {
      this.tickWar(dt);
      return;
    }
    if (this.raid) {
      this.tickRaid(dt);
      return;
    }
    if (this.raidBusy() || this.guideStep < GUIDE.length || this.player.hp <= 0) return;
    this.maybeLeek();
    if (this.war) return;
    this.raidClock -= dt;
    if (this.raidClock <= 0) this.beginRaid(false);
  }

  tickTurfIncome(dt) {
    if (this.guideStep < GUIDE.length) return;
    this.turfPay += dt;
    if (this.turfPay < 40) return;
    const minutes = this.turfPay / 60;
    this.turfPay = 0;
    const pay = Math.round(this.turfIncomeNow() * minutes * (this.shock?.kind === 'bull' ? 2 : 1));
    if (pay <= 0) return;
    this.usd += pay;
    this.walletSig = '';
    this.ui.toast(`地盘抽成 +${fmtUsd(pay)}${this.shock?.kind === 'bull' ? ' · 牛市' : ''}`);
    this.save();
  }

  maybeLeek() {
    if (this.war || this.raid || this.time < (this.leekCool || 0)) return;
    const turf = turfById('leek');
    if (!turf || this.ownsTurf(turf.id)) return;
    const here = this.focus();
    if (outsideTurf(this.holdBox(turf), here.x, here.z) > 0) return;
    if (this.vehicle) {
      if (this.time - (this.leekHint || 0) > 6) {
        this.leekHint = this.time;
        this.ui.toast('下车才能抢割韭菜帮的街区');
      }
      return;
    }
    this.beginWar(turf.id);
  }

  tickWar(dt) {
    const turf = turfById(this.war.id);
    if (!turf) {
      this.abortTurf('');
      return;
    }
    if (this.player.hp <= 0) return;
    if (turf.hold) {
      this.tickHold(dt, turf);
      return;
    }
    if (this.gangAlive() <= 0) {
      this.war.hold = (this.war.hold || 0) + dt;
      if (this.war.hold > 0.65) this.finishCapture(turf);
      return;
    }
    const here = this.focus();
    if (outsideTurf(turf, here.x, here.z) > 18) this.war.leash += dt;
    else this.war.leash = 0;
    if (this.war?.leash > 7) {
      this.abortTurf('跑出地盘，这场黄了');
      return;
    }
    this.showMarker(turf.flag, `地盘战 · ${turf.name} · 还剩 ${this.gangAlive()} 人 · ${gangOf(turf.gang).name}`);
  }

  tickHold(dt, turf) {
    const gang = gangOf(turf.gang).name;
    if (this.gangAlive() > 0) {
      this.showMarker(turf.flag, `${turf.name} · 第 ${this.war.wave + 1}/${this.war.waves} 波 · 还剩 ${this.gangAlive()} 人 · ${gang}`);
      return;
    }
    if (this.war.wave < this.war.waves - 1) {
      this.war.gap = (this.war.gap || 0) + dt;
      this.showMarker(turf.flag, `${turf.name} · 下一波要来了`);
      if (this.war.gap > 1.1) {
        this.war.wave += 1;
        this.war.gap = 0;
        this.spawnHoldWave(turf, this.war.wave);
      }
      return;
    }
    const here = this.focus();
    const inside = outsideTurf(this.holdBox(turf), here.x, here.z) <= 0;
    if (inside) this.war.hold += dt;
    const left = Math.max(0, this.war.need - this.war.hold);
    if (left <= 0) {
      this.finishCapture(turf);
      return;
    }
    const remain = Math.ceil(left);
    this.showMarker(
      turf.flag,
      inside ? `${turf.name} · 站住还剩 ${remain}s` : `${turf.name} · 回到街区内，计时暂停 · ${remain}s`,
    );
  }

  tickRaid(dt) {
    const turf = turfById(this.raid.id);
    if (!turf) {
      this.abortTurf('');
      return;
    }
    if (this.player.hp <= 0) return;
    const phone = this.phoneLayout();
    const here = this.focus();
    if (this.raid.phase !== 'fight') {
      if (this.raidBusy()) return;
      this.raid.left -= dt;
      if (outsideTurf(turf, here.x, here.z) <= raidArriveSlack(phone)) {
        this.startRaidFight(turf);
        return;
      }
      if (this.raid.left <= 0) {
        this.endRaid(false);
        return;
      }
      const remain = Math.max(1, Math.ceil(this.raid.left));
      this.showMarker(turf.flag, phone ? `踢馆 · ${turf.name} · ${remain}s 赶到` : `踢馆预警 · ${turf.name} · ${remain}s 内赶到`);
      return;
    }
    this.ramRaidGang();
    this.raid.left -= dt;
    const core = Math.hypot(here.x - turf.flag.x, here.z - turf.flag.z) <= raidCoreReach(phone);
    if (core) this.raid.hold = (this.raid.hold || 0) + dt;
    if (this.gangAlive() <= 0) {
      if (this.raid.wave < this.raid.waves - 1) {
        this.raid.gap = (this.raid.gap || 0) + dt;
        this.showMarker(turf.flag, `保卫战 · ${turf.name} · 下一波要来了`);
        if (this.raid.gap > 1.1) {
          this.raid.wave += 1;
          this.raid.gap = 0;
          this.spawnRaidWave(turf, this.raid.wave);
        }
        return;
      }
      this.raid.clear = (this.raid.clear || 0) + dt;
      if (this.raid.clear > 0.65) this.endRaid(true);
      return;
    }
    if ((this.raid.hold || 0) >= this.raid.need) {
      this.endRaid(true);
      return;
    }
    if (this.raid.left <= 0) {
      this.endRaid(false);
      return;
    }
    const remain = Math.max(1, Math.ceil(this.raid.left));
    const holdLeft = Math.max(0, Math.ceil(this.raid.need - (this.raid.hold || 0)));
    this.showMarker(
      turf.flag,
      phone
        ? `护盘 · ${turf.name} · ${this.gangAlive()} 人 · 守 ${holdLeft}s · ${remain}s`
        : `保卫战 · ${turf.name} · 第 ${this.raid.wave + 1}/${this.raid.waves} 波 · 还剩 ${this.gangAlive()} 人 · 守核心 ${holdLeft}s · ${remain}s`,
    );
  }

  level() {
    return levelFromRep(this.rep);
  }

  noteDaily(kind) {
    if (!this.daily || this.daily.id !== kind || this.daily.have >= this.daily.need) return;
    this.daily.have += 1;
    if (this.daily.have >= this.daily.need) {
      this.rep += 25;
      this.usd += 500;
      this.walletSig = '';
      this.ui.toast(`今日挑战完成：${this.daily.name}，+$500`);
      this.audio.success();
    }
  }

  ensureQuests() {
    if (!this.progress) this.progress = restoreProgress(null);
    const day = gameDay();
    if (this.progress.quests?.day !== day) this.progress.quests = freshQuests(day);
  }

  noteTalk() {
    if (this.time - (this.talkAt || -99) < 8) return;
    this.talkAt = this.time;
    this.noteTrack('talk', 1);
  }

  noteTrack(track, amount = 0, extra = {}) {
    this.ensureQuests();
    const result = grantProgress(this.progress, track, amount, {
      level: this.level(),
      chapters: this.storyChapter,
      turfHeld: extra.turfHeld,
    });
    if (!result.changed) return;
    if (result.usd) {
      this.usd += result.usd;
      this.walletSig = '';
      for (const item of result.gained.slice(0, 3)) {
        const label = item.kind === 'ach' ? `成就：${item.name}` : `每日：${item.name}`;
        this.ui.toast(`${label}，+${fmtUsd(item.reward)}`);
      }
      if (result.gained.length > 3) this.ui.toast(`还有 ${result.gained.length - 3} 项奖励已入账`);
      this.audio.success();
    }
    if (result.gained.length || track !== 'drive') this.save();
    if (this.mode === 'journal') this.ui.showJournal(this.journalModel());
  }

  journalModel() {
    this.ensureQuests();
    const items = (this.progress.quests.items || []).map((item) => {
      const def = questById(item.id);
      return {
        name: def?.name || item.id,
        have: Math.min(item.have, def?.need || item.have),
        need: def?.need || 1,
        reward: def?.reward || 0,
        done: !!item.paid,
      };
    });
    const achievements = ACHIEVEMENTS.map((ach) => ({
      name: ach.name,
      desc: ach.desc,
      reward: ach.reward,
      need: ach.need,
      have: ach.stat === 'level' ? this.level() : (this.progress.stats[ach.stat] || 0),
      done: this.progress.achievements.includes(ach.id),
    }));
    return {
      day: this.progress.quests.day,
      done: items.filter((item) => item.done).length,
      total: items.length,
      items,
      achievements,
      unlocked: achievements.filter((item) => item.done).length,
      turfLine: this.turfJournalLine(),
      turfs: TURFS.map((turf) => {
        const owned = this.ownsTurf(turf.id);
        const gang = gangOf(owned ? 'flame' : turf.gang);
        return {
          name: turf.name,
          desc: this.turfJournalDesc(turf, owned, gang),
          meta: this.turfJournalMeta(turf, owned),
          done: owned,
          color: gang.color,
          x: turf.x,
          z: turf.z,
          hw: turf.hw,
          hd: turf.hd,
        };
      }),
      player: { x: this.focus().x, z: this.focus().z },
    };
  }

  toggleJournal() {
    if (this.mode === 'journal') this.closeJournal();
    else if (this.mode === 'play' || this.mode === 'pause') this.openJournal();
  }

  openJournal() {
    this.journalReturn = this.mode === 'pause' ? 'pause' : 'play';
    this.mode = 'journal';
    this.input.exitLock();
    this.ui.hidePause();
    this.ui.showJournal(this.journalModel());
  }

  closeJournal() {
    this.ui.hideJournal();
    const back = this.journalReturn || 'play';
    this.journalReturn = 'play';
    this.setMode(back);
  }

  debugStartVault() {
    const index = CHAPTERS.findIndex((item) => item.id === 'story-vault');
    const chapter = CHAPTERS[index];
    this.guideStep = GUIDE.length;
    this.storyChapter = index;
    this.mission = {
      id: chapter.id,
      phase: 'go',
      got: chapter.bags.map(() => false),
      gate: 0,
    };
    this.objectiveSig = '';
    this.wanted = 0;
    if (this.vehicle) this.exitVehicle();
    this.teleport(chapter.scout.x + 24, chapter.scout.z, 0);
    if (this.mode !== 'play') this.setMode('play');
  }

  debugStartRaid() {
    const index = CHAPTERS.findIndex((item) => item.id === 'story-raid');
    const chapter = CHAPTERS[index];
    this.guideStep = GUIDE.length;
    this.storyChapter = index;
    this.endShock('quiet');
    this.mission = {
      id: chapter.id,
      phase: 'go',
      got: chapter.bags.map(() => false),
      gate: 0,
    };
    this.ensureGetaway(chapter);
    this.objectiveSig = '';
    this.wanted = 0;
    if (this.vehicle) this.exitVehicle();
    this.teleport(chapter.scout.x, chapter.scout.z + 28, 0);
    if (this.mode !== 'play') this.setMode('play');
  }

  debugStartMeme() {
    const index = CHAPTERS.findIndex((item) => item.id === 'story-meme');
    const chapter = CHAPTERS[index];
    this.guideStep = GUIDE.length;
    this.storyChapter = index;
    this.endShock('quiet');
    this.mission = {
      id: chapter.id,
      phase: 'go',
      got: chapter.signals.map(() => false),
      gate: 0,
      held: 0,
      left: 0,
    };
    this.objectiveSig = '';
    this.wanted = 0;
    if (this.vehicle) this.exitVehicle();
    this.teleport(chapter.signals[0].x, chapter.signals[0].z + 4, 0);
    if (this.mode !== 'play') this.setMode('play');
  }

  debugStartBell() {
    const index = CHAPTERS.findIndex((item) => item.id === 'story-bell');
    const chapter = CHAPTERS[index];
    this.guideStep = GUIDE.length;
    this.storyChapter = index;
    this.endShock('quiet');
    this.mission = { id: chapter.id, phase: 'go', held: 0, left: 0, gate: 0 };
    this.objectiveSig = '';
    this.wanted = 0;
    if (this.vehicle) this.exitVehicle();
    this.teleport(chapter.bell.x, chapter.bell.z + 4, 0);
    this.camYaw = Math.PI;
    this.camPitch = 0.35;
    this.camDist = 12;
    this.lookSmooth = null;
    if (this.mode !== 'play') this.setMode('play');
  }

  debugStartArb() {
    const index = CHAPTERS.findIndex((item) => item.id === 'story-arb');
    const chapter = CHAPTERS[index];
    this.guideStep = GUIDE.length;
    this.storyChapter = index;
    this.endShock('quiet');
    this.endArb('quiet');
    this.mission = { id: chapter.id, phase: 'go', held: 0, left: 0, total: 0, start: chapter.spread, gate: 0 };
    this.objectiveSig = '';
    this.wanted = 0;
    if (this.vehicle) this.exitVehicle();
    this.teleport(chapter.start.x, chapter.start.z + 4, 0);
    this.camYaw = Math.PI;
    this.camPitch = 0.35;
    this.camDist = 12;
    this.lookSmooth = null;
    if (this.mode !== 'play') this.setMode('play');
  }

  debugStartNye() {
    const index = CHAPTERS.findIndex((item) => item.id === 'story-nye');
    const chapter = CHAPTERS[index];
    this.guideStep = GUIDE.length;
    this.storyChapter = index;
    this.endShock('quiet');
    this.endNye('quiet');
    this.mission = { id: chapter.id, phase: 'go', held: 0, left: 0, gate: 0 };
    this.objectiveSig = '';
    this.wanted = 0;
    if (this.vehicle) this.exitVehicle();
    this.teleport(chapter.bell.x, chapter.bell.z + 4, 0);
    this.camYaw = Math.PI;
    this.camPitch = 0.35;
    this.camDist = 12;
    this.lookSmooth = null;
    if (this.mode !== 'play') this.setMode('play');
  }

  buildRaidProps() {
    const rackMat = new THREE.MeshStandardMaterial({ color: 0x1b2430, metalness: 0.45, roughness: 0.4, emissive: 0x123044, emissiveIntensity: 0.35 });
    const glowMat = new THREE.MeshStandardMaterial({ color: 0x3df0ff, emissive: 0x3df0ff, emissiveIntensity: 0.8, roughness: 0.3 });
    const chapter = CHAPTERS.find((item) => item.id === 'story-raid');
    this.raidDoor = new THREE.Group();
    const frame = new THREE.Mesh(new THREE.BoxGeometry(2.4, 2.5, 0.28), rackMat);
    frame.position.y = 1.25;
    const slit = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.08, 0.32), glowMat);
    slit.position.y = 1.7;
    this.raidDoor.add(frame, slit);
    this.raidDoor.position.set(chapter.door.x, 0, chapter.door.z);
    this.raidDoor.visible = false;
    this.scene.add(this.raidDoor);
    this.raidRacks = chapter.bags.map((spot) => {
      const group = new THREE.Group();
      const body = new THREE.Mesh(new THREE.BoxGeometry(0.8, 1.7, 0.55), rackMat);
      body.position.y = 0.85;
      const light = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.08, 0.08), glowMat);
      light.position.set(0, 1.35, 0.28);
      group.add(body, light);
      group.position.set(spot.x, 0, spot.z);
      group.visible = false;
      this.scene.add(group);
      return group;
    });
    this.raidKit = new THREE.Mesh(
      new THREE.BoxGeometry(0.55, 0.28, 0.4),
      new THREE.MeshStandardMaterial({ color: 0xff8a1e, emissive: 0xff6a14, emissiveIntensity: 0.35, roughness: 0.45 }),
    );
    this.raidKit.position.set(chapter.gear.x, 0.35, chapter.gear.z);
    this.raidKit.visible = false;
    this.scene.add(this.raidKit);
  }

  ensureGetaway(chapter) {
    let car = this.vehicles.find((item) => item.getaway);
    if (car) return car;
    car = this.makeVehicle('suv', chapter.car.x, chapter.car.z, Math.PI, { parked: true });
    if (!car) return null;
    car.getaway = true;
    car.hotwired = true;
    const mark = new THREE.Mesh(
      new THREE.TorusGeometry(2.15, 0.07, 6, 18),
      new THREE.MeshStandardMaterial({ color: 0xffd15a, emissive: 0xff8a1e, emissiveIntensity: 0.85, roughness: 0.35 }),
    );
    mark.rotation.x = Math.PI / 2;
    mark.position.y = 0.16;
    car.mesh.add(mark);
    car.mark = mark;
    return car;
  }

  updateRaid(chapter, mission, here) {
    this.ensureGetaway(chapter);
    if (mission.phase === 'go') {
      if (dist2(here.x, here.z, chapter.scout.x, chapter.scout.z) < chapter.scout.r ** 2) {
        mission.phase = 'gear';
        this.ui.toast('门在东边路口。先去武器店拿切割器，黄车停在旁边');
      }
      return { target: chapter.scout, text: chapter.objective, done: false };
    }
    if (mission.phase === 'gear') {
      const near = dist2(here.x, here.z, chapter.gear.x, chapter.gear.z) < chapter.gear.r ** 2;
      if (near && !this.vehicle) {
        mission.phase = 'wheel';
        this.ammo.rifle.res += 30;
        this.ui.toast('切割器到手。上那辆画了黄圈的 SUV');
      }
      return {
        target: chapter.gear,
        text: this.vehicle ? '故事 10/14 · 先下车拿切割器' : '故事 10/14 · 去东市拿切割器',
        done: false,
      };
    }
    if (mission.phase === 'wheel') {
      if (this.vehicle?.getaway) {
        mission.phase = 'drive';
        this.ui.toast('开去南岸机房。到了下车');
      }
      return { target: chapter.car, text: '故事 10/14 · 按 F 上黄色 SUV', done: false };
    }
    if (mission.phase === 'drive') {
      const near = dist2(here.x, here.z, chapter.door.x, chapter.door.z) < chapter.door.r ** 2;
      if (near && this.vehicle?.getaway) {
        mission.phase = 'in';
        this.ui.toast('到了。下车走进机房');
      } else if (near && !this.vehicle?.getaway) {
        if (!this.raidHint) {
          this.raidHint = true;
          this.ui.toast('把黄色 SUV 开到门口');
        }
      } else this.raidHint = false;
      return { target: chapter.door, text: '故事 10/14 · 把黄车开到机房', done: false };
    }
    if (mission.phase === 'in') {
      const near = dist2(here.x, here.z, chapter.door.x, chapter.door.z) < chapter.door.r ** 2;
      if (near && !this.vehicle) {
        mission.phase = 'loot';
        mission.got = chapter.bags.map(() => false);
        this.ui.toast('机柜开了。搬走两台冷钱包');
      }
      return {
        target: chapter.door,
        text: this.vehicle ? '故事 10/14 · 先下车，再走进机房' : '故事 10/14 · 走进机房',
        done: false,
      };
    }
    if (mission.phase === 'loot') {
      const got = mission.got || chapter.bags.map(() => false);
      mission.got = got;
      chapter.bags.forEach((spot, index) => {
        if (!got[index] && dist2(here.x, here.z, spot.x, spot.z) < 10) got[index] = true;
      });
      const left = got.findIndex((flag) => !flag);
      if (left >= 0) {
        return {
          target: chapter.bags[left],
          text: `故事 10/14 · 搬走冷钱包 ${got.filter(Boolean).length}/2`,
          done: false,
        };
      }
      mission.phase = 'run';
      this.wanted = Math.max(this.wanted, 4);
      this.ensurePolice(true);
      this.ui.toast('警报响了。先甩掉通缉，再开回安全屋');
    }
    const home = dist2(here.x, here.z, chapter.escape.x, chapter.escape.z) < chapter.escape.r ** 2;
    if (home && this.wanted > 0 && !this.raidWait) {
      this.raidWait = true;
      this.ui.toast('安全屋还不能进。先把星星甩掉');
    }
    if (!home) this.raidWait = false;
    return {
      target: chapter.escape,
      text: this.wanted > 0
        ? `故事 10/14 · 甩掉通缉再回安全屋 · ${this.wanted} 星`
        : '故事 10/14 · 星星没了，进安全屋交货',
      done: home && this.wanted === 0,
    };
  }

  syncRaidProps() {
    const mission = this.mission;
    const chapter = CHAPTERS.find((item) => item.id === 'story-raid');
    const active = mission?.id === 'story-raid';
    if (this.raidDoor) {
      this.raidDoor.visible = !!(active && (mission.phase === 'drive' || mission.phase === 'in' || mission.phase === 'loot'));
    }
    if (this.raidKit) this.raidKit.visible = !!(active && mission.phase === 'gear');
    const looting = active && mission.phase === 'loot';
    this.raidRacks?.forEach((mesh, index) => {
      mesh.visible = !!(looting && !mission.got?.[index]);
    });
    const car = this.vehicles.find((item) => item.getaway);
    if (car?.mark) {
      car.mark.visible = !!(active && (mission.phase === 'wheel' || mission.phase === 'drive' || mission.phase === 'run'));
      if (car.mark.visible) car.mark.rotation.z = this.time * 1.2;
    }
  }

  buildCrate() {
    const group = new THREE.Group();
    const box = new THREE.Mesh(
      new THREE.BoxGeometry(0.95, 0.72, 0.95),
      new THREE.MeshStandardMaterial({ color: 0xff8a1e, emissive: 0xff4a1a, emissiveIntensity: 0.55, roughness: 0.42, metalness: 0.08 }),
    );
    box.position.y = 0.46;
    box.castShadow = true;
    const stripe = new THREE.Mesh(
      new THREE.BoxGeometry(0.98, 0.16, 0.98),
      new THREE.MeshStandardMaterial({ color: 0xfff6ea, emissive: 0xffe7c2, emissiveIntensity: 0.2, roughness: 0.5 }),
    );
    stripe.position.y = 0.62;
    const chute = new THREE.Mesh(
      new THREE.ConeGeometry(1.15, 0.62, 8),
      new THREE.MeshStandardMaterial({ color: 0xf4f7fb, emissive: 0xcfe8ff, emissiveIntensity: 0.25, roughness: 0.6, side: THREE.DoubleSide }),
    );
    chute.position.y = 1.55;
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(1.35, 0.05, 6, 18),
      new THREE.MeshStandardMaterial({ color: 0x3df0ff, emissive: 0x3df0ff, emissiveIntensity: 0.9, roughness: 0.3 }),
    );
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.08;
    group.add(box, stripe, chute, ring);
    group.visible = false;
    this.scene.add(group);
    this.crate = group;
  }

  updateShock(dt) {
    if (this.shock) {
      this.shock.life -= dt;
      this.animateShock();
      if (this.shock?.kind === 'drop') this.tryClaimDrop(false);
      if (this.shock?.kind === 'nye') this.tryClaimNye(false);
      if (this.shock && this.shock.life <= 0) this.endShock('expire');
      else if (this.shock) this.presentShock();
      return;
    }
    if (this.guideStep < GUIDE.length || this.mission || this.race || this.war || this.raidFight() || this.nye) return;
    this.shockClock -= dt;
    if (this.shockClock > 0) return;
    this.shockClock = 78 + this.rng() * 40;
    this.beginShock(rollShock(this.rng, this.shockKind));
  }

  beginShock(kind, at) {
    this.endShock('quiet');
    const known = kind === 'crash' || kind === 'pump' || kind === 'drop' || kind === 'whale' || kind === 'bull' || kind === 'pin' || kind === 'nye';
    const next = known ? kind : 'drop';
    this.shockKind = next;
    if (next === 'whale') {
      const started = this.beginLiq({ whale: true });
      if (!started) {
        this.beginShock('drop', at);
        return;
      }
      this.shock = {
        kind: 'whale',
        coin: 'VICE',
        x: this.liqCar?.x || SPOTS.exchange.x,
        z: this.liqCar?.z || SPOTS.exchange.z,
        name: '巨鲸清算',
        life: this.liq?.life || 40,
        dur: this.liq?.life || 40,
        ticker: '巨鲸清算',
        label: '巨鲸清算 · 截下清算车',
      };
      this.ui.toast('巨鲸清算车开出来了。截下它，能拿到维斯链和大橙子币');
    } else if (next === 'bull') {
      this.shock = {
        kind: 'bull',
        coin: 'ORNG',
        x: SPOTS.exchange.x,
        z: SPOTS.exchange.z,
        name: '交易所',
        life: 28,
        dur: 28,
        ticker: '牛市狂潮',
        label: '牛市狂潮 · 现金收益翻倍',
      };
      setShockMult('ORNG', 1.45);
      this.noteTrack('bull', 1);
      this.ui.toast('牛市狂潮。这半分钟里地盘抽成和 ATM 翻倍');
    } else if (next === 'pin') {
      this.shock = {
        kind: 'pin',
        coin: 'ORNG',
        x: SPOTS.exchange.x,
        z: SPOTS.exchange.z,
        name: '交易所',
        life: 20,
        dur: 20,
        ticker: '插针',
        label: '插针 · 去交易所按 E 卖掉 ORNG',
      };
      setShockMult('ORNG', 2.8);
      this.ui.toast('大橙子币插针拉高。窗口很短，去交易所卖掉');
    } else if (next === 'nye') {
      this.shock = {
        kind: 'nye',
        coin: 'ORNG',
        x: SPOTS.exchange.x,
        z: SPOTS.exchange.z,
        name: '交易所',
        life: 36,
        dur: 36,
        ticker: '跨年行情',
        label: '跨年行情 · 拉盘 · 去交易所按 E 卖掉 ORNG',
        sold: false,
        dumped: false,
        taken: false,
      };
      setShockMult('ORNG', 2.2);
      this.ui.toast('跨年行情来了。先拉一波，再砸下来，街上会掉空投');
    } else if (next === 'crash') {
      const coin = CRASH_COINS[Math.floor(this.rng() * CRASH_COINS.length)];
      this.shock = {
        kind: 'crash',
        coin,
        x: SPOTS.exchange.x,
        z: SPOTS.exchange.z,
        name: '交易所',
        life: 34,
        dur: 34,
        ticker: `${coin} 闪崩`,
        label: `${coin} 闪崩 · 去币安娜按 E 抄底`,
      };
      setShockMult(coin, 0.42);
      this.ui.toast(`${coin} 闪崩，价格几乎腰斩。去币安娜抄底`);
    } else if (next === 'pump') {
      const spot = at || PUMP_SPOTS[Math.floor(this.rng() * PUMP_SPOTS.length)];
      this.shock = {
        kind: 'pump',
        coin: 'ORNG',
        x: spot.x,
        z: spot.z,
        name: spot.name || '街头',
        life: 32,
        dur: 32,
        ticker: 'ORNG 拉盘',
        label: `拉盘 · ${spot.name || '街头'} · 按 E 喊单`,
      };
      setShockMult('ORNG', 1.9);
      this.ui.toast(`有人在${this.shock.name}喊单，大橙子币被抬起来了`);
    } else {
      const spot = at || DROP_SPOTS[Math.floor(this.rng() * DROP_SPOTS.length)];
      this.shock = {
        kind: 'drop',
        coin: 'ORNG',
        x: spot.x,
        z: spot.z,
        name: spot.name || '街上',
        life: 40,
        dur: 40,
        ticker: '空投',
        label: `空投 · ${spot.name || '街上'} · 先到先得`,
      };
      this.spawnDropRunner(spot);
      this.ui.toast(`空投落在${this.shock.name}。有人正往那边跑`);
    }
    if (this.crate) {
      this.crate.visible = this.shock.kind === 'drop';
      this.crate.position.set(this.shock.x, 0, this.shock.z);
    }
    this.pushPrices();
    this.audio.resume();
  }

  animateShock() {
    const shock = this.shock;
    if (!shock) return;
    const t = 1 - Math.max(0, shock.life) / shock.dur;
    if (shock.kind === 'crash') setShockMult(shock.coin, 0.42 + t * 0.58);
    if (shock.kind === 'pump') setShockMult('ORNG', shock.done ? 2.5 : 1.15 + (1 - t) * 0.95);
    if (shock.kind === 'pin') setShockMult('ORNG', shock.done ? 0.55 : 2.8 - t * 0.6);
    if (shock.kind === 'bull') setShockMult('ORNG', 1.45);
    if (shock.kind === 'nye') {
      const pumping = shock.life > shock.dur * 0.5;
      if (pumping) {
        setShockMult('ORNG', shock.sold ? 2.45 : 2.15 + (1 - t) * 0.2);
        shock.x = SPOTS.exchange.x;
        shock.z = SPOTS.exchange.z;
        shock.label = shock.sold ? '跨年行情 · 已卖掉，等砸盘' : '跨年行情 · 拉盘 · 去交易所按 E 卖掉 ORNG';
        if (this.crate) this.crate.visible = false;
      } else {
        if (!shock.dumped) {
          shock.dumped = true;
          this.ui.toast('跨年盘砸下来了。交易所宕机，去街上抢空投');
        }
        setShockMult('ORNG', 0.48);
        shock.x = NYE.drop.x;
        shock.z = NYE.drop.z;
        shock.label = shock.taken ? '跨年行情 · 空投已到手' : '跨年行情 · 砸盘 · 去抢空投';
        if (this.crate) {
          this.crate.visible = !shock.taken;
          this.crate.position.set(shock.x, 0, shock.z);
        }
      }
    }
    if (shock.kind === 'whale' && this.liqCar) {
      shock.x = this.liqCar.x;
      shock.z = this.liqCar.z;
      shock.life = Math.max(shock.life, this.liq?.life || 0);
    }
    if (this.crate?.visible) {
      this.crate.position.y = Math.sin(this.time * 3) * 0.08;
      const ring = this.crate.children[3];
      if (ring) ring.rotation.z = this.time * 1.4;
    }
    const tick = Math.floor(shock.life * 3);
    if (tick !== shock.priceTick) {
      shock.priceTick = tick;
      this.pushPrices();
    }
  }

  presentShock() {
    if (!this.shock || this.shock.kind === 'whale') return;
    this.showMarker(this.shock, this.shock.label);
  }

  shockPrompt() {
    if (!this.shock) return '';
    const here = this.focus();
    const d = dist2(here.x, here.z, this.shock.x, this.shock.z);
    if (this.shock.kind === 'crash' && d < 64) return '按 E 花 $500 抄底';
    if (this.shock.kind === 'pump' && d < 49) return '按 E 喊单。监管会记一星';
    if (this.shock.kind === 'drop' && d < 12) return '走近就能抢走空投';
    if (this.shock.kind === 'pin' && d < 64) return '按 E 卖掉 400 ORNG，插针价更高';
    if (this.shock.kind === 'nye' && !this.shock.dumped && d < 64) return '按 E 卖掉 400 ORNG，跨年拉盘价更高';
    if (this.shock.kind === 'nye' && this.shock.dumped && !this.shock.taken && d < (this.phoneLayout() ? 16 : 12)) return '走近就能抢走跨年空投';
    return '';
  }

  tryShock() {
    if (!this.shock) return false;
    const here = this.focus();
    const d = dist2(here.x, here.z, this.shock.x, this.shock.z);
    if (this.shock.kind === 'crash') {
      if (d > 64) return false;
      this.buyDip();
      return true;
    }
    if (this.shock.kind === 'pump') {
      if (this.shock.done || d > 49) return false;
      this.shoutPump();
      return true;
    }
    if (this.shock.kind === 'drop' && d <= 12) {
      this.tryClaimDrop(true);
      return true;
    }
    if (this.shock.kind === 'pin') {
      if (d > 64) return false;
      this.sellPin();
      return true;
    }
    if (this.shock.kind === 'nye' && !this.shock.dumped) {
      if (d > 64) return false;
      this.sellNye();
      return true;
    }
    if (this.shock.kind === 'nye' && this.shock.dumped) {
      this.tryClaimNye(true);
      return true;
    }
    return false;
  }

  sellPin() {
    const shock = this.shock;
    if (!shock || shock.kind !== 'pin' || shock.done) return;
    if ((this.bal.ORNG || 0) < 400) {
      this.ui.toast('大橙子币不够 400，插针卖不出去');
      this.audio.fail();
      return;
    }
    const price = Math.max(0.01, getPrices().ORNG);
    this.bal.ORNG -= 400;
    this.usd += Math.round(400 * price * 1.15);
    shock.done = true;
    this.walletSig = '';
    this.audio.success();
    this.ui.toast('插针卖掉了。窗口一关，价格会砸回去');
    this.noteTrack('pin', 1);
    this.endShock('bought');
  }

  sellNye() {
    const shock = this.shock;
    if (!shock || shock.kind !== 'nye' || shock.sold || shock.dumped) return;
    if ((this.bal.ORNG || 0) < 400) {
      this.ui.toast('大橙子币不够 400，跨年拉盘卖不出去。砸盘后还能去抢空投');
      this.audio.fail();
      return;
    }
    const price = Math.max(0.01, getPrices().ORNG);
    this.bal.ORNG -= 400;
    this.usd += Math.round(400 * price * 1.12);
    shock.sold = true;
    this.walletSig = '';
    this.audio.success();
    this.ui.toast('跨年拉盘卖掉了。后半场会砸盘，街上还会掉空投');
    this.noteTrack('nye', 1);
  }

  tryClaimNye(forced) {
    const shock = this.shock;
    if (!shock || shock.kind !== 'nye' || !shock.dumped || shock.taken) return false;
    const here = this.focus();
    const reach = this.phoneLayout() ? 16 : 12;
    if (dist2(here.x, here.z, shock.x, shock.z) > reach) return false;
    if (!forced && this.downTimer > 0) return false;
    shock.taken = true;
    this.usd += 880;
    this.bal.ORNG += 520;
    this.rep += 8;
    this.walletSig = '';
    this.audio.coin();
    this.ui.toast('跨年空投到手：+$880，ORNG +520');
    this.noteTrack('nye', 1);
    if (this.crate) this.crate.visible = false;
    return true;
  }

  buyDip() {
    const shock = this.shock;
    const cost = 500;
    if (this.usd < cost) {
      this.ui.toast('现金不够，抄底要 $500');
      this.audio.fail();
      return;
    }
    const price = Math.max(0.01, getPrices()[shock.coin]);
    this.usd -= cost;
    this.bal[shock.coin] += (cost * 1.85) / price;
    this.shocks.crashes += 1;
    this.walletSig = '';
    this.audio.success();
    this.ui.toast(`抄底 ${shock.coin}。价格弹回去以后，这笔就值钱了`);
    this.noteTrack('crash', 1);
    this.endShock('bought');
  }

  shoutPump() {
    if (!this.shock || this.shock.done) return;
    this.shock.done = true;
    this.shock.life = Math.max(this.shock.life, 10);
    this.bal.ORNG += 900;
    this.usd += 200;
    this.shocks.pumps += 1;
    this.rep += 8;
    this.walletSig = '';
    setShockMult('ORNG', 2.5);
    this.pushPrices();
    this.addWanted(1, '街头喊单');
    this.audio.success();
    this.ui.toast('喊单成功，大橙子币又冲了一截。监管看了你一眼');
    this.noteTrack('pump', 1);
  }

  tryClaimDrop(forced) {
    const shock = this.shock;
    if (!shock || shock.kind !== 'drop' || shock.taken) return false;
    const here = this.focus();
    if (dist2(here.x, here.z, shock.x, shock.z) > 12) return false;
    if (!forced && this.downTimer > 0) return false;
    shock.taken = true;
    this.usd += 720;
    this.bal.ORNG += 400;
    this.bal.PEEL = (this.bal.PEEL || 0) + 12000;
    this.shocks.claimed += 1;
    this.rep += 6;
    this.walletSig = '';
    this.audio.coin();
    this.ui.toast('空投到手：+$720，ORNG +400，剥了 +12000');
    this.noteTrack('drop', 1);
    this.endShock('claimed');
    return true;
  }

  loseDrop() {
    const shock = this.shock;
    if (!shock || shock.kind !== 'drop' || shock.taken) return;
    const here = this.focus();
    if (dist2(here.x, here.z, shock.x, shock.z) <= 12) {
      this.tryClaimDrop(true);
      return;
    }
    shock.taken = true;
    this.audio.fail();
    this.ui.toast('空投被人抢先拿走了');
    this.endShock('stolen');
  }

  spawnDropRunner(spot) {
    const runner = this.makeNpc('male');
    tintActor(runner.actor, { cloth: '#ffe14a', pants: '#241018', hair: '#1b120d' });
    let x = spot.x + 22;
    let z = spot.z + 26;
    if (inWater(x, z)) {
      x = spot.x - 26;
      z = spot.z + 10;
    }
    runner.x = x;
    runner.z = z;
    runner.shockRunner = true;
    runner.hp = 48;
    runner.team = 'civ';
    runner.alive = true;
    runner.actor.model.position.set(x, 0, z);
    runner.actor.play('Run');
    this.npcs.push(runner);
    this.shock.runner = runner;
  }

  stepShockRunner(npc, dt) {
    const shock = this.shock;
    if (!shock || shock.kind !== 'drop' || shock.taken) {
      npc.shockRunner = false;
      return;
    }
    if (!npc.alive) {
      npc.actor.model.visible = true;
      return;
    }
    const toward = Math.atan2(shock.x - npc.x, shock.z - npc.z);
    this.stepNpc(npc, toward, 5.5, dt);
    npc.actor.model.visible = true;
    locomotion(npc.actor, npc.speed, npc.animLock);
    if (Math.hypot(npc.x - shock.x, npc.z - shock.z) < 1.7) this.loseDrop();
  }

  endShock(why) {
    const shock = this.shock;
    if (!shock) return;
    clearShockMults();
    if (this.crate) this.crate.visible = false;
    if (shock.runner) shock.runner.shockRunner = false;
    if (shock.kind === 'whale' && this.liq?.whale && why === 'quiet') this.endLiq('quiet');
    this.shock = null;
    this.objectiveSig = '';
    if (why === 'expire') {
      if (shock.kind === 'drop') this.ui.toast('空投超时，箱子锁上了');
      else if (shock.kind === 'crash') this.ui.toast('闪崩结束，价格弹回去了');
      else if (shock.kind === 'bull') this.ui.toast('牛市过去了，收益回到平常');
      else if (shock.kind === 'pin') this.ui.toast('插针结束，大橙子币砸回去了');
      else if (shock.kind === 'whale') this.ui.toast('清算车开走了');
      else if (shock.kind === 'nye') this.ui.toast('跨年行情结束，价格回到平常');
      else this.ui.toast('这场拉盘凉了');
    }
    if (why !== 'quiet') this.pushPrices();
  }

  addChainBanner() {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 160;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#140818';
    ctx.fillRect(0, 0, 512, 160);
    ctx.fillStyle = '#ffd15a';
    ctx.fillRect(0, 0, 512, 12);
    ctx.fillRect(0, 148, 512, 12);
    ctx.fillStyle = '#fff4cc';
    ctx.font = '700 68px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('链上竞速', 256, 62);
    ctx.fillStyle = '#7ef6ff';
    ctx.font = '28px sans-serif';
    ctx.fillText('币安娜门口 · 计时一圈', 256, 116);
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    const board = new THREE.Mesh(
      new THREE.PlaneGeometry(14, 2.4),
      new THREE.MeshStandardMaterial({
        map: tex,
        roughness: 0.55,
        metalness: 0.04,
        emissive: 0x2a1408,
        emissiveIntensity: 0.35,
      }),
    );
    board.position.set(0, 4.6, 68);
    const back = board.clone();
    back.position.z = 68.08;
    back.rotation.y = Math.PI;
    const poleMat = new THREE.MeshStandardMaterial({ color: 0x2a241c, roughness: 0.7 });
    const pole = new THREE.Mesh(new THREE.BoxGeometry(0.18, 4.6, 0.18), poleMat);
    pole.position.set(-6.6, 2.3, 68);
    const pole2 = pole.clone();
    pole2.position.x = 6.6;
    this.scene.add(board, back, pole, pole2);
  }

  placeBellRing(spot, radius, on) {
    if (!this.bellRing) {
      const mesh = new THREE.Mesh(
        new THREE.TorusGeometry(6, 0.18, 8, 28),
        new THREE.MeshStandardMaterial({
          color: 0xffd15a,
          emissive: 0xffb000,
          emissiveIntensity: 1.1,
          transparent: true,
          opacity: 0.9,
        }),
      );
      mesh.rotation.x = Math.PI / 2;
      mesh.visible = false;
      this.scene.add(mesh);
      this.bellRing = mesh;
    }
    this.bellRing.visible = !!on;
    if (!on || !spot) return;
    this.bellRing.position.set(spot.x, 0.25, spot.z);
    const scale = Math.max(0.6, radius / 6);
    this.bellRing.scale.set(scale, scale, scale);
    this.bellRing.material.opacity = 0.62 + Math.sin(this.time * 4) * 0.22;
  }

  showMarker(target, text) {
    if (target) {
      this.placeBeacon(target);
      this.goal = target;
    }
    if (text && text !== this.objectiveSig) {
      this.objectiveSig = text;
      this.ui.setObjective(text);
    }
  }

  beginRace(trackId) {
    if (this.race) {
      this.ui.toast('这场还没完');
      return;
    }
    if (this.war || this.raidFight()) {
      this.ui.toast('先把地盘战打完');
      return;
    }
    const track = trackById(trackId);
    if (!track) return;
    if (track.solo && this.guideStep < GUIDE.length) {
      this.ui.toast('先把教程走完，再来发车');
      return;
    }
    if (this.mission) {
      this.ui.toast('先把当前任务做完，再来发车');
      return;
    }
    if (this.fare || this.hail) this.clearFare('比赛开始，乘客先下车');
    let car = this.vehicle;
    if (car && car.kind !== 'car' && car.kind !== 'bike') {
      this.ui.toast('换一辆车或摩托再发车');
      return;
    }
    if (!car) {
      car = this.vehicles.find((item) => item.id === 'flame' && item.personal && !item.ai);
      if (!car) car = this.makeVehicle('flame', track.start.x, track.start.z, track.start.yaw, { personal: true });
      if (!car) {
        this.ui.toast('赛车还在路上，过一会儿再发车');
        return;
      }
      car.hotwired = true;
      this.seatIn(car);
    }
    const yaw = track.start.yaw;
    const rightX = Math.cos(yaw);
    const rightZ = -Math.sin(yaw);
    const backX = -Math.sin(yaw);
    const backZ = -Math.cos(yaw);
    const side = 5.4;
    this.race = {
      track,
      phase: 'count',
      count: 3,
      gate: 0,
      t0: this.time,
      goFlash: 0,
      grid: { x: track.start.x, z: track.start.z, yaw },
      ai: {
        x: track.start.x + rightX * side + backX * 1.2,
        z: track.start.z + rightZ * side + backZ * 1.2,
        yaw,
        i: 0,
        done: false,
        cruise: track.cruise,
        speed: 0,
        gates: track.gates,
      },
    };
    car.x = track.start.x;
    car.z = track.start.z;
    car.yaw = yaw;
    car.speed = 0;
    car.y = 0;
    this.player.x = car.x;
    this.player.z = car.z;
    this.player.y = 0;
    this.camYaw = yaw;
    this.camDist = Math.max(this.camDist, this.layoutMode === 'port' ? 12 : 11);
    this.camPitch = Math.max(0.28, Math.min(this.camPitch, 0.55));
    this.lookSmooth?.set(car.x, 0, car.z);
    if (this.raceAiCar) {
      this.raceAiCar.x = this.race.ai.x;
      this.raceAiCar.z = this.race.ai.z;
      this.raceAiCar.yaw = yaw;
      this.raceAiCar.speed = 0;
      this.raceAiCar.mesh.visible = !track.solo;
    }
    this.objectiveSig = '';
    this.ui.toast(track.solo ? `${track.name} · 冲过黄环，只跟自己的纪录比` : `${track.name} · 踩住油门，冲过黄环`);
    this.audio.resume();
  }

  seatIn(car) {
    this.vehicle = car;
    car.mesh.add(this.actor.model);
    this.actor.play('SitDown', { once: true, hold: true, fade: 0.1 });
    this.camYaw = car.yaw;
  }

  abortRace(reason) {
    if (!this.race) return;
    this.race = null;
    this.ui.setRace('');
    this.raceMarks?.forEach((mesh) => {
      mesh.visible = false;
    });
    if (this.raceAiCar) this.raceAiCar.mesh.visible = false;
    this.objectiveSig = '';
    if (reason) this.ui.toast(reason);
  }

  placeRaceRing(mesh, gate, next) {
    if (!mesh || !gate) return;
    const dx = (next?.x ?? gate.x) - gate.x;
    const dz = (next?.z ?? gate.z) - gate.z;
    const len = Math.hypot(dx, dz);
    mesh.visible = true;
    mesh.position.set(gate.x, 1.35, gate.z);
    mesh.rotation.set(0, len > 0.5 ? Math.atan2(dx, dz) : 0, 0);
  }

  updateStreetRace(dt, here) {
    const race = this.race;
    if (!race) return;
    const track = race.track;
    if (race.phase === 'count') {
      race.count -= dt;
      const n = Math.max(1, Math.min(3, Math.ceil(race.count - 0.001)));
      this.ui.setRace(race.count > 0 ? String(n) : '出发');
      this.showMarker(track.gates[0], `${track.name} · 准备 ${n}`);
      this.placeRaceRing(this.raceMarks[0], track.gates[0], track.gates[1]);
      if (this.raceMarks[1]) this.raceMarks[1].visible = false;
      if (race.count <= 0) {
        race.phase = 'run';
        race.t0 = this.time;
        race.goFlash = 0.7;
        this.ui.setRace('出发');
      }
      return;
    }
    if (!this.vehicle) {
      this.abortRace('下车了，这场作废');
      return;
    }
    race.goFlash = Math.max(0, (race.goFlash || 0) - dt);
    this.ui.setRace(race.goFlash > 0 ? '出发' : '');
    if (!track.solo) {
      stepRacer(race.ai, dt);
      if (this.raceAiCar) {
        this.raceAiCar.x = race.ai.x;
        this.raceAiCar.z = race.ai.z;
        this.raceAiCar.yaw = race.ai.yaw;
        this.raceAiCar.speed = race.ai.speed;
        this.raceAiCar.mesh.visible = true;
      }
    } else if (this.raceAiCar) this.raceAiCar.mesh.visible = false;
    const gate = track.gates[race.gate];
    const after = track.gates[race.gate + 1];
    this.placeRaceRing(this.raceMarks[0], gate, after || gate);
    this.placeRaceRing(this.raceMarks[1], after, track.gates[race.gate + 2] || after);
    if (this.raceMarks[1]) this.raceMarks[1].visible = !!after;
    const phone = this.layoutMode === 'port' || this.layoutMode === 'land';
    const gateR = phone ? (track.gatePhone || track.gate || 10) : (track.gate || 10);
    if (gate && dist2(here.x, here.z, gate.x, gate.z) < gateR * gateR) race.gate += 1;
    const elapsed = Math.max(0, this.time - race.t0);
    if (elapsed > (track.limit || 100)) {
      this.abortRace('超时了，这场不算');
      return;
    }
    if (race.gate < track.gates.length) {
      const place = track.solo ? 0 : (race.ai.done ? 2 : (race.ai.i > race.gate ? 2 : 1));
      const best = this.raceBest[track.id];
      const bestText = best ? ` · 纪录 ${formatRaceTime(best)}` : '';
      const next = track.gates[race.gate];
      const left = next ? Math.max(0, Math.ceil(Math.hypot(here.x - next.x, here.z - next.z))) : 0;
      const placeText = place ? ` · 第${place}` : '';
      this.showMarker(next, `${track.name} ${race.gate + 1}/${track.gates.length} · ${formatRaceTime(elapsed)} · ${left}m${placeText}${bestText}`);
      return;
    }
    this.finishRace(elapsed);
  }

  finishRace(seconds) {
    const race = this.race;
    if (!race) return;
    const track = race.track;
    const place = track.solo ? 1 : (race.ai.done ? 2 : 1);
    const prize = place === 1 ? track.prize.win : track.prize.place;
    const prev = this.raceBest[track.id];
    const rounded = Math.round(seconds * 10) / 10;
    const record = !prev || rounded < prev;
    if (record) this.raceBest[track.id] = rounded;
    this.race = null;
    this.ui.setRace('');
    this.raceMarks?.forEach((mesh) => {
      mesh.visible = false;
    });
    if (this.raceAiCar) this.raceAiCar.mesh.visible = false;
    this.usd += prize;
    const orng = place === 1 ? (track.prize.orng || 0) : 0;
    if (orng) this.bal.ORNG += orng;
    this.rep += place === 1 ? 36 : 14;
    this.finishedJobs.add(track.activity);
    this.walletSig = '';
    this.objectiveSig = '';
    this.audio.success();
    const bestNote = record ? '，新纪录' : (prev ? `，纪录 ${formatRaceTime(prev)}` : '');
    const pay = `+${fmtUsd(prize)}${orng ? `，+${orng} ORNG` : ''}`;
    const headline = track.solo
      ? `${track.name} ${formatRaceTime(rounded)}${bestNote}，${pay}`
      : `${track.name} 第${place}名 ${formatRaceTime(rounded)}${bestNote}，${pay}`;
    this.ui.toast(headline);
    this.noteDaily('race');
    this.noteTrack('race', 1);
    if (track.solo) this.noteTrack('chain', 1);
    else if (place === 1) this.noteTrack('raceWin', 1);
    if (track.id === 'zero') this.noteTrack('zero', 1);
    if (track.id === 'liqrace') this.noteTrack('liqRace', 1);
    if (track.id === 'gas') this.noteTrack('gasRace', 1);
    if (rounded <= track.target) this.noteTrack('hotlap', 1);
  }

  updateLife(dt) {
    if (!this.daily) this.daily = dailyFor(new Date().toISOString().slice(0, 10));
    this.ensureQuests();
    this.signalRed = Math.floor(this.time / 6) % 2 === 0;
    for (const light of this.signals || []) {
      const color = this.signalRed ? 0xff3344 : 0x39ff7a;
      light.lamp.material.color.setHex(color);
      light.lamp.material.emissive.setHex(color);
    }
    const here = this.focus();
    if (this.birds) {
      for (let i = 0; i < 8; i += 1) {
        const a = this.time * 0.7 + i;
        this.birdDummy.position.set(here.x + Math.cos(a) * (18 + i * 3), 14 + (i % 3) * 2, here.z + Math.sin(a * 1.3) * (16 + i));
        this.birdDummy.lookAt(here.x, 12, here.z);
        this.birdDummy.updateMatrix();
        this.birds.setMatrixAt(i, this.birdDummy.matrix);
      }
      this.birds.instanceMatrix.needsUpdate = true;
    }
    if (this.airliner) {
      const a = this.time * 0.08;
      this.airliner.position.set(Math.cos(a) * 220, 48, Math.sin(a) * 180);
      this.airliner.rotation.y = -a;
    }
    if (this.skiff) {
      const t = (this.time * 4) % 180;
      this.skiff.position.set(-420 + t, 0.2, 260);
      this.skiff.rotation.y = Math.PI / 2;
    }
    for (const mark of this.jobMarks || []) {
      const done = this.finishedJobs.has(mark.job.id) && mark.job.kind !== 'atm' && mark.job.kind !== 'guns' && mark.job.kind !== 'clothes' && mark.job.kind !== 'race' && mark.job.kind !== 'photo' && mark.job.kind !== 'liq' && mark.job.kind !== 'seed' && mark.job.kind !== 'heist';
      mark.mesh.visible = !done && Math.hypot(mark.job.x - here.x, mark.job.z - here.z) < 220;
      mark.mesh.rotation.y = this.time;
      mark.mesh.position.y = 2.1 + Math.sin(this.time * 2 + mark.job.x) * 0.15;
      if (mark.job.kind === 'arb') {
        const lit = this.storyChapter >= 13 ? 1.28 + Math.sin(this.time * 3.2) * 0.12 : 1;
        mark.mesh.scale.setScalar(lit);
      }
      if (mark.job.kind === 'nye') {
        const lit = this.storyChapter >= 14 ? 1.28 + Math.sin(this.time * 3.2) * 0.12 : 1;
        mark.mesh.scale.setScalar(lit);
      }
    }
    if (this.race) {
      this.updateStreetRace(dt, here);
      return;
    }
    this.raceMarks?.forEach((mesh) => {
      mesh.visible = false;
    });
    this.ui.setRace('');
    if (this.war || this.raid) return;
    if (this.mission) return;
    if (this.arb) return;
    if (this.nye) return;
    if (this.heist) return;
    if (this.guideStep < GUIDE.length) {
      const step = GUIDE[this.guideStep];
      let done = false;
      if (step.until === 'vehicle') done = !!this.vehicle;
      else if (step.until !== 'interact') done = dist2(here.x, here.z, step.x, step.z) < step.r * step.r;
      if (done) {
        this.guideStep += 1;
        this.ui.toast(this.guideStep >= GUIDE.length ? '教程完成' : '好，下一步');
        if (this.guideStep >= GUIDE.length) {
          this.rep += 40;
          this.audio.success();
        }
      }
    }
    if (this.guideStep < GUIDE.length) {
      const step = GUIDE[this.guideStep];
      this.showMarker(step, step.text);
      return;
    }
    if (this.paintRugMarker()) return;
    const chainMark = chainMarker(this);
    if (chainMark) {
      this.showMarker(chainMark, chainMark.text);
      return;
    }
    if (!this.turfTold) {
      this.turfTold = true;
      this.ui.toast('小地图色块是地盘。走到敌对旗帜按 E 宣战');
    }
    if (this.storyChapter < CHAPTERS.length) {
      const chapter = CHAPTERS[this.storyChapter];
      const who = castById(chapter.giver);
      this.showMarker(who.home, `故事 ${this.storyChapter + 1}/${CHAPTERS.length} · 去找${who.name}`);
      return;
    }
    this.eventTimer -= dt;
    if (this.eventTimer <= 0) {
      this.eventTimer = 70 + this.rng() * 40;
      if (this.rng() > 0.5) {
        this.ui.toast('巨鲸抛售：大橙子币跳水，交易所可以抄底');
        this.goalHint = { name: '去交易所看巨鲸抛售', x: SPOTS.exchange.x, z: SPOTS.exchange.z, r: 6 };
      } else {
        this.ui.toast('有人在街上跑路，追上他');
        this.goalHint = { name: '追上跑路的人', x: here.x + 18, z: here.z + 8, r: 4, id: 'runner' };
      }
    }
    const goal = this.nearestJob(here) || this.goalHint || { name: '按 M 接冷钱包专送', x: SPOTS.kiosk.x, z: SPOTS.kiosk.z, r: 5 };
    const quests = this.progress?.quests?.items || [];
    const paid = quests.filter((item) => item.paid).length;
    const daily = quests.length ? `今日 ${paid}/${quests.length}` : '';
    this.showMarker(goal, `等级 ${this.level()} · 下一步：${goal.name}${daily ? ` · ${daily}` : ''}`);
  }

  nearestJob(here) {
    let best = null;
    let bestD = Infinity;
    for (const job of ACTIVITIES) {
      if (this.finishedJobs.has(job.id) && job.kind !== 'atm' && job.kind !== 'guns' && job.kind !== 'clothes' && job.kind !== 'stunt' && job.kind !== 'race' && job.kind !== 'photo' && job.kind !== 'liq' && job.kind !== 'seed') continue;
      const d = dist2(here.x, here.z, job.x, job.z);
      if (d < bestD) {
        bestD = d;
        best = job;
      }
    }
    return best;
  }

  buildChevrons() {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute([
      0, 0.18, 0.72,
      -0.36, 0.18, -0.42,
      0.36, 0.18, -0.42,
    ], 3));
    geo.computeVertexNormals();
    this.chevrons = [];
    for (let i = 0; i < 8; i += 1) {
      const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({
        color: 0xffd15a,
        transparent: true,
        opacity: 0.45,
        depthWrite: false,
        side: THREE.DoubleSide,
      }));
      mesh.visible = false;
      mesh.renderOrder = 2;
      mesh.frustumCulled = false;
      this.scene.add(mesh);
      this.chevrons.push(mesh);
    }
  }

  placeBeacon(target) {
    if (!target) {
      this.beacon.visible = false;
      return;
    }
    this.beacon.visible = true;
    this.beacon.position.set(target.x, target.y || 0, target.z);
  }

  hideChevrons() {
    for (const mesh of this.chevrons || []) mesh.visible = false;
  }

  placeChevrons(points, here) {
    const meshes = this.chevrons || [];
    if (!this.vehicle || !points || points.length < 2) {
      this.hideChevrons();
      return;
    }
    const samples = sampleRoute(points, 13);
    let n = 0;
    for (const spot of samples) {
      if (n >= meshes.length) break;
      if (Math.hypot(spot.x - here.x, spot.z - here.z) < 9) continue;
      const mesh = meshes[n];
      mesh.visible = true;
      mesh.position.set(spot.x, 0.16, spot.z);
      mesh.rotation.set(0, spot.yaw, 0);
      mesh.material.opacity = Math.max(0.14, 0.48 - n * 0.045);
      n += 1;
    }
    for (let i = n; i < meshes.length; i += 1) meshes[i].visible = false;
  }

  updateGps() {
    const guided = this.beacon?.visible;
    if (!guided) {
      this.routeCount = 0;
      this.routePoints = null;
      this.hideChevrons();
      this.ui.setWaypoint(null);
      return;
    }
    const here = this.focus();
    const goal = this.beacon.position;
    const moved = !this.gpsFrom
      || Math.hypot(here.x - this.gpsFrom.x, here.z - this.gpsFrom.z) > 10
      || Math.hypot(goal.x - (this.gpsGoal?.x || 0), goal.z - (this.gpsGoal?.z || 0)) > 3
      || this.time - (this.gpsAt || 0) > 0.5;
    if (moved && this.world?.roads) {
      this.gpsAt = this.time;
      this.gpsFrom = { x: here.x, z: here.z };
      this.gpsGoal = { x: goal.x, z: goal.z };
      this.routePoints = routeOnRoads(this.world.roads, here.x, here.z, goal.x, goal.z);
      this.routeCount = this.routePoints.length;
    }
    this.placeChevrons(this.routePoints, here);
    const dist = Math.hypot(goal.x - here.x, goal.z - here.z);
    this.ui.setWaypoint({
      angle: Math.atan2(goal.x - here.x, goal.z - here.z) - this.camYaw,
      dist,
    });
    const pulse = 0.5 + Math.sin(this.time * 2.4) * 0.5;
    const shaft = this.beacon.children?.[0];
    const core = this.beacon.children?.[1];
    if (shaft?.material) shaft.material.opacity = 0.34 + pulse * 0.16;
    if (core?.material) core.material.opacity = 0.55 + pulse * 0.25;
    const ring = this.beacon.children?.[2];
    if (ring) ring.rotation.z = this.time * 0.5;
  }

  tryActivity() {
    const here = this.focus();
    const phone = this.phoneLayout();
    for (const job of ACTIVITIES) {
      const reach = phone && job.rPhone ? job.rPhone : job.r;
      if (dist2(here.x, here.z, job.x, job.z) > reach * reach) continue;
      if (job.kind === 'atm') {
        if (this.time < this.atmUse) {
          this.ui.toast('这台 ATM 还在结算');
          return true;
        }
        this.atmUse = this.time + 18;
        const atmPay = this.shock?.kind === 'bull' ? 440 : 220;
        this.usd += atmPay;
        this.rep += 8;
        this.walletSig = '';
        this.noteDaily('atm');
        this.noteTrack('atm', 1);
        this.audio.coin();
        this.ui.toast(`ATM 兑出 $${atmPay}${this.shock?.kind === 'bull' ? ' · 牛市' : ''}`);
        return true;
      }
      if (job.kind === 'race') {
        this.beginRace(job.track);
        return true;
      }
      if (job.kind === 'liq') {
        this.beginLiq();
        return true;
      }
      if (job.kind === 'seed') {
        this.beginSeed();
        return true;
      }
      if (job.kind === 'rug') {
        this.beginRug();
        return true;
      }
      if (job.kind === 'heist') {
        this.beginHeist();
        return true;
      }
      if (job.kind === 'moto') {
        this.beginMoto();
        return true;
      }
      if (job.kind === 'meme') {
        this.beginMeme();
        return true;
      }
      if (job.kind === 'arb') {
        this.beginArb();
        return true;
      }
      if (job.kind === 'nye') {
        this.beginNye();
        return true;
      }
      if (job.kind === 'salvage') {
        this.beginSalvage();
        return true;
      }
      if (job.kind === 'photo') {
        if (this.time < this.photoUse) {
          this.ui.toast('这张还在洗');
          return true;
        }
        this.photoUse = this.time + 20;
        this.usd += 160;
        this.rep += 6;
        this.walletSig = '';
        this.audio.success();
        this.ui.toast('街拍一张，+$160');
        this.noteTrack('photo', 1);
        return true;
      }
      if (job.kind === 'taxi') {
        if (!this.vehicle) {
          this.ui.toast('先上车，再来接这一单');
          return true;
        }
        this.taxi = { drop: job.drop };
        this.finishedJobs.add(job.id);
        this.ui.toast('乘客上车了。送到海滩公寓');
        this.goalHint = { name: '把乘客送到海滩', x: job.drop.x, z: job.drop.z, r: 8, id: 'taxi-drop' };
        return true;
      }
      if (job.kind === 'guns') {
        if (this.usd < 400) {
          this.ui.toast('补弹需要 $400');
          return true;
        }
        this.usd -= 400;
        this.ammo.pistol.res += 36;
        this.ammo.rifle.res += 60;
        this.walletSig = '';
        this.audio.buy();
        this.ui.toast('子弹补上了');
        return true;
      }
      if (job.kind === 'clothes') {
        this.rep += 4;
        this.ui.toast('换了一件更橙的外套');
        this.audio.buy();
        return true;
      }
      if (job.kind === 'gallery') {
        if (this.finishedJobs.has(job.id)) {
          this.ui.toast('画廊已经空了');
          return true;
        }
        this.finishedJobs.add(job.id);
        this.bal.BTC += 0.01;
        this.rep += 22;
        this.wanted = Math.max(this.wanted, 2);
        this.ensurePolice(true);
        this.walletSig = '';
        this.audio.success();
        this.ui.toast('NFT 被你卷走了。SEC 盯上了画廊');
        this.noteTrack('job', 1);
        return true;
      }
      if (job.kind === 'stunt') {
        const fast = Math.abs(this.vehicle?.speed || 0) > 28;
        if (!fast) {
          this.ui.toast('速度不够。冲过这道门再按 E');
          return true;
        }
        this.finishedJobs.add(job.id);
        this.usd += 800;
        this.rep += 18;
        this.walletSig = '';
        this.audio.success();
        this.ui.toast('特技门通过，+$800');
        this.noteTrack('job', 1);
        return true;
      }
    }
    if (this.goalHint?.id === 'taxi-drop' && this.taxi && dist2(here.x, here.z, this.taxi.drop.x, this.taxi.drop.z) < 10 * 10) {
      this.taxi = null;
      this.goalHint = null;
      this.usd += 450;
      this.rep += 16;
      this.walletSig = '';
      this.audio.success();
      this.ui.toast('乘客下车，车费 $450');
      this.noteTrack('job', 1);
      this.noteTrack('taxi', 1);
      return true;
    }
    if (this.goalHint?.id === 'runner' && dist2(here.x, here.z, this.goalHint.x, this.goalHint.z) < 5 * 5) {
      this.goalHint = null;
      this.usd += 300;
      this.rep += 12;
      this.walletSig = '';
      this.ui.toast('追上了跑路的人，搜出 $300');
      return true;
    }
    return false;
  }

  drawMinimap() {
    const ctx = this.ui.minimapCtx;
    const w = this.ui.minimap.width;
    const h = this.ui.minimap.height;
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = '#123226';
    ctx.fillRect(0, 0, w, h);
    const focus = this.focus();
    const scale = 0.42;
    const toX = (x) => w / 2 + (x - focus.x) * scale;
    const toY = (z) => h / 2 + (z - focus.z) * scale;
    ctx.fillStyle = '#1c6e86';
    ctx.fillRect(toX(-600), toY(348), 1200 * scale, 200 * scale);
    ctx.save();
    ctx.globalAlpha = 0.55;
    for (const turf of TURFS) {
      const gang = gangOf(this.ownsTurf(turf.id) ? 'flame' : turf.gang);
      ctx.fillStyle = gang.color;
      ctx.fillRect(
        toX(turf.x - turf.hw),
        toY(turf.z - turf.hd),
        turf.hw * 2 * scale,
        turf.hd * 2 * scale,
      );
    }
    ctx.restore();
    ctx.strokeStyle = 'rgba(230,230,230,0.35)';
    ctx.lineWidth = 2;
    for (const seg of this.world?.roads || []) {
      ctx.beginPath();
      ctx.moveTo(toX(seg.ax), toY(seg.az));
      ctx.lineTo(toX(seg.bx), toY(seg.bz));
      ctx.stroke();
    }
    if (this.routePoints?.length > 1) {
      ctx.strokeStyle = '#ffd15a';
      ctx.lineWidth = 4;
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
      ctx.beginPath();
      this.routePoints.forEach((p, i) => {
        const x = toX(p.x);
        const y = toY(p.z);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
      ctx.stroke();
    } else if (this.beacon?.visible) {
      const ang = Math.atan2(this.beacon.position.x - focus.x, this.beacon.position.z - focus.z);
      ctx.strokeStyle = '#ffd15a';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(w / 2, h / 2);
      ctx.lineTo(w / 2 + Math.sin(ang) * 16, h / 2 + Math.cos(ang) * 16);
      ctx.stroke();
    }
    for (const job of ACTIVITIES) {
      if (job.kind !== 'race') continue;
      ctx.fillStyle = job.track === 'chain' ? '#ffd15a' : job.track === 'zero' ? '#7dffa6' : job.track === 'liqrace' ? '#ff5d7a' : job.track === 'gas' ? '#3df0ff' : '#ff4fa3';
      ctx.beginPath();
      ctx.arc(toX(job.x), toY(job.z), job.track === 'chain' ? 6 : 5, 0, Math.PI * 2);
      ctx.fill();
    }
    for (const turf of TURFS) {
      if (turf.home) continue;
      const active = this.war?.id === turf.id || this.raid?.id === turf.id;
      ctx.fillStyle = active ? '#fff6ea' : '#1a1020';
      ctx.fillRect(toX(turf.flag.x) - 2, toY(turf.flag.z) - 2, 4, 4);
    }
    if (this.race?.track) {
      ctx.fillStyle = '#ffe14a';
      for (const gate of this.race.track.gates) {
        ctx.fillRect(toX(gate.x) - 2, toY(gate.z) - 2, 4, 4);
      }
    }
    if (this.mission?.id === 'story-bell') {
      const chapter = CHAPTERS.find((item) => item.id === 'story-bell');
      const spot = this.mission.phase === 'run' ? chapter.back : chapter.bell;
      ctx.fillStyle = '#ffd15a';
      ctx.beginPath();
      ctx.arc(toX(spot.x), toY(spot.z), 6, 0, Math.PI * 2);
      ctx.fill();
    }
    if (this.heist) {
      const nextScout = this.heist.phase === 'scout'
        ? HEIST.scout.find((spot) => !this.heist.scouted.includes(spot.id))
        : null;
      const spot = this.heist.phase === 'run' ? HEIST.drop : (nextScout || HEIST);
      ctx.fillStyle = '#f0c14a';
      ctx.beginPath();
      ctx.arc(toX(spot.x), toY(spot.z), 5, 0, Math.PI * 2);
      ctx.fill();
    }
    if (this.moto) {
      const spot = MOTO.stops[this.moto.stop] || MOTO.stops[0];
      ctx.fillStyle = '#ff8a1e';
      ctx.beginPath();
      ctx.arc(toX(spot.x), toY(spot.z), 5, 0, Math.PI * 2);
      ctx.fill();
    }
    if (this.mission?.id === 'story-meme') {
      const chapter = CHAPTERS.find((item) => item.id === 'story-meme');
      const spot = this.memeStorySpot(chapter, this.mission);
      if (spot) {
        ctx.fillStyle = '#ff4fad';
        ctx.beginPath();
        ctx.arc(toX(spot.x), toY(spot.z), 6, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (this.meme) {
      const spot = this.meme.stop < MEME.stops.length ? MEME.stops[this.meme.stop] : MEME;
      ctx.fillStyle = '#ff4fad';
      ctx.beginPath();
      ctx.arc(toX(spot.x), toY(spot.z), 5, 0, Math.PI * 2);
      ctx.fill();
    }
    if (this.mission?.id === 'story-arb') {
      const chapter = CHAPTERS.find((item) => item.id === 'story-arb');
      const spot = this.mission.phase === 'run' ? chapter.end : chapter.start;
      ctx.fillStyle = '#7dffa6';
      ctx.beginPath();
      ctx.arc(toX(spot.x), toY(spot.z), 6, 0, Math.PI * 2);
      ctx.fill();
    } else if (this.arb) {
      const spot = this.arb.phase === 'run' ? this.arb.to : this.arb.from;
      ctx.fillStyle = '#7dffa6';
      ctx.beginPath();
      ctx.arc(toX(spot.x), toY(spot.z), 5, 0, Math.PI * 2);
      ctx.fill();
    }
    if (this.mission?.id === 'story-nye') {
      const chapter = CHAPTERS.find((item) => item.id === 'story-nye');
      const spot = this.mission.phase === 'run' ? chapter.back : this.mission.phase === 'grab' ? chapter.drop : chapter.bell;
      ctx.fillStyle = '#ffe14a';
      ctx.beginPath();
      ctx.arc(toX(spot.x), toY(spot.z), 6, 0, Math.PI * 2);
      ctx.fill();
    } else if (this.nye) {
      const spot = this.nye.phase === 'run' ? NYE.desk : this.nye.phase === 'grab' ? NYE.drop : NYE.desk;
      ctx.fillStyle = '#ffe14a';
      ctx.beginPath();
      ctx.arc(toX(spot.x), toY(spot.z), 5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#7dffa6';
    ctx.fillRect(toX(CUSTOMS.x) - 3, toY(CUSTOMS.z) - 3, 6, 6);
    if (this.shock) {
      ctx.fillStyle = this.shock.kind === 'crash' ? '#ff5d7a' : this.shock.kind === 'pump' || this.shock.kind === 'nye' ? '#ff4fa3' : '#3df0ff';
      ctx.beginPath();
      ctx.arc(toX(this.shock.x), toY(this.shock.z), 5, 0, Math.PI * 2);
      ctx.fill();
    }
    if (this.hail) {
      ctx.fillStyle = '#ff8a1e';
      ctx.fillRect(toX(this.hail.x) - 3, toY(this.hail.z) - 3, 6, 6);
    }
    if (this.fare?.phase === 'drop') {
      ctx.fillStyle = '#3df0ff';
      ctx.beginPath();
      ctx.arc(toX(this.fare.dest.x), toY(this.fare.dest.z), 5, 0, Math.PI * 2);
      ctx.fill();
    }
    if (this.seed?.phase === 'chase' && this.seedCar) {
      ctx.fillStyle = '#d7b4ff';
      ctx.fillRect(toX(this.seedCar.x) - 3, toY(this.seedCar.z) - 3, 6, 6);
    } else if (this.seed?.phase === 'drop') {
      ctx.fillStyle = '#7dffa6';
      ctx.beginPath();
      ctx.arc(toX(SEED_DROP.x), toY(SEED_DROP.z), 5, 0, Math.PI * 2);
      ctx.fill();
    }
    if (this.rug?.phase === 'drive' && this.rugCar) {
      ctx.fillStyle = '#ffc14a';
      ctx.fillRect(toX(this.rugCar.x) - 3, toY(this.rugCar.z) - 3, 6, 6);
    } else if (this.rug?.phase === 'dock' && this.rugBoat) {
      ctx.fillStyle = '#3df0ff';
      ctx.fillRect(toX(this.rugBoat.x) - 3, toY(this.rugBoat.z) - 3, 6, 6);
    } else if (this.rug?.phase === 'sea') {
      ctx.fillStyle = '#3df0ff';
      ctx.beginPath();
      ctx.arc(toX(RUG_BUOY.x), toY(RUG_BUOY.z), 5, 0, Math.PI * 2);
      ctx.fill();
    }
    if (this.beacon?.visible) {
      ctx.fillStyle = '#ff8a1e';
      ctx.beginPath();
      ctx.arc(toX(this.beacon.position.x), toY(this.beacon.position.z), 4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#3df0ff';
    for (const venue of VENUES) {
      const x = toX(venue.x);
      const y = toY(venue.z);
      if (x < 3 || y < 3 || x > w - 3 || y > h - 3) continue;
      ctx.fillRect(x - 2, y - 2, 4, 4);
    }
    ctx.fillStyle = '#ff4fad';
    for (const project of PROJECTS) {
      const x = toX(project.x);
      const y = toY(project.z);
      if (x < 3 || y < 3 || x > w - 3 || y > h - 3) continue;
      ctx.beginPath();
      ctx.arc(x, y, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#ffd56a';
    for (const person of CAST) {
      ctx.beginPath();
      ctx.arc(toX(person.home.x), toY(person.home.z), person.id === CHAPTERS[this.storyChapter]?.giver ? 4 : 2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#7dffa6';
    for (const remote of this.remotes.values()) {
      ctx.fillRect(toX(remote.x) - 2, toY(remote.z) - 2, 4, 4);
    }
    if (this.giftBags?.length) {
      ctx.fillStyle = '#ff4d6a';
      for (const bag of this.giftBags) {
        ctx.fillRect(toX(bag.x) - 3, toY(bag.z) - 3, 6, 6);
      }
    }
    ctx.save();
    ctx.translate(w / 2, h / 2);
    ctx.rotate(-this.camYaw);
    ctx.fillStyle = '#fff6ea';
    ctx.beginPath();
    ctx.moveTo(0, -7);
    ctx.lineTo(5, 6);
    ctx.lineTo(-5, 6);
    ctx.fill();
    ctx.restore();
  }

  saveUserId() {
    return this.session && this.profile && !this.asGuest ? this.session.user.id : null;
  }

  displayName() {
    return this.profile && !this.asGuest ? this.profile.nickname : '游客';
  }

  colorFor(nick) {
    const palette = ['#ff6a14', '#ff4fad', '#3df0ff', '#ffe14a', '#7dffa6', '#8aa4ff', '#ff5a6a'];
    let hash = 0;
    for (const ch of nick) hash = (hash * 33 + ch.codePointAt(0)) >>> 0;
    return palette[hash % palette.length];
  }

  netWorth() {
    const prices = getPrices();
    const hot = COINS.reduce((sum, coin) => sum + (this.bal[coin.id] || 0) * (prices[coin.id] || 0), this.usd);
    return hot + chainWorth(this.chain, prices);
  }

  resetProgress() {
    this.usd = STARTING.usd;
    this.bal = fillBal(STARTING.bal);
    this.chain = emptyChain();
    this.venueId = 'biana';
    this.ownedCars = new Set(['sedan']);
    this.ownedProps = new Set();
    this.customs = emptyCustoms();
    this.applyFleetLook();
    this.done = new Set();
    this.collected = new Set();
    this.wanted = 0;
    this.mission = null;
    this.guideStep = 0;
    this.rep = 0;
    this.finishedJobs = new Set();
    this.race = null;
    this.raceBest = {};
    this.salvageBest = 0;
    this.endSalvage('quiet');
    this.arbRuns = 0;
    this.heistRuns = 0;
    this.nyeRuns = 0;
    this.nyeClock = 0;
    this.heistClock = 0;
    this.endArb('quiet');
    this.endNye('quiet');
    this.heist = null;
    this.hideHeistLock();
    this.showHeistScout(false);
    if (this.heistCar) {
      this.heistCar.mesh.visible = false;
      this.heistCar.speed = 0;
    }
    this.turf = readTurf(null);
    this.shocks = readShocks(null);
    this.endShock('quiet');
    this.shockClock = 22;
    this.war = null;
    this.raid = null;
    this.raidClock = 110;
    this.turfPay = 0;
    this.abortTurf('');
    this.refreshFlags();
    this.ui.setRace('');
    this.taxi = null;
    this.clearFare('');
    this.fareClock = 14;
    this.goalHint = null;
    this.storyChapter = 0;
    this.daily = dailyFor(new Date().toISOString().slice(0, 10));
    this.progress = restoreProgress(null);
    this.progress.stats.turfHeld = this.turf.owned.size;
    this.driveBuf = 0;
    this.player.hp = 100;
    this.player.armor = 25;
    this.weapon = 'fist';
    this.ammo.pistol = { mag: 12, res: 48 };
    this.ammo.rifle = { mag: 30, res: 90 };
    setOrngMult(1);
  }

  refreshIdentity() {
    const name = this.displayName();
    const online = this.onlineCount > 0 ? `在线 ${this.onlineCount}` : '单机';
    this.ui.setIdentity(`${name} · ${online}`);
    if (this.localTag && this.localTag.userData.tagText !== name) {
      this.localTag.removeFromParent();
      this.localTag.material.map?.dispose();
      this.localTag.material.dispose();
      this.localTag = makeNameTag(name, this.profile?.avatar_color || '#ff6a14');
      this.actor?.model.add(this.localTag);
    }
  }

  refreshAccountLine() {
    const loggedIn = !!(this.session && this.profile);
    this.ui.setAccountLine(
      loggedIn ? `已登录：${this.profile.nickname}。新游戏和继续会记入排行榜。` : '还没登录。游客进度只留在这台设备。',
      loggedIn,
    );
    const slot = loggedIn ? this.session.user.id : null;
    this.ui.setContinueEnabled(!!loadSave(slot) || !!(loggedIn && this.scoreFloor));
    this.refreshIdentity();
  }

  async bindAccount() {
    const { cloud } = await this.ensureCloud();
    this.cloud = cloud;
    const { data } = await cloud.auth.getSession();
    this.session = data.session || null;
    if (this.session) await this.ensureProfile();
    this.refreshAccountLine();
    cloud.auth.onAuthStateChange(async (_event, session) => {
      this.session = session;
      if (session) await this.ensureProfile();
      else {
        this.profile = null;
        this.asGuest = true;
        this.scoreFloor = null;
        this.leavePresence();
      }
      this.refreshAccountLine();
    });
  }

  async ensureProfile() {
    const user = this.session?.user;
    if (!user) return;
    const { fetchProfile, fetchScore, validNick, createProfile } = await this.ensureCloud();
    const got = await fetchProfile(user.id);
    if (got.profile) {
      this.profile = got.profile;
      const score = await fetchScore(user.id);
      this.scoreFloor = score.score || this.scoreFloor;
      return;
    }
    const nick = validNick(user.user_metadata?.nickname || '');
    if (nick) {
      const made = await createProfile(user.id, nick, this.colorFor(nick));
      if (made.profile) {
        this.profile = made.profile;
        return;
      }
      this.ui.showAuth('nick', made.error || '这个昵称已经被占用。');
      return;
    }
    this.ui.showAuth('nick', '先取一个别人没用过的昵称。');
  }

  async submitAuth(form) {
    const cloudApi = await this.ensureCloud();
    if (form.mode === 'nick') {
      const nick = cloudApi.validNick(form.nickname);
      if (!nick || !this.session?.user) {
        this.ui.showAuth('nick', '昵称要 2 到 16 个字，不要带空格。');
        return { error: 'nick' };
      }
      const made = await cloudApi.createProfile(this.session.user.id, nick, this.colorFor(nick));
      if (made.error) {
        this.ui.showAuth('nick', made.error);
        return made;
      }
      this.profile = made.profile;
      this.asGuest = false;
      this.ui.hideAuth();
      this.refreshAccountLine();
      this.ui.toast(`昵称定了：${nick}`);
      return made;
    }
    if (form.mode === 'register') {
      const nick = cloudApi.validNick(form.nickname);
      if (!nick) {
        this.ui.showAuth('register', '注册时就要定昵称，2 到 16 个字。');
        return { error: 'nick' };
      }
      if (!form.password || form.password.length < 6) {
        this.ui.showAuth('register', '密码至少 6 位。');
        return { error: 'password' };
      }
      const result = await cloudApi.signUp(form.email, form.password, nick);
      if (result.error) {
        this.ui.showAuth('register', result.error);
        return result;
      }
      if (result.confirm || !result.session) {
        this.ui.showAuth('login', '请到邮箱点确认链接，然后再登录。确认后会回到游戏页面。');
        return result;
      }
      this.session = result.session;
      this.asGuest = false;
      await this.ensureProfile();
      if (this.profile) this.ui.hideAuth();
      this.refreshAccountLine();
      this.ui.toast('注册成功');
      return result;
    }
    const result = await cloudApi.signIn(form.email, form.password);
    if (result.error) {
      this.ui.showAuth('login', result.error);
      return result;
    }
    this.session = result.session;
    this.asGuest = false;
    await this.ensureProfile();
    if (this.profile) this.ui.hideAuth();
    this.refreshAccountLine();
    this.ui.toast(this.profile ? `欢迎回来，${this.profile.nickname}` : '登录成功');
    return result;
  }

  async logout() {
    const { signOut } = await this.ensureCloud();
    await signOut();
    this.session = null;
    this.profile = null;
    this.asGuest = true;
    this.scoreFloor = null;
    this.leavePresence();
    this.refreshAccountLine();
    if (this.mode !== 'title') this.setMode('title');
    this.ui.toast('已退出登录');
  }

  playGuest() {
    this.asGuest = true;
    this.leavePresence();
    const data = loadSave(null);
    if (data) {
      this.applySave(data);
      this.setMode('play');
      this.refreshIdentity();
      this.ui.toast('以游客身份继续，进度只留在这台设备');
      return;
    }
    this.confirmNew = true;
    this.resetProgress();
    if (this.vehicle) this.exitVehicle();
    this.teleport(SPOTS.spawn.x, SPOTS.spawn.z, 0);
    this.setMode('play');
    this.refreshIdentity();
    this.save();
    this.ui.toast('以游客身份开始，进度只留在这台设备');
  }

  applyCloudFloor() {
    const row = this.scoreFloor;
    if (!row || this.asGuest) return;
    if ((row.story_chapter || 0) > this.storyChapter) this.storyChapter = row.story_chapter;
    if ((row.reputation || 0) > this.rep) this.rep = row.reputation;
    const net = Number(row.net_worth || 0);
    const local = this.netWorth();
    if (net > local + 1) this.usd += net - local;
    this.walletSig = '';
  }

  async syncScore() {
    if (!this.session || !this.profile || this.asGuest || !this.ready || this.mode === 'boot') return;
    const floor = this.scoreFloor || {};
    const row = {
      user_id: this.session.user.id,
      net_worth: Math.max(Math.round(this.netWorth()), Math.round(Number(floor.net_worth || 0))),
      reputation: Math.max(this.rep | 0, floor.reputation || 0),
      level: Math.max(this.level(), floor.level || 1),
      missions_done: Math.max(this.done.size + this.storyChapter, floor.missions_done || 0),
      story_chapter: Math.max(this.storyChapter, floor.story_chapter || 0),
      updated_at: new Date().toISOString(),
    };
    const { pushScore } = await this.ensureCloud();
    const result = await pushScore(row);
    if (!result.error) this.scoreFloor = row;
  }

  async prefetchBoard() {
    try {
      const { fetchBoard } = await this.ensureCloud();
      const result = await fetchBoard('net_worth');
      if (!result.error) {
        this.boardCache = this.boardCache || {};
        this.boardCache.net_worth = { rows: result.rows || [], rank: null };
      }
    } catch {
      /* board stays on-demand */
    }
  }

  async openBoard(tab = 'net_worth') {
    this.boardReturn = this.mode === 'title' || this.mode === 'pause' ? this.mode : 'play';
    this.mode = 'board';
    this.input.exitLock();
    const token = (this.boardToken || 0) + 1;
    this.boardToken = token;
    const cached = this.boardCache?.[tab];
    this.ui.showBoard({
      tab,
      rows: cached?.rows || [],
      error: '',
      loading: !cached?.rows?.length,
      me: this.profile?.nickname || '',
      rank: cached?.rank || null,
    });
    try {
      const { fetchBoard, fetchRank } = await this.ensureCloud();
      let result = await fetchBoard(tab);
      if (result.error) result = await fetchBoard(tab);
      let rank = cached?.rank || null;
      if (this.profile && !this.asGuest) {
        const mine = (result.rows || []).findIndex((row) => row.nickname === this.profile.nickname);
        if (mine >= 0) rank = mine + 1;
        else {
          const value = tab === 'reputation' ? this.rep : tab === 'level' ? this.level() : this.netWorth();
          const placed = await fetchRank(tab, value);
          rank = placed.rank;
        }
      }
      if (token !== this.boardToken || this.mode !== 'board') return;
      if (!result.error) {
        this.boardCache = this.boardCache || {};
        this.boardCache[tab] = { rows: result.rows || [], rank };
      }
      this.ui.showBoard({
        tab,
        rows: result.rows || cached?.rows || [],
        error: result.error || '',
        loading: false,
        me: this.profile?.nickname || '',
        rank,
      });
    } catch {
      if (token !== this.boardToken || this.mode !== 'board') return;
      this.ui.showBoard({
        tab,
        rows: cached?.rows || [],
        error: '排行榜暂时读不到，稍后再试',
        loading: false,
        me: this.profile?.nickname || '',
        rank: cached?.rank || null,
      });
    }
  }

  closeBoard() {
    this.boardToken = (this.boardToken || 0) + 1;
    this.ui.hideBoard();
    const back = this.boardReturn || 'play';
    this.boardReturn = 'play';
    this.setMode(back);
  }

  async joinPresence() {
    this.leavePresence();
    if (!this.session || !this.profile || this.asGuest) return;
    const { joinWorld } = await this.ensureCloud();
    const channel = joinWorld(
      this.session.user.id,
      (pose) => this.onPose(pose),
      (state) => this.onPresence(state),
      (bag) => this.onGiftBag(bag),
    );
    this.worldChannel = channel;
    channel.subscribe((status) => {
      if (status === 'SUBSCRIBED') this.sendPose(true);
    });
  }

  leavePresence() {
    if (this.worldChannel) {
      this.cloud?.removeChannel(this.worldChannel);
      this.worldChannel = null;
    }
    for (const remote of this.remotes.values()) this.disposeRemote(remote);
    this.remotes.clear();
    this.onlineCount = this.session && this.profile && !this.asGuest ? 1 : 0;
  }

  sendPose(track = false) {
    if (!this.worldChannel || !this.session || !this.profile) {
      this.emote = '';
      this.say = '';
      return;
    }
    const here = this.focus();
    const payload = {
      id: this.session.user.id,
      nick: this.profile.nickname,
      color: this.profile.avatar_color || '#ff6a14',
      x: Math.round(here.x * 10) / 10,
      z: Math.round(here.z * 10) / 10,
      y: Math.round((here.y || 0) * 10) / 10,
      yaw: Math.round((this.vehicle?.yaw ?? this.player.yaw) * 100) / 100,
      v: this.vehicle?.kind || '',
      e: this.emote || '',
      say: this.say || '',
    };
    this.worldChannel.send({ type: 'broadcast', event: 'pose', payload });
    if (track) this.worldChannel.track(payload);
    this.emote = '';
    this.say = '';
  }

  shout() {
    if (this.mode !== 'play' || !this.actor) return;
    const lines = ['冲', '归零', '别追高', '上车', '红包来了', '这把稳'];
    const line = lines[(this.shoutI || 0) % lines.length];
    this.shoutI = (this.shoutI || 0) + 1;
    this.shoutUntil = this.time + 3.4;
    this.say = line;
    this.paintSay(this.saySprite, line);
    this.noteTrack('chat', 1);
    this.sendPose(true);
  }

  tossGift() {
    if (this.mode !== 'play') return;
    if (!this.session || !this.profile || this.asGuest || !this.worldChannel) {
      this.ui.toast('登录后才能给附近的人发红包');
      return;
    }
    if (this.time < (this.giftClock || 0)) {
      this.ui.toast(`红包还在冷却，${Math.ceil(this.giftClock - this.time)} 秒`);
      return;
    }
    const amt = 180;
    if (this.usd < amt) {
      this.ui.toast('现金不够发红包');
      return;
    }
    this.usd -= amt;
    this.walletSig = '';
    this.giftClock = this.time + 16;
    const here = this.focus();
    const bag = {
      id: `${this.session.user.id}-${Math.round(this.time * 10)}`,
      from: this.session.user.id,
      nick: this.profile.nickname,
      x: Math.round(here.x * 10) / 10,
      z: Math.round(here.z * 10) / 10,
      amt,
      life: 24,
    };
    this.spawnGiftBag(bag, true);
    this.worldChannel.send({ type: 'broadcast', event: 'bag', payload: bag });
    this.noteTrack('gift', 1);
    this.ui.toast('红包扔在地上了');
  }

  paintSay(sprite, text) {
    if (!sprite) return;
    const canvas = sprite.userData.canvas;
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = 'rgba(28, 10, 22, 0.9)';
    ctx.fillRect(16, 28, 480, 72);
    ctx.fillStyle = '#ffe7a8';
    ctx.font = '700 46px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(text || '').slice(0, 8), 256, 66);
    sprite.userData.texture.needsUpdate = true;
    sprite.userData.line = text;
    sprite.visible = true;
  }

  makeSayBubble() {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 128;
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture, transparent: true, depthTest: false }));
    sprite.scale.set(1.8, 0.45, 1);
    sprite.position.set(0, 3.2, 0);
    sprite.visible = false;
    sprite.renderOrder = 14;
    sprite.userData.canvas = canvas;
    sprite.userData.texture = texture;
    return sprite;
  }

  spawnGiftBag(bag, mine) {
    if (!bag?.id || this.giftBags?.some((item) => item.id === bag.id)) return;
    const mesh = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.32),
      new THREE.MeshStandardMaterial({ color: 0xff4d6a, emissive: 0xff2244, emissiveIntensity: 0.7, roughness: 0.35 }),
    );
    mesh.position.set(bag.x || 0, 0.75, bag.z || 0);
    this.scene.add(mesh);
    this.giftBags = this.giftBags || [];
    this.giftBags.push({
      id: bag.id,
      from: bag.from || '',
      nick: bag.nick || '玩家',
      x: bag.x || 0,
      z: bag.z || 0,
      amt: Math.max(1, Math.min(500, Number(bag.amt) || 180)),
      mine: !!mine,
      until: this.time + Math.max(8, Math.min(40, Number(bag.life) || 24)),
      mesh,
    });
  }

  onGiftBag(bag) {
    if (!bag || bag.from === this.session?.user?.id) return;
    this.spawnGiftBag(bag, false);
  }

  tickGifts(dt) {
    if (!this.giftBags?.length) return;
    const here = this.focus();
    const reach = this.phoneLayout() ? 3.6 : 2.4;
    const left = [];
    for (const bag of this.giftBags) {
      bag.mesh.rotation.y += dt * 2.2;
      bag.mesh.position.y = 0.75 + Math.sin(this.time * 3) * 0.1;
      const mine = bag.mine || bag.from === this.session?.user?.id;
      const near = dist2(here.x, here.z, bag.x, bag.z) <= reach * reach;
      if (!mine && near && this.mode === 'play') {
        this.usd += bag.amt;
        this.walletSig = '';
        this.audio.coin();
        this.ui.toast(`${bag.nick} 的红包 +${fmtUsd(bag.amt)}`);
        bag.mesh.removeFromParent();
        continue;
      }
      if (this.time > bag.until) {
        bag.mesh.removeFromParent();
        if (mine) this.ui.toast('没人捡，红包散了');
        continue;
      }
      left.push(bag);
    }
    this.giftBags = left;
  }

  sendEmote() {
    this.emote = 'wave';
    this.waveUntil = this.time + 1.6;
    this.actor?.play('Wave', { once: true, fade: 0.08 });
    this.animLock = 1.1;
    this.sendPose(true);
  }

  onPresence(state) {
    const ids = Object.keys(state || {});
    this.onlineCount = Math.max(ids.length, 1);
    this.refreshIdentity();
    for (const id of ids) {
      if (id === this.session?.user?.id) continue;
      const meta = state[id]?.[0];
      if (meta) this.onPose({ ...meta, id });
    }
  }

  onPose(pose) {
    if (!pose?.id || pose.id === this.session?.user?.id) return;
    let remote = this.remotes.get(pose.id);
    if (!remote) {
      if (this.remotes.size >= this.remoteCap) return;
      remote = this.createRemote(pose);
      this.remotes.set(pose.id, remote);
    }
    remote.tx = pose.x || 0;
    remote.tz = pose.z || 0;
    remote.ty = pose.y || 0;
    remote.tyaw = pose.yaw || 0;
    remote.nick = pose.nick || remote.nick;
    remote.kind = pose.v || '';
    remote.seen = this.time;
    if (!remote.ready) {
      remote.x = remote.tx;
      remote.z = remote.tz;
      remote.y = remote.ty;
      remote.yaw = remote.tyaw;
      remote.ready = true;
    }
    if (pose.e === 'wave') {
      remote.actor.play('Wave', { once: true, fade: 0.1 });
      remote.waveUntil = this.time + 1.6;
    }
    if (pose.say) {
      remote.sayUntil = this.time + 3.4;
      this.paintSay(remote.say, pose.say);
    }
    if (remote.tag && remote.tag.userData.tagText !== remote.nick) {
      remote.tag.removeFromParent();
      remote.tag.material.map?.dispose();
      remote.tag.material.dispose();
      remote.tag = makeNameTag(remote.nick, pose.color || '#ffd7a8');
      (remote.car || remote.actor.model).add(remote.tag);
    }
    this.syncRemoteRide(remote);
  }

  createRemote(pose) {
    const actor = createActor(this.assets.people.male);
    tintActor(actor, { cloth: pose.color || '#8aa4ff', pants: '#1c2433', hair: '#1b120d' });
    const tag = makeNameTag(pose.nick || '玩家', pose.color || '#ffd7a8');
    const wave = makeWaveMark();
    const say = this.makeSayBubble();
    actor.model.add(tag, wave, say);
    this.scene.add(actor.model);
    actor.play('Idle');
    return {
      id: pose.id,
      actor,
      tag,
      wave,
      say,
      car: null,
      shown: '',
      nick: pose.nick || '玩家',
      kind: '',
      x: pose.x || 0,
      z: pose.z || 0,
      y: pose.y || 0,
      yaw: pose.yaw || 0,
      tx: pose.x || 0,
      tz: pose.z || 0,
      ty: pose.y || 0,
      tyaw: pose.yaw || 0,
      seen: this.time,
      ready: false,
    };
  }

  syncRemoteRide(remote) {
    if (remote.shown === remote.kind) return;
    if (remote.car) {
      this.scene.add(remote.actor.model);
      remote.actor.model.scale.setScalar(1);
      remote.car.removeFromParent();
      remote.car = null;
    }
    remote.shown = remote.kind;
    if (!remote.kind) return;
    const key = ['bike', 'boat', 'heli', 'plane'].includes(remote.kind) ? remote.kind : 'sedan';
    const mesh = this.templates[key]?.clone(true);
    if (!mesh) return;
    mesh.traverse((obj) => {
      if (obj.isMesh) obj.castShadow = false;
    });
    this.scene.add(mesh);
    mesh.add(remote.actor.model);
    const fit = key === 'sedan' ? 0.36 : 1;
    remote.actor.model.scale.setScalar(fit);
    remote.actor.model.position.set(0, key === 'bike' ? 0.55 : (key === 'sedan' ? 0.06 : 0.15), key === 'sedan' ? 0.18 : 0.05);
    remote.tag.position.y = 3.2;
    remote.car = mesh;
  }

  disposeRemote(remote) {
    remote.car?.removeFromParent();
    remote.actor.model.removeFromParent();
  }

  updateRemotes(dt) {
    const k = 1 - Math.exp(-8 * Math.max(dt, 0.001));
    for (const [id, remote] of this.remotes) {
      if (this.time - remote.seen > 8) {
        this.disposeRemote(remote);
        this.remotes.delete(id);
        continue;
      }
      remote.x += (remote.tx - remote.x) * k;
      remote.z += (remote.tz - remote.z) * k;
      remote.y += (remote.ty - remote.y) * k;
      remote.yaw += angNorm(remote.tyaw - remote.yaw) * Math.min(1, dt * 8);
      const speed = Math.hypot(remote.tx - remote.x, remote.tz - remote.z);
      if (remote.car) {
        remote.car.position.set(remote.x, remote.y, remote.z);
        remote.car.rotation.y = remote.yaw;
      } else {
        remote.actor.model.position.set(remote.x, remote.y, remote.z);
        remote.actor.model.rotation.y = remote.yaw;
        if (remote.tag) remote.tag.position.y = 2.62;
      }
      if (remote.wave) remote.wave.visible = this.time < (remote.waveUntil || 0);
      if (remote.say) remote.say.visible = this.time < (remote.sayUntil || 0);
      locomotion(remote.actor, remote.car ? 0 : Math.min(6, speed * 8), 0);
      remote.actor.mixer.update(dt);
    }
  }

  spawnStoryCast() {
    this.storyCast = CAST.map((person) => {
      const npc = this.makeNpc(person.pack);
      npc.team = 'story';
      npc.castId = person.id;
      npc.name = person.name;
      npc.x = person.home.x;
      npc.z = person.home.z;
      npc.yaw = Math.PI;
      tintActor(npc.actor, person);
      addAccessory(npc.actor, person.hat);
      npc.actor.model.add(makeNameTag(person.name, person.cloth));
      npc.actor.play('Idle');
      this.npcs.push(npc);
      return npc;
    });
  }

  tryStoryTalk() {
    const here = this.focus();
    const npc = (this.storyCast || []).find((item) => dist2(here.x, here.z, item.x, item.z) < 16);
    if (!npc) return false;
    const person = castById(npc.castId);
    const chapter = CHAPTERS[this.storyChapter];
    if (this.mission) {
      this.ui.toast('先把眼前这单做完');
      return true;
    }
    if (!chapter || chapter.giver !== npc.castId) {
      this.noteTalk();
      this.playCutscene([{ who: person.name, text: person.blurb }], person.cloth, () => this.setMode('play'));
      return true;
    }
    this.noteTalk();
    if (this.guideStep < GUIDE.length) {
      this.ui.toast('先跟着橙色光柱做完教程');
      return true;
    }
    this.beginChapter(chapter);
    return true;
  }

  beginChapter(chapter) {
    const person = castById(chapter.giver);
    this.playCutscene(chapter.intro, person.cloth, () => {
      this.endShock('quiet');
      this.endNye('quiet');
      this.mission = {
        id: chapter.id,
        phase: 'go',
        got: chapter.bags ? chapter.bags.map(() => false) : chapter.signals ? chapter.signals.map(() => false) : null,
        gate: 0,
        held: 0,
        left: 0,
      };
      if (chapter.kind === 'raid') this.ensureGetaway(chapter);
      if (chapter.wanted) {
        this.wanted = Math.max(this.wanted, chapter.wanted);
        this.ensurePolice(true);
      }
      this.objectiveSig = '';
      this.setMode('play');
      this.ui.toast(chapter.title);
    });
  }

  playCutscene(lines, color, done) {
    this.cutscene = { lines, i: 0, color, done };
    this.mode = 'cutscene';
    this.input.exitLock();
    this.ui.showCutscene(lines[0], color);
  }

  advanceCutscene() {
    if (!this.cutscene) return;
    this.cutscene.i += 1;
    const line = this.cutscene.lines[this.cutscene.i];
    if (!line) {
      const done = this.cutscene.done;
      this.cutscene = null;
      this.ui.hideCutscene();
      done?.();
      return;
    }
    const who = CAST.find((item) => item.name === line.who);
    this.ui.showCutscene(line, who?.cloth || this.cutscene.color);
  }

  storyInteract() {
    const chapter = CHAPTERS.find((item) => item.id === this.mission?.id);
    if (!chapter || chapter.kind !== 'pump') return false;
    const here = this.focus();
    if (dist2(here.x, here.z, chapter.spot.x, chapter.spot.z) > chapter.spot.r ** 2) return false;
    this.finishStory(chapter);
    return true;
  }

  updateStoryMission(mission, dt = 0) {
    const chapter = CHAPTERS.find((item) => item.id === mission.id);
    if (!chapter) return;
    const here = this.focus();
    let target = chapter.spot;
    let text = chapter.objective;
    let done = false;
    if (chapter.kind === 'reach') {
      done = dist2(here.x, here.z, chapter.spot.x, chapter.spot.z) < chapter.spot.r ** 2;
    } else if (chapter.kind === 'two') {
      if (mission.phase !== 'back') {
        if (dist2(here.x, here.z, chapter.spot.x, chapter.spot.z) < chapter.spot.r ** 2) {
          mission.phase = 'back';
          this.ui.toast(chapter.mid);
        }
      } else {
        target = chapter.back;
        text = chapter.backText;
        done = dist2(here.x, here.z, chapter.back.x, chapter.back.z) < chapter.back.r ** 2;
      }
    } else if (chapter.kind === 'bags') {
      const left = mission.got.findIndex((flag) => !flag);
      if (left >= 0) {
        target = chapter.bags[left];
        text = `${chapter.objective} ${mission.got.filter(Boolean).length}/3`;
        chapter.bags.forEach((spot, index) => {
          if (!mission.got[index] && dist2(here.x, here.z, spot.x, spot.z) < 12) mission.got[index] = true;
        });
      } else {
        target = chapter.spot;
        text = chapter.backText;
        done = dist2(here.x, here.z, chapter.spot.x, chapter.spot.z) < chapter.spot.r ** 2;
      }
    } else if (chapter.kind === 'escape') {
      text = `故事 5/14 · ${this.wanted} 星，甩掉后再进安全屋`;
      done = this.wanted === 0 && dist2(here.x, here.z, chapter.spot.x, chapter.spot.z) < chapter.spot.r ** 2;
    } else if (chapter.kind === 'fly') {
      const flying = this.vehicle && (this.vehicle.kind === 'heli' || this.vehicle.kind === 'plane');
      text = flying ? '故事 6/14 · 继续拉高，超过 12 米' : chapter.objective;
      done = !!flying && here.y > 12;
    } else if (chapter.kind === 'gates') {
      const gate = chapter.gates[Math.min(mission.gate, chapter.gates.length - 1)];
      target = gate;
      text = `故事 7/14 · 光环 ${Math.min(mission.gate + 1, chapter.gates.length)}/${chapter.gates.length}`;
      if (mission.gate < chapter.gates.length && dist2(here.x, here.z, gate.x, gate.z) < gate.r ** 2) {
        mission.gate += 1;
        if (mission.gate >= chapter.gates.length) done = true;
      }
    } else if (chapter.kind === 'finale') {
      if (mission.phase !== 'fly') {
        if (dist2(here.x, here.z, chapter.spot.x, chapter.spot.z) < chapter.spot.r ** 2) {
          mission.phase = 'fly';
          this.ui.toast('上直升机，拉高离开');
        }
      } else {
        const flying = this.vehicle && (this.vehicle.kind === 'heli' || this.vehicle.kind === 'plane');
        text = '故事 8/14 · 拉高离开港口';
        done = !!flying && here.y > 12;
      }
    } else if (chapter.kind === 'vault') {
      const step = this.updateVault(chapter, mission, here);
      target = step.target;
      text = step.text;
      done = step.done;
    } else if (chapter.kind === 'raid') {
      const step = this.updateRaid(chapter, mission, here);
      target = step.target;
      text = step.text;
      done = step.done;
    } else if (chapter.kind === 'meme') {
      const step = this.updateMemeStory(chapter, mission, here, dt);
      if (step.failed) return;
      target = step.target;
      text = step.text;
      done = step.done;
    } else if (chapter.kind === 'arb') {
      const step = this.updateArbStory(chapter, mission, here, dt);
      if (step.failed) return;
      target = step.target;
      text = step.text;
      done = step.done;
    } else if (chapter.kind === 'nye') {
      const step = this.updateNyeStory(chapter, mission, here, dt);
      if (step.failed) return;
      target = step.target;
      text = step.text;
      done = step.done;
    } else if (chapter.kind === 'bell') {
      const phone = this.layoutMode === 'port' || this.layoutMode === 'land';
      const bellR = phone ? chapter.bell.rPhone : chapter.bell.r;
      const backR = phone ? chapter.back.rPhone : chapter.back.r;
      const holding = mission.phase === 'go' || mission.phase === 'hold';
      this.placeBellRing(chapter.bell, bellR, holding);
      if (holding) {
        const inside = dist2(here.x, here.z, chapter.bell.x, chapter.bell.z) < bellR * bellR;
        if (mission.phase === 'go' && inside) {
          mission.phase = 'hold';
          mission.held = mission.held || 0;
          this.ui.toast('留在金圈里，钟会自己敲完');
        }
        target = chapter.bell;
        if (mission.phase === 'hold') {
          if (inside) mission.held = (mission.held || 0) + dt;
          const need = phone ? chapter.holdPhone : chapter.hold;
          const left = Math.max(0, Math.ceil(need - (mission.held || 0)));
          text = inside ? `故事 11/14 · 敲钟还剩 ${left}s，别出圈` : '故事 11/14 · 回到金圈里，接着敲';
          if ((mission.held || 0) >= need) {
            mission.phase = 'run';
            mission.left = phone ? chapter.limitPhone : chapter.limit;
            this.placeBellRing(chapter.bell, bellR, false);
            this.ui.toast('钟响了。把开盘截图开回汪言');
            target = chapter.back;
            text = `故事 11/14 · 送回汪言 · ${Math.ceil(mission.left)}s`;
          }
        } else text = chapter.objective;
      } else {
        mission.left = (mission.left ?? (phone ? chapter.limitPhone : chapter.limit)) - dt;
        if (mission.left <= 0) {
          this.placeBellRing(chapter.bell, bellR, false);
          this.failMission('开盘窗口关了。再去找汪言');
          return;
        }
        target = chapter.back;
        text = `故事 11/14 · 送回汪言 · ${Math.ceil(mission.left)}s`;
        done = dist2(here.x, here.z, chapter.back.x, chapter.back.z) < backR * backR;
      }
    }
    if (done) {
      this.finishStory(chapter);
      return;
    }
    this.placeBeacon(target);
    if (text !== this.objectiveSig) {
      this.objectiveSig = text;
      this.ui.setObjective(text);
    }
  }

  updateVault(chapter, mission, here) {
    if (mission.phase === 'go') {
      if (dist2(here.x, here.z, chapter.scout.x, chapter.scout.z) < chapter.scout.r ** 2) {
        mission.phase = 'in';
        this.ui.toast('门在交易所北侧。下车再进去');
      }
      return { target: chapter.scout, text: chapter.objective, done: false };
    }
    if (mission.phase === 'in') {
      const near = dist2(here.x, here.z, chapter.door.x, chapter.door.z) < chapter.door.r ** 2;
      if (near && this.vehicle) {
        if (!this.vaultHint) {
          this.vaultHint = true;
          this.ui.toast('先下车，金库不让车进');
        }
      } else if (!near) this.vaultHint = false;
      if (near && !this.vehicle) {
        mission.phase = 'loot';
        mission.got = chapter.bags.map(() => false);
        this.vaultHint = false;
        this.ui.toast('金库开了。拿走三袋储备');
      }
      return {
        target: chapter.door,
        text: this.vehicle ? '故事 9/14 · 先下车，再走进金库门' : '故事 9/14 · 走进金库门',
        done: false,
      };
    }
    if (mission.phase === 'loot') {
      const got = mission.got || chapter.bags.map(() => false);
      mission.got = got;
      chapter.bags.forEach((spot, index) => {
        if (!got[index] && dist2(here.x, here.z, spot.x, spot.z) < 16) got[index] = true;
      });
      const left = got.findIndex((flag) => !flag);
      if (left >= 0) {
        return {
          target: chapter.bags[left],
          text: `故事 9/14 · 搬走储备 ${got.filter(Boolean).length}/3`,
          done: false,
        };
      }
      mission.phase = 'run';
      this.wanted = Math.max(this.wanted, 4);
      this.ensurePolice(true);
      this.ui.toast('警报响了。把袋子开回安全屋');
    }
    return {
      target: chapter.escape,
      text: `故事 9/14 · 逃回安全屋 · ${this.wanted} 星`,
      done: dist2(here.x, here.z, chapter.escape.x, chapter.escape.z) < chapter.escape.r ** 2,
    };
  }

  syncVaultProps() {
    const mission = this.mission;
    const chapter = CHAPTERS.find((item) => item.id === 'story-vault');
    const looting = mission?.id === 'story-vault' && mission.phase === 'loot';
    this.vaultBags?.forEach((mesh, index) => {
      const spot = chapter.bags[index];
      mesh.visible = !!(looting && !mission.got?.[index]);
      if (!mesh.visible) return;
      mesh.position.set(spot.x, 0.45 + Math.sin(this.time * 2 + index) * 0.08, spot.z);
      mesh.rotation.y = this.time;
    });
    if (this.vaultDoor) {
      this.vaultDoor.visible = mission?.id === 'story-vault' && (mission.phase === 'go' || mission.phase === 'in');
    }
  }

  finishStory(chapter) {
    if (!this.mission || this.mission.id !== chapter.id) return;
    this.mission = null;
    if (this.memeRing) this.memeRing.visible = false;
    if (this.arbRing) this.arbRing.visible = false;
    if (this.nyeRing) this.nyeRing.visible = false;
    if (this.crate && this.shock?.kind !== 'drop') this.crate.visible = false;
    if (chapter.kind === 'nye') setOrngMult(1);
    if (chapter.kind === 'vault' || chapter.kind === 'raid' || chapter.kind === 'meme' || chapter.kind === 'arb' || chapter.kind === 'nye') {
      this.wanted = 0;
      this.ensurePolice(true);
    }
    const reward = chapter.reward || {};
    if (reward.usd) this.usd += reward.usd;
    if (reward.rep) this.rep += reward.rep;
    if (reward.orng) this.bal.ORNG += reward.orng;
    if (reward.btc) this.bal.BTC += reward.btc;
    if (reward.sol) this.bal.SOL += reward.sol;
    this.storyChapter = Math.max(this.storyChapter, CHAPTERS.indexOf(chapter) + 1);
    if (this.bellRing) this.bellRing.visible = false;
    if (chapter.kind === 'vault') this.noteTrack('vault', 1);
    else if (chapter.kind === 'raid') {
      const clean = !!this.vehicle?.getaway;
      this.noteTrack('raid', 1);
      if (clean) this.noteTrack('getaway', 1);
    } else if (chapter.kind === 'bell') this.noteTrack('bell', 1);
    else if (chapter.kind === 'meme') {
      this.noteTrack('launch', 1);
      this.noteTrack('meme', 1);
    } else if (chapter.kind === 'arb') {
      this.noteTrack('arbStory', 1);
      this.noteTrack('arb', 1);
      this.ui.toast('跨所闪贷搬砖已解锁。交易所门口的绿灯可以反复接单');
    } else if (chapter.kind === 'nye') {
      this.noteTrack('nye', 1);
      this.ui.toast('跨年行情已解锁。交易所南边的金灯可以反复接单');
    }
    else this.noteTrack(null, 0);
    this.walletSig = '';
    this.objectiveSig = '';
    this.audio.success();
    this.ui.toast(`${chapter.title} 完成`);
    this.save();
    const next = () => this.setMode('play');
    if (chapter.outro?.length) this.playCutscene(chapter.outro, castById(chapter.giver).cloth, next);
    else next();
  }

  snapshot() {
    const here = this.focus();
    const dummy = this.npcs.find((npc) => npc.dummy);
    return {
      ready: this.ready,
      mode: this.mode,
      x: here.x,
      z: here.z,
      y: here.y,
      speed: this.vehicle ? this.vehicle.speed : this.player.speed,
      vehicle: this.vehicle?.id || null,
      kind: this.vehicle?.kind || null,
      altitude: here.y,
      wanted: this.wanted,
      hp: this.player.hp,
      armor: this.player.armor,
      weapon: this.weapon,
      ammo: this.ammo,
      mission: this.mission ? { ...this.mission } : null,
      usd: this.usd,
      bal: { ...this.bal },
      time: this.time,
      fps: this.fps || 0,
      draws: this.renderer?.info?.render?.calls || 0,
      dummyHp: dummy ? dummy.hp : null,
      dummyAlive: dummy ? dummy.alive : null,
      source: getPriceSource(),
      buildings: this.world?.buildings?.length || 0,
      npcs: this.npcs.filter((npc) => npc.alive && npc.actor.model.visible).length,
      guideStep: this.guideStep,
      rep: this.rep,
      story: this.storyChapter,
      nick: this.displayName(),
      online: this.onlineCount,
      remotes: [...this.remotes.values()].map((item) => item.nick),
      level: this.level(),
      route: this.routeCount || 0,
      jumpY: this.player.y,
      fare: this.fare?.id || '',
      hail: this.hail?.id || '',
    };
  }

  ensureFareRings() {
    if (this.fareRing) return;
    const ring = (color, radius) => {
      const mesh = new THREE.Mesh(
        new THREE.TorusGeometry(radius, 0.07, 6, 22),
        new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.8 }),
      );
      mesh.rotation.x = Math.PI / 2;
      mesh.visible = false;
      this.scene.add(mesh);
      return mesh;
    };
    this.hailRing = ring(0xff8a1e, 1.5);
    this.fareRing = ring(0x3df0ff, 2.3);
  }

  clearFare(reason) {
    const had = !!(this.fare || this.hail);
    this.fare = null;
    this.fareOut = 0;
    this.dismissHail();
    if (this.fareRing) this.fareRing.visible = false;
    if (had && reason) {
      this.ui.toast(reason);
      this.fareClock = 16;
    }
    this.paintFareLine();
  }

  dismissHail() {
    this.hail = null;
    if (this.hailRing) this.hailRing.visible = false;
    const npc = this.hailNpc;
    this.hailNpc = null;
    if (!npc) return;
    const idx = this.npcs.indexOf(npc);
    if (idx >= 0) this.npcs.splice(idx, 1);
    npc.actor.mixer.stopAllAction();
    npc.actor.model.removeFromParent();
  }

  placeHail(spot, passenger) {
    this.dismissHail();
    const pack = this.assets.people?.[passenger.pack]?.template ? passenger.pack : 'male';
    const npc = this.makeNpc(pack);
    npc.team = 'hail';
    npc.alive = true;
    npc.hp = 80;
    npc.x = spot.x;
    npc.z = spot.z;
    npc.yaw = spot.yaw;
    const wave = Object.keys(npc.actor.actions).find((name) => /wave/i.test(name));
    npc.actor.play(wave || 'Idle', { fade: 0.05 });
    npc.actor.model.add(makeNameTag(passenger.name, '#ffd56a'));
    this.npcs.push(npc);
    this.hailNpc = npc;
    this.hail = {
      id: passenger.id,
      name: passenger.name,
      line: passenger.line,
      pack: passenger.pack,
      dest: passenger.dest,
      pay: passenger.pay,
      tip: passenger.tip,
      heat: passenger.heat || 0,
      x: spot.x,
      z: spot.z,
      age: 0,
    };
    this.ensureFareRings();
    this.hailRing.visible = true;
    this.hailRing.position.set(spot.x, 0.14, spot.z);
    this.ui.toast(`${passenger.name}在路边招手：${passenger.line}`);
    this.paintFareLine();
  }

  debugSpawnFare() {
    const here = this.focus();
    const yaw = this.vehicle?.yaw || this.player.yaw || 0;
    const spot = hailSpot(this) || {
      x: here.x + Math.sin(yaw) * 8,
      z: here.z + Math.cos(yaw) * 8,
      yaw: yaw + Math.PI,
    };
    const passenger = pickPassenger(this.rng, this.lastFareId);
    this.placeHail(spot, passenger);
    return { id: passenger.id, name: passenger.name, x: spot.x, z: spot.z };
  }

  tickFares(dt) {
    if (this.mission || this.race || this.war || this.raidFight()) {
      if (this.fare || this.hail) this.clearFare('这一单先放一放');
      return;
    }
    if (this.hailNpc && !this.hailNpc.alive) {
      this.dismissHail();
      this.ui.toast('乘客被吓跑了');
      this.fareClock = 16;
    }
    if (this.hail) {
      this.hail.age += dt;
      const here = this.focus();
      const away = Math.hypot(this.hail.x - here.x, this.hail.z - here.z);
      if (this.hail.age > 42 || away > 130) {
        this.dismissHail();
        this.ui.toast('那人不等了');
        this.fareClock = 12;
      } else if (this.hailRing) {
        this.hailRing.visible = true;
        this.hailRing.position.set(this.hail.x, 0.14, this.hail.z);
        this.hailRing.scale.setScalar(1 + Math.sin(this.time * 5) * 0.06);
      }
    }
    if (this.fare?.phase === 'drop') {
      if (!ridingFare(this.vehicle)) {
        this.fareOut += dt;
        if (this.fareOut > 12) this.clearFare('乘客等不及，自己走了');
      } else this.fareOut = 0;
      if (this.fare?.phase === 'drop') {
        this.ensureFareRings();
        this.fareRing.visible = true;
        this.fareRing.position.set(this.fare.dest.x, 0.16, this.fare.dest.z);
        this.fareRing.scale.setScalar(1 + Math.sin(this.time * 3) * 0.05);
      }
    } else if (this.fareRing) this.fareRing.visible = false;
    if (this.hail || this.fare || this.taxi) {
      this.paintFareLine();
      return;
    }
    if (this.guideStep < GUIDE.length) return;
    if (!ridingFare(this.vehicle)) return;
    this.fareClock -= dt;
    if (this.fareClock > 0) return;
    const spot = hailSpot(this);
    if (!spot) {
      this.fareClock = 4;
      return;
    }
    this.placeHail(spot, pickPassenger(this.rng, this.lastFareId));
    this.paintFareLine();
  }

  fareStatus() {
    if (this.hail) return `招手 · ${this.hail.name}`;
    if (this.fare?.phase === 'drop') return `夜班 · 送去${this.fare.dest.name}`;
    return '';
  }

  paintFareLine() {
    const extra = this.fareStatus();
    const text = extra || this.objectiveSig || '';
    this.objectiveShown = text;
    this.ui.setObjective(text);
  }

  farePrompt() {
    const here = this.focus();
    if (this.hail && ridingFare(this.vehicle)) {
      const d = Math.hypot(this.hail.x - here.x, this.hail.z - here.z);
      if (d < 16) {
        return Math.abs(this.vehicle.speed) < 12
          ? `按 E 接${this.hail.name}`
          : '刹住，乘客不敢上车';
      }
    }
    if (this.fare?.phase === 'drop') {
      const d = Math.hypot(this.fare.dest.x - here.x, this.fare.dest.z - here.z);
      if (!ridingFare(this.vehicle)) return '回到车上，乘客还在';
      if (d < 16) {
        return Math.abs(this.vehicle.speed) < 9
          ? `按 E 送到${this.fare.dest.name}`
          : '慢一点再送客';
      }
      return `${this.fare.name}要去${this.fare.dest.name}`;
    }
    return '';
  }

  tryFare() {
    const here = this.focus();
    if (this.hail && ridingFare(this.vehicle)) {
      const d = Math.hypot(this.hail.x - here.x, this.hail.z - here.z);
      if (d < 8) {
        if (Math.abs(this.vehicle.speed) >= 12) {
          this.ui.toast('刹住，乘客不敢上车');
          return true;
        }
        const hail = this.hail;
        this.dismissHail();
        this.fare = {
          id: hail.id,
          name: hail.name,
          line: hail.line,
          dest: hail.dest,
          pay: hail.pay,
          tip: hail.tip,
          heat: hail.heat,
          phase: 'drop',
          fromX: here.x,
          fromZ: here.z,
        };
        this.lastFareId = hail.id;
        this.fareOut = 0;
        this.ensureFareRings();
        this.fareRing.visible = true;
        this.fareRing.position.set(hail.dest.x, 0.16, hail.dest.z);
        if (this.hailRing) this.hailRing.visible = false;
        if (hail.heat) this.addWanted(hail.heat, '车上有跑路的人');
        this.ui.toast(`${hail.name}上车了。${hail.line}`);
        this.audio.success();
        this.paintFareLine();
        return true;
      }
    }
    if (this.fare?.phase === 'drop' && ridingFare(this.vehicle)) {
      const dest = this.fare.dest;
      if (dist2(here.x, here.z, dest.x, dest.z) < 11 * 11) {
        if (Math.abs(this.vehicle.speed) >= 9) {
          this.ui.toast('慢一点，乘客下不了车');
          return true;
        }
        const fare = this.fare;
        const pay = farePay(fare, fare.fromX, fare.fromZ);
        const tip = tipLabel(fare.tip);
        this.fare = null;
        this.fareOut = 0;
        if (this.fareRing) this.fareRing.visible = false;
        this.usd += pay;
        if (tip.coin && tip.amount) {
          const dec = tip.coin.dec ?? 2;
          const factor = 10 ** dec;
          const next = (this.bal[tip.coin.id] || 0) + tip.amount;
          this.bal[tip.coin.id] = Math.round(next * factor) / factor;
        }
        this.rep += 12;
        this.walletSig = '';
        this.fareClock = 10;
        this.audio.success();
        const tipText = tip.amount ? `，小费 ${tip.amount} ${tip.name}` : '';
        this.ui.toast(`送到${dest.name}。车费 ${fmtUsd(pay)}${tipText}`);
        this.paintFareLine();
        this.noteTrack('job', 1);
        this.noteTrack('taxi', 1);
        return true;
      }
    }
    return false;
  }

  paintRugMarker() {
    const run = this.rug;
    if (!run) {
      if (this.rugRing) this.rugRing.visible = false;
      return false;
    }
    const secs = Math.max(1, Math.ceil(run.life));
    if (run.phase === 'drive' && this.rugCar) {
      const verb = this.layoutMode === 'port' || this.layoutMode === 'land' ? '按互动截下' : '按 E 截下';
      this.showMarker({ x: this.rugCar.x, z: this.rugCar.z, name: '跑路车' }, `跑路车 ${secs}s · ${verb}`);
    } else if (run.phase === 'dock' && this.rugBoat) {
      this.showMarker({ x: this.rugBoat.x, z: this.rugBoat.z, name: '快艇' }, `去港口上黄色快艇 ${secs}s`);
    } else if (run.phase === 'sea') {
      this.showMarker(RUG_BUOY, `外海交接 ${secs}s · 开着快艇过去`);
    }
    if (this.rugRing) this.rugRing.visible = run.phase === 'sea';
    return true;
  }

  beginRug() {
    if (this.rug) {
      const phase = this.rug.phase;
      this.ui.toast(phase === 'sea' ? '账本还在你手上，先开到外海' : phase === 'dock' ? '先去港口上那艘黄色快艇' : '跑路车还在路上');
      return false;
    }
    if (this.liq) {
      this.ui.toast('先把爆仓车截了');
      return false;
    }
    if (this.seed) {
      this.ui.toast('先把种子押运做完');
      return false;
    }
    if (this.mission || this.race || this.war || this.raidFight()) {
      this.ui.toast('先把手头的事做完');
      return false;
    }
    if (this.time < this.rugClock) {
      this.ui.toast(`跑路的人还在换车，${Math.ceil(this.rugClock - this.time)} 秒后再接`);
      return false;
    }
    if (this.vehicle && this.vehicle === this.rugBoat) {
      this.ui.toast('先把快艇开回码头再接下一单');
      return false;
    }
    if (this.fare || this.hail) this.clearFare('这一单先放一放');
    const here = this.focus();
    let points = [];
    let start = null;
    for (let n = 0; n < 6 && points.length < 3; n += 1) {
      start = pickRugStart(this.rng, here);
      points = routeOnRoads(this.world.roads, start.x, start.z, RUG_EDGE.x, RUG_EDGE.z);
    }
    if (!start || points.length < 3) {
      this.ui.toast('去码头的路没通，过一会儿再接');
      this.rugClock = this.time + 8;
      return false;
    }
    const car = this.ensureRugCar();
    if (!car) {
      this.ui.toast('跑路车还在路上，过一会儿再接');
      this.rugClock = this.time + 8;
      return false;
    }
    car.x = points[0].x;
    car.z = points[0].z;
    car.y = 0;
    car.speed = 0;
    car.yaw = Math.atan2(points[1].x - points[0].x, points[1].z - points[0].z);
    car.rugRun = true;
    car.mesh.visible = true;
    const speed = this.quality === 'low' ? 11 : 14;
    let length = 0;
    for (let i = 1; i < points.length; i += 1) {
      length += Math.hypot(points[i].x - points[i - 1].x, points[i].z - points[i - 1].z);
    }
    this.rug = {
      phase: 'drive',
      points,
      i: 1,
      life: Math.max(28, Math.min(64, (length / speed) * 1.6)),
      speed,
      stuck: 0,
    };
    this.syncRide(car, 0);
    this.ui.toast('跑路车往码头路口开了。截下账本，再开快艇送到外海');
    this.audio.resume();
    return true;
  }

  ensureRugCar() {
    if (this.rugCar) return this.rugCar;
    const car = this.makeVehicle('sport', 30, -535, 0, {});
    if (!car) return null;
    car.mesh.traverse((obj) => {
      if (!obj.isMesh || !obj.material) return;
      obj.castShadow = false;
      const mat = obj.material.clone();
      mat.color = new THREE.Color(0xffc14a);
      if (mat.emissive) mat.emissive.setHex(0x4a3208);
      if ('emissiveIntensity' in mat) mat.emissiveIntensity = 0.35;
      obj.material = mat;
    });
    this.addRoofBanner(car, '跑路');
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(2.15, 0.07, 6, 18),
      new THREE.MeshBasicMaterial({ color: 0xffc14a }),
    );
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.16;
    car.mesh.add(ring);
    car.rugRun = true;
    car.mesh.visible = false;
    this.rugCar = car;
    return car;
  }

  ensureRugBoat() {
    if (this.rugBoat) return this.rugBoat;
    const boat = this.makeVehicle('boat', 80, -535, 0, {});
    boat.mesh.traverse((obj) => {
      if (!obj.isMesh || !obj.material) return;
      obj.castShadow = false;
      const mat = obj.material.clone();
      mat.color = new THREE.Color(0xffc14a);
      if (mat.emissive) mat.emissive.setHex(0x3a2a08);
      if ('emissiveIntensity' in mat) mat.emissiveIntensity = 0.25;
      obj.material = mat;
    });
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(2.4, 0.08, 6, 18),
      new THREE.MeshBasicMaterial({ color: 0x3df0ff }),
    );
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.2;
    boat.mesh.add(ring);
    boat.mesh.visible = false;
    this.rugBoat = boat;
    if (!this.rugRing) {
      const drop = new THREE.Mesh(
        new THREE.TorusGeometry(7.5, 0.18, 6, 28),
        new THREE.MeshBasicMaterial({ color: 0x3df0ff }),
      );
      drop.rotation.x = Math.PI / 2;
      drop.position.set(RUG_BUOY.x, 0.35, RUG_BUOY.z);
      drop.visible = false;
      this.scene.add(drop);
      this.rugRing = drop;
    }
    return boat;
  }

  placeRugBoat() {
    const boat = this.ensureRugBoat();
    boat.x = RUG_DOCK.x;
    boat.z = RUG_DOCK.z;
    boat.y = 0.2;
    boat.yaw = Math.atan2(RUG_BUOY.x - RUG_DOCK.x, RUG_BUOY.z - RUG_DOCK.z);
    boat.speed = 0;
    boat.hotwired = true;
    boat.mesh.visible = true;
    this.syncRide(boat, 0);
  }

  memeStorySpot(chapter, mission) {
    if (!chapter || !mission) return null;
    if (mission.phase === 'hold') return chapter.hold;
    if (mission.phase === 'run') return chapter.drop;
    const got = mission.got || [];
    const left = chapter.signals.findIndex((_, index) => !got[index]);
    return left >= 0 ? chapter.signals[left] : chapter.signals[0];
  }

  placeMemeRing(spot, radius, on) {
    if (!this.memeRing) return;
    this.memeRing.visible = !!on;
    if (!on || !spot) return;
    this.memeRing.position.set(spot.x, 0.25, spot.z);
    const scale = Math.max(0.55, radius / 8);
    this.memeRing.scale.set(scale, scale, scale);
  }

  updateMemeStory(chapter, mission, here, dt) {
    const phone = this.phoneLayout();
    mission.got = mission.got || chapter.signals.map(() => false);
    if (mission.phase === 'go' || mission.phase === 'light') {
      mission.phase = 'light';
      chapter.signals.forEach((spot, index) => {
        const radius = phone ? spot.rPhone : spot.r;
        if (!mission.got[index] && dist2(here.x, here.z, spot.x, spot.z) < radius * radius) {
          mission.got[index] = true;
          this.audio.coin();
          this.ui.toast(`喊单信号 ${mission.got.filter(Boolean).length}/3`);
        }
      });
      const lit = mission.got.filter(Boolean).length;
      if (lit >= chapter.signals.length) {
        mission.phase = 'hold';
        mission.held = 0;
        mission.left = phone ? chapter.limitPhone : chapter.limit;
        this.wanted = Math.max(this.wanted, 3);
        this.ensurePolice(true);
        this.ui.toast('空头来砸盘了。去交易所门口护盘');
      } else {
        const target = this.memeStorySpot(chapter, mission);
        const radius = phone ? target.rPhone : target.r;
        this.placeMemeRing(target, radius, true);
        return { target, text: `故事 12/14 · 点亮喊单 ${lit}/3`, done: false };
      }
    }
    if (mission.phase === 'hold') {
      mission.left = (mission.left ?? (phone ? chapter.limitPhone : chapter.limit)) - dt;
      if (mission.left <= 0) {
        this.placeMemeRing(null, 0, false);
        this.failMission('护盘窗口关了。再去找汪言');
        return { failed: true };
      }
      const radius = phone ? chapter.hold.rPhone : chapter.hold.r;
      const inside = dist2(here.x, here.z, chapter.hold.x, chapter.hold.z) < radius * radius;
      if (inside) mission.held = (mission.held || 0) + dt;
      const need = phone ? chapter.holdNeedPhone : chapter.holdNeed;
      this.placeMemeRing(chapter.hold, radius, true);
      if ((mission.held || 0) >= need) {
        mission.phase = 'run';
        this.ui.toast('盘护住了。把发射密钥送回安全屋');
      } else {
        const leftHold = Math.max(0, Math.ceil(need - (mission.held || 0)));
        const text = inside
          ? `故事 12/14 · 护盘 ${leftHold}s · ${Math.ceil(mission.left)}s`
          : `故事 12/14 · 回交易所护盘 · ${Math.ceil(mission.left)}s`;
        return { target: chapter.hold, text, done: false };
      }
    }
    mission.left = (mission.left ?? (phone ? chapter.limitPhone : chapter.limit)) - dt;
    if (mission.left <= 0) {
      this.placeMemeRing(null, 0, false);
      this.failMission('发射窗口关了。再去找汪言');
      return { failed: true };
    }
    const dropR = phone ? chapter.drop.rPhone : chapter.drop.r;
    this.placeMemeRing(chapter.drop, dropR, true);
    return {
      target: chapter.drop,
      text: `故事 12/14 · 送回安全屋 · ${Math.ceil(mission.left)}s`,
      done: dist2(here.x, here.z, chapter.drop.x, chapter.drop.z) < dropR * dropR,
    };
  }

  beginMeme() {
    if (this.meme) {
      this.ui.toast('这一轮喊单还没喊完');
      return false;
    }
    if (this.mission || this.race || this.war || this.raidFight() || this.rug || this.liq || this.seed || this.heist || this.moto || this.arb || this.nye) {
      this.ui.toast('先把手头的事做完');
      return false;
    }
    if (this.guideStep < GUIDE.length) {
      this.ui.toast('先把教程走完');
      return false;
    }
    if (this.time < (this.memeClock || 0)) {
      this.ui.toast(`下一轮还在预热，${Math.ceil(this.memeClock - this.time)} 秒后再来`);
      return false;
    }
    const phone = this.phoneLayout();
    this.meme = { stop: 0, left: phone ? MEME.timePhone : MEME.time };
    this.objectiveSig = '';
    this.audio.resume();
    this.ui.toast('午夜喊单开始。限时点亮两处信号，再回到夜市');
    return true;
  }

  failMeme(reason) {
    this.meme = null;
    this.memeClock = this.time + MEME.cool;
    if (this.memeRing && this.mission?.id !== 'story-meme') this.memeRing.visible = false;
    this.objectiveSig = '';
    this.audio.fail();
    if (reason) this.ui.toast(reason);
  }

  tickMeme(dt) {
    if (!this.meme) return;
    if (this.mission?.id === 'story-meme') {
      this.meme = null;
      return;
    }
    const phone = this.phoneLayout();
    const run = this.meme;
    run.left -= dt;
    if (run.left <= 0) {
      this.failMeme('超时了，这一轮喊单不算');
      return;
    }
    const goingBack = run.stop >= MEME.stops.length;
    const spot = goingBack ? MEME : MEME.stops[run.stop];
    const radius = goingBack
      ? (phone ? MEME.rPhone : MEME.r)
      : (phone ? MEME.rStopPhone : MEME.rStop);
    this.placeMemeRing(spot, radius, true);
    const here = this.focus();
    if (dist2(here.x, here.z, spot.x, spot.z) <= radius * radius) {
      if (!goingBack) {
        run.stop += 1;
        this.audio.coin();
        this.ui.toast(run.stop >= MEME.stops.length ? '信号齐了，回夜市交货' : `喊单 ${run.stop}/${MEME.stops.length}`);
      } else {
        this.meme = null;
        this.memeClock = this.time + MEME.cool;
        this.placeMemeRing(null, 0, false);
        this.usd += MEME.prize;
        this.bal.ORNG += MEME.orng;
        this.rep += 12;
        this.walletSig = '';
        this.objectiveSig = '';
        this.audio.success();
        this.ui.toast(`喊单完成，+${fmtUsd(MEME.prize)}，+${MEME.orng} ORNG`);
        this.noteTrack('meme', 1);
        this.save();
        return;
      }
    }
    const secs = Math.ceil(run.left);
    const text = run.stop >= MEME.stops.length
      ? `午夜喊单 · 回夜市 · ${secs}s`
      : `午夜喊单 · ${run.stop + 1}/${MEME.stops.length} · ${secs}s`;
    this.showMarker(run.stop >= MEME.stops.length ? MEME : MEME.stops[run.stop], text);
  }

  beginMoto() {
    if (this.moto) {
      this.ui.toast('这一单还没送完');
      return false;
    }
    if (this.mission || this.race || this.war || this.raidFight() || this.rug || this.liq || this.seed || this.heist || this.meme || this.arb || this.nye) {
      this.ui.toast('先把手头的事做完');
      return false;
    }
    if (this.guideStep < GUIDE.length) {
      this.ui.toast('先把教程走完');
      return false;
    }
    if (this.time < (this.motoClock || 0)) {
      this.ui.toast(`下一包还在装，${Math.ceil(this.motoClock - this.time)} 秒后再来`);
      return false;
    }
    if (this.vehicle?.kind !== 'bike') {
      this.ui.toast('先跨上链轮摩托');
      return false;
    }
    const phone = this.phoneLayout();
    this.moto = { stop: 0, left: phone ? MOTO.timePhone : MOTO.time };
    this.objectiveSig = '';
    this.audio.resume();
    this.ui.toast('空投绑在车尾。限时骑到三个橙圈，下车计时会停');
    return true;
  }

  tickMoto(dt) {
    if (!this.moto) {
      if (this.motoRing) this.motoRing.visible = false;
      return;
    }
    const phone = this.phoneLayout();
    const run = this.moto;
    const spot = MOTO.stops[run.stop];
    const riding = this.vehicle?.kind === 'bike';
    if (riding) run.left -= dt;
    if (run.left <= 0) {
      this.moto = null;
      this.motoClock = this.time + 28;
      if (this.motoRing) this.motoRing.visible = false;
      this.objectiveSig = '';
      this.audio.fail();
      this.ui.toast('超时了，这一包不算');
      return;
    }
    const radius = phone ? MOTO.rPhone : MOTO.r;
    if (this.motoRing && spot) {
      this.motoRing.visible = true;
      this.motoRing.position.set(spot.x, 0.25, spot.z);
      this.motoRing.scale.setScalar(radius / 8);
    }
    const here = this.focus();
    if (riding && spot && dist2(here.x, here.z, spot.x, spot.z) <= radius * radius) {
      run.stop += 1;
      this.audio.coin();
      if (run.stop >= MOTO.stops.length) {
        this.moto = null;
        this.motoClock = this.time + 36;
        if (this.motoRing) this.motoRing.visible = false;
        this.usd += MOTO.prize;
        this.bal.ORNG += MOTO.orng;
        this.rep += 16;
        this.walletSig = '';
        this.objectiveSig = '';
        this.audio.success();
        this.ui.toast(`空投送到，+${fmtUsd(MOTO.prize)}，+${MOTO.orng} ORNG`);
        this.noteTrack('moto', 1);
        return;
      }
      this.ui.toast(`送到 ${run.stop}/${MOTO.stops.length}`);
    }
    const secs = Math.ceil(run.left);
    const text = riding
      ? `空投快递 · ${run.stop + 1}/${MOTO.stops.length} · ${secs}s`
      : `空投快递 · 先骑上摩托，计时暂停 · ${secs}s`;
    this.showMarker(spot, text);
  }

  debugStartHeist() {
    this.guideStep = 99;
    this.mission = null;
    this.race = null;
    this.war = null;
    this.raid = null;
    this.heistClock = 0;
    if (this.vehicle) this.exitVehicle();
    this.teleport(HEIST.x, HEIST.z, 0);
    this.beginHeist();
  }

  hideHeistLock() {
    this.ui.setHeistLock?.(null);
  }

  showHeistScout(on) {
    (this.heistScoutRings || []).forEach((ring, i) => {
      const spot = HEIST.scout[i];
      ring.visible = !!on && !!this.heist && !this.heist.scouted.includes(spot.id);
    });
  }

  debugScoutHeist() {
    if (!this.heist || this.heist.phase !== 'scout') return false;
    HEIST.scout.forEach((spot) => {
      if (!this.heist.scouted.includes(spot.id)) this.heist.scouted.push(spot.id);
    });
    this.heist.phase = 'crack';
    this.heist.lock = emptyLock(this.phoneLayout());
    this.showHeistScout(false);
    return true;
  }

  debugSolveHeistLock() {
    if (!this.heist || this.heist.phase !== 'crack' || !this.heist.lock) return false;
    this.heist.lock.accepting = true;
    this.heist.lock.seq.forEach((pad) => this.tapHeistLock(pad));
    while (this.heist?.phase === 'crack' && this.heist.lock) {
      this.heist.lock.accepting = true;
      const seq = this.heist.lock.seq.slice();
      seq.forEach((pad) => this.tapHeistLock(pad));
      if (this.heist?.phase !== 'crack') break;
      if (this.heist.lock.round >= this.heist.lock.rounds.length) break;
    }
    return this.heist?.phase === 'run';
  }

  tapHeistLock(index) {
    const lock = this.heist?.lock;
    if (!lock || this.heist.phase !== 'crack' || !lock.accepting) return false;
    const pad = Number(index);
    if (!Number.isInteger(pad) || pad < 0 || pad > 3) return false;
    lock.flash = pad;
    lock.flashLeft = 0.16;
    if (lock.seq[lock.step] !== pad) {
      lock.misses += 1;
      lock.accepting = false;
      lock.show = 0;
      lock.step = 0;
      lock.wait = 0.55;
      lock.flash = -1;
      if (lock.misses >= HEIST.missMax) {
        this.failHeist('多签锁死了，这一票不算');
        return false;
      }
      this.ui.toast(`顺序错了，还剩 ${HEIST.missMax - lock.misses} 次`);
      return false;
    }
    lock.step += 1;
    if (lock.step < lock.seq.length) return true;
    lock.round += 1;
    if (lock.round >= lock.rounds.length) {
      this.armHeistCar();
      this.addWanted(HEIST.stars, '冷柜所警报');
      this.heist.phase = 'run';
      this.heist.left = this.phoneLayout() ? HEIST.escapePhone : HEIST.escape;
      this.heist.lock = null;
      this.hideHeistLock();
      this.objectiveSig = '';
      this.ui.toast('多签开了。上那辆黄车，开回橙子安全屋');
      return true;
    }
    lock.seq = makeLockSeq(lock.rounds[lock.round]);
    lock.step = 0;
    lock.show = 0;
    lock.accepting = false;
    lock.wait = 0.5;
    lock.flash = -1;
    this.ui.toast(`第 ${lock.round + 1} 轮，看灯`);
    return true;
  }

  beginHeist() {
    if (this.heist) {
      this.ui.toast(this.heist.phase === 'run' ? '赃车还没交回去' : '这票还没做完');
      return false;
    }
    if (this.mission || this.race || this.war || this.raidFight() || this.rug || this.liq || this.seed || this.salvage || this.moto || this.meme || this.arb || this.nye) {
      this.ui.toast('先把手头的事做完');
      return false;
    }
    if (this.guideStep < GUIDE.length) {
      this.ui.toast('先把教程走完');
      return false;
    }
    if (this.time < (this.heistClock || 0)) {
      this.ui.toast(`金库还在复位，${Math.ceil(this.heistClock - this.time)} 秒后再来`);
      return false;
    }
    if (this.vehicle) {
      this.ui.toast('下车再进金库');
      return false;
    }
    this.heist = { phase: 'scout', scouted: [], hold: 0, left: 0, lock: null };
    this.objectiveSig = '';
    this.audio.resume();
    this.ui.toast('先踩三个点：摄像头、后门巷、黄车停靠');
    return true;
  }

  ensureHeistCar() {
    if (this.heistCar) return this.heistCar;
    const car = this.makeVehicle('sedan', HEIST.car.x, HEIST.car.z, HEIST.car.yaw, {});
    car.mesh.traverse((obj) => {
      if (!obj.isMesh || !obj.material) return;
      const mat = obj.material.clone();
      if (mat.color && !/light|window|glass|tyre|tire|wheel/i.test(mat.name || '')) mat.color.setHex(0xf0c14a);
      if (mat.emissive && /light/i.test(mat.name || '')) mat.emissiveIntensity = 0.4;
      obj.material = mat;
    });
    this.addRoofBanner(car, '赃款');
    car.mesh.visible = false;
    car.speed = 0;
    car.heistRun = true;
    this.heistCar = car;
    return car;
  }

  armHeistCar() {
    const car = this.ensureHeistCar();
    car.x = HEIST.car.x;
    car.z = HEIST.car.z;
    car.y = 0;
    car.yaw = HEIST.car.yaw;
    car.speed = 0;
    car.mesh.visible = true;
    this.syncRide(car, 0);
  }

  finishHeist() {
    const car = this.heistCar;
    this.heist = null;
    this.heistClock = this.time + 45;
    if (this.vehicle === car) this.exitVehicle();
    if (car) {
      car.mesh.visible = false;
      car.speed = 0;
      car.x = 0;
      car.z = -500;
    }
    if (this.heistRing) this.heistRing.visible = false;
    this.showHeistScout(false);
    this.hideHeistLock();
    this.wanted = 0;
    this.usd += HEIST.prize;
    this.bal.ORNG += HEIST.orng;
    this.rep += 18;
    this.heistRuns = (this.heistRuns || 0) + 1;
    this.walletSig = '';
    this.objectiveSig = '';
    this.audio.success();
    this.ui.toast(`分赃完成，+${fmtUsd(HEIST.prize)}，+${HEIST.orng} ORNG · 第 ${this.heistRuns} 票`);
    this.noteTrack('heist', 1);
    this.save();
  }

  failHeist(reason) {
    const car = this.heistCar;
    const riding = this.vehicle === car;
    this.heist = null;
    this.heistClock = this.time + 30;
    if (riding) this.exitVehicle();
    if (car) {
      car.mesh.visible = false;
      car.speed = 0;
      car.x = 0;
      car.z = -500;
    }
    if (this.heistRing) this.heistRing.visible = false;
    this.showHeistScout(false);
    this.hideHeistLock();
    this.objectiveSig = '';
    this.audio.fail();
    if (reason) this.ui.toast(reason);
  }

  tickHeistLock(dt, inside) {
    const lock = this.heist?.lock;
    if (!lock) {
      this.hideHeistLock();
      return;
    }
    if (lock.flashLeft > 0) {
      lock.flashLeft -= dt;
      if (lock.flashLeft <= 0 && lock.accepting) lock.flash = -1;
    }
    if (!inside) {
      this.ui.setHeistLock({
        msg: '回到金圈再破解',
        flash: -1,
        accepting: false,
      });
      return;
    }
    if (!lock.accepting) {
      lock.wait -= dt;
      if (lock.wait <= 0) {
        if (lock.flash >= 0) {
          lock.flash = -1;
          lock.wait = 0.16;
        } else if (lock.show < lock.seq.length) {
          lock.flash = lock.seq[lock.show];
          lock.show += 1;
          lock.wait = this.phoneLayout() ? 0.48 : 0.4;
        } else {
          lock.accepting = true;
          lock.step = 0;
          lock.flash = -1;
        }
      }
    }
    const left = HEIST.missMax - lock.misses;
    this.ui.setHeistLock({
      msg: lock.accepting
        ? `第 ${lock.round + 1}/${lock.rounds.length} 轮 · 按灯的顺序 · 还可错 ${left} 次`
        : `第 ${lock.round + 1}/${lock.rounds.length} 轮 · 看灯`,
      flash: lock.flash,
      accepting: lock.accepting,
    });
  }

  tickHeist(dt) {
    if (!this.heist) {
      if (this.heistRing) this.heistRing.visible = false;
      this.showHeistScout(false);
      this.hideHeistLock();
      return;
    }
    const phone = this.phoneLayout();
    const run = this.heist;
    if (run.phase === 'scout') {
      const here = this.focus();
      const need = scoutNeed(phone);
      HEIST.scout.forEach((spot) => {
        if (run.scouted.includes(spot.id)) return;
        if (!this.vehicle && dist2(here.x, here.z, spot.x, spot.z) <= need * need) {
          run.scouted.push(spot.id);
          this.ui.toast(`踩到了${spot.name} · ${run.scouted.length}/${HEIST.scout.length}`);
        }
      });
      this.showHeistScout(true);
      if (this.heistRing) this.heistRing.visible = false;
      this.hideHeistLock();
      if (run.scouted.length >= HEIST.scout.length) {
        run.phase = 'crack';
        run.lock = emptyLock(phone);
        this.showHeistScout(false);
        this.objectiveSig = '';
        this.ui.toast('踩点完了。站进金圈，看灯再按同样顺序');
        return;
      }
      const next = HEIST.scout.find((spot) => !run.scouted.includes(spot.id)) || HEIST.scout[0];
      this.showMarker(next, this.vehicle ? `先下车再踩点 · ${run.scouted.length}/${HEIST.scout.length}` : `踩点 ${next.name} · ${run.scouted.length}/${HEIST.scout.length}`);
      return;
    }
    if (run.phase === 'crack') {
      const radius = phone ? HEIST.rPhone : HEIST.r;
      const here = this.focus();
      const inside = dist2(here.x, here.z, HEIST.x, HEIST.z) <= radius * radius && !this.vehicle;
      if (this.heistRing) {
        this.heistRing.visible = true;
        this.heistRing.scale.setScalar(radius / 6);
      }
      this.showHeistScout(false);
      this.tickHeistLock(dt, inside);
      const text = this.vehicle
        ? '破解多签 · 先下车'
        : inside
          ? `破解多签 · 第 ${(run.lock?.round || 0) + 1} 轮`
          : '破解多签 · 回到金圈，破解暂停';
      this.showMarker({ x: HEIST.x, z: HEIST.z }, text);
      return;
    }
    if (this.heistRing) this.heistRing.visible = false;
    this.hideHeistLock();
    run.left -= dt;
    if (run.left <= 0) {
      this.failHeist('超时了，这一票不算');
      return;
    }
    const here = this.focus();
    const dropR = phone ? HEIST.drop.rPhone : HEIST.drop.r;
    const inCar = this.vehicle && this.vehicle === this.heistCar;
    const near = dist2(here.x, here.z, HEIST.drop.x, HEIST.drop.z) <= dropR * dropR;
    if (near && inCar) {
      this.finishHeist();
      return;
    }
    const secs = Math.ceil(run.left);
    this.showMarker(HEIST.drop, inCar ? `把赃车开回安全屋 · ${secs}s` : `先上那辆黄车 · ${secs}s`);
  }

  tickRug(dt) {
    if (!this.rug) return;
    if (this.mission || this.race || this.war || this.raidFight()) {
      this.endRug('quiet');
      return;
    }
    const run = this.rug;
    run.life -= dt;
    if (run.phase === 'drive') {
      const car = this.rugCar;
      if (!car) {
        this.endRug('quiet');
        return;
      }
      let guard = 0;
      while (guard < 3 && run.i < run.points.length) {
        const point = run.points[run.i];
        if (Math.hypot(point.x - car.x, point.z - car.z) > 6) break;
        run.i += 1;
        guard += 1;
      }
      const home = Math.hypot(car.x - RUG_EDGE.x, car.z - RUG_EDGE.z);
      if (home < RUG_EDGE.r || (run.i >= run.points.length && home < RUG_EDGE.r + 8)) {
        this.endRug('sailed');
        return;
      }
      if (run.i >= run.points.length) run.i = run.points.length - 1;
      if (run.life <= 0) {
        this.endRug('expire');
        return;
      }
      const point = run.points[Math.min(run.i, run.points.length - 1)];
      car.yaw = Math.atan2(point.x - car.x, point.z - car.z);
      car.speed = run.speed;
      const x0 = car.x;
      const z0 = car.z;
      this.moveRide(car, dt, 'car');
      if (Math.hypot(car.x - x0, car.z - z0) < 0.12) run.stuck += dt;
      else run.stuck = 0;
      if (run.stuck > 0.7) {
        run.stuck = 0;
        run.i = Math.min(run.points.length, run.i + 1);
      }
      return;
    }
    if (run.life <= 0) {
      this.endRug('expire');
      return;
    }
    if (run.phase === 'dock' && this.vehicle?.kind === 'boat') run.phase = 'sea';
  }

  rugPrompt() {
    if (!this.rug) return '';
    const here = this.focus();
    const phone = this.layoutMode === 'port' || this.layoutMode === 'land';
    if (this.rug.phase === 'drive' && this.rugCar) {
      const reach = this.quality === 'low' ? 12 : 9;
      if (Math.hypot(this.rugCar.x - here.x, this.rugCar.z - here.z) > reach) return '';
      return phone ? '按互动截下跑路车' : '按 E 截下跑路车';
    }
    if (this.rug.phase === 'dock' && this.rugBoat) {
      const reach = this.quality === 'low' ? 16 : 11;
      if (Math.hypot(this.rugBoat.x - here.x, this.rugBoat.z - here.z) > reach) return '';
      return phone ? '按上车键上黄色快艇' : '按 F 上黄色快艇';
    }
    if (this.rug.phase === 'sea') {
      const reach = this.quality === 'low' ? 26 : 18;
      if (Math.hypot(RUG_BUOY.x - here.x, RUG_BUOY.z - here.z) > reach) return '';
      if (this.vehicle?.kind !== 'boat') return '外海交接要开着快艇';
      return phone ? '按互动交出账本' : '按 E 交出账本';
    }
    return '';
  }

  tryRug() {
    if (!this.rug) return false;
    const here = this.focus();
    if (this.rug.phase === 'drive' && this.rugCar) {
      const reach = this.quality === 'low' ? 11 : 8;
      if (Math.hypot(this.rugCar.x - here.x, this.rugCar.z - here.z) > reach) return false;
      this.rug.phase = 'dock';
      this.rug.life = this.quality === 'low' ? 140 : 100;
      this.rugCar.speed = 0;
      this.rugCar.x = 30;
      this.rugCar.z = -535;
      this.rugCar.mesh.visible = false;
      this.placeRugBoat();
      this.audio.success();
      this.ui.toast('账本在你手上。去港口上黄色快艇，开到外海交接');
      this.objectiveSig = '';
      return true;
    }
    if (this.rug.phase !== 'sea') return false;
    const reach = this.quality === 'low' ? 24 : 16;
    if (Math.hypot(RUG_BUOY.x - here.x, RUG_BUOY.z - here.z) > reach) return false;
    if (this.vehicle?.kind !== 'boat') {
      this.ui.toast('外海交接要开着快艇');
      return true;
    }
    this.usd += 1400;
    this.bal.PEEL = Math.round((this.bal.PEEL || 0) + 15000);
    this.rep += 16;
    this.walletSig = '';
    this.addWanted(2, '截下跑路账本');
    this.audio.success();
    this.ui.toast('账本交到外海。+$1,400，剥了 +15000');
    this.noteTrack('rug', 1);
    this.noteTrack('job', 1);
    this.endRug('caught');
    return true;
  }

  endRug(why) {
    const riding = this.vehicle && this.vehicle === this.rugBoat;
    this.rug = null;
    if (this.rugCar) {
      this.rugCar.speed = 0;
      this.rugCar.x = 30;
      this.rugCar.z = -535;
      this.rugCar.mesh.visible = false;
    }
    if (this.rugBoat && !riding) {
      this.rugBoat.speed = 0;
      this.rugBoat.x = 80;
      this.rugBoat.z = -535;
      this.rugBoat.mesh.visible = false;
    }
    if (this.rugRing) this.rugRing.visible = false;
    this.objectiveSig = '';
    if (why === 'sailed') {
      this.rugClock = this.time + 16;
      this.ui.toast('人已经上船，账本带出海了');
    } else if (why === 'expire') {
      this.rugClock = this.time + 16;
      this.ui.toast('外海的人等不及，账本被追回去了');
    } else if (why === 'caught') {
      this.rugClock = this.time + (this.quality === 'low' ? 16 : 22);
    }
  }

  beginLiq(opts = {}) {
    if (this.liq) {
      if (!opts.whale) this.ui.toast('这辆爆仓车还在路上');
      return false;
    }
    if (this.seed) {
      this.ui.toast('先把种子押运做完');
      return false;
    }
    if (this.rug) {
      this.ui.toast('先把跑路账本处理完');
      return false;
    }
    if (this.mission || this.race || this.war || this.raidFight()) {
      this.ui.toast('先把手头的事做完');
      return false;
    }
    if (!opts.whale && this.time < this.liqClock) {
      this.ui.toast(`清算所还在对账，${Math.ceil(this.liqClock - this.time)} 秒后再接`);
      return false;
    }
    if (this.fare || this.hail) this.clearFare('这一单先放一放');
    const here = this.focus();
    let points = [];
    let start = null;
    for (let n = 0; n < 6 && points.length < 3; n += 1) {
      start = pickLiqStart(this.rng, here);
      points = routeOnRoads(this.world.roads, start.x, start.z, LIQ_HOME.x, LIQ_HOME.z);
    }
    if (!start || points.length < 3) {
      this.ui.toast('这条路没通，过一会儿再接');
      this.liqClock = this.time + 8;
      return false;
    }
    const car = this.ensureLiqCar();
    if (!car) {
      this.ui.toast('清算车还在路上，过一会儿再接');
      this.liqClock = this.time + 8;
      return false;
    }
    this.addRoofBanner(car, opts.whale ? '巨鲸' : '爆仓');
    car.x = points[0].x;
    car.z = points[0].z;
    car.y = 0;
    car.speed = 0;
    car.yaw = Math.atan2(points[1].x - points[0].x, points[1].z - points[0].z);
    car.liqRun = true;
    car.mesh.visible = true;
    const speed = this.quality === 'low' ? 12.5 : 15;
    let length = 0;
    for (let i = 1; i < points.length; i += 1) {
      length += Math.hypot(points[i].x - points[i - 1].x, points[i].z - points[i - 1].z);
    }
    this.liq = {
      points,
      i: 1,
      life: Math.max(26, Math.min(58, (length / speed) * 1.55)),
      speed,
      stuck: 0,
      whale: !!opts.whale,
    };
    this.syncRide(car, 0);
    this.ui.toast(opts.whale ? '清算车往币安娜开了。截下它' : '爆仓车往币安娜开了。上车去截，别让交易所先平仓');
    this.audio.resume();
    return true;
  }

  ensureLiqCar() {
    if (this.liqCar) return this.liqCar;
    const car = this.makeVehicle('sport', 0, -520, 0, {});
    if (!car) return null;
    car.mesh.traverse((obj) => {
      if (!obj.isMesh || !obj.material) return;
      obj.castShadow = false;
      const mat = obj.material.clone();
      mat.color = new THREE.Color(0xff4a3a);
      if (mat.emissive) mat.emissive.setHex(0x3a0c10);
      if ('emissiveIntensity' in mat) mat.emissiveIntensity = 0.35;
      obj.material = mat;
    });
    this.addRoofBanner(car, '爆仓');
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(2.15, 0.07, 6, 18),
      new THREE.MeshBasicMaterial({ color: 0xff3355 }),
    );
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.16;
    car.mesh.add(ring);
    car.mesh.visible = false;
    this.liqCar = car;
    return car;
  }

  tickLiq(dt) {
    if (!this.liq) return;
    if (this.mission || this.race || this.war || this.raidFight()) {
      this.endLiq('quiet');
      return;
    }
    const run = this.liq;
    const car = this.liqCar;
    if (!car) {
      this.endLiq('quiet');
      return;
    }
    run.life -= dt;
    let guard = 0;
    while (guard < 3 && run.i < run.points.length) {
      const point = run.points[run.i];
      if (Math.hypot(point.x - car.x, point.z - car.z) > 6) break;
      run.i += 1;
      guard += 1;
    }
    const home = Math.hypot(car.x - LIQ_HOME.x, car.z - LIQ_HOME.z);
    if (home < LIQ_HOME.r || (run.i >= run.points.length && home < LIQ_HOME.r + 10)) {
      this.endLiq('house');
      return;
    }
    if (run.i >= run.points.length) run.i = run.points.length - 1;
    if (run.life <= 0) {
      this.endLiq('expire');
      return;
    }
    const point = run.points[Math.min(run.i, run.points.length - 1)];
    car.yaw = Math.atan2(point.x - car.x, point.z - car.z);
    car.speed = run.speed;
    const x0 = car.x;
    const z0 = car.z;
    this.moveRide(car, dt, 'car');
    if (Math.hypot(car.x - x0, car.z - z0) < 0.12) run.stuck += dt;
    else run.stuck = 0;
    if (run.stuck > 0.7) {
      run.stuck = 0;
      run.i = Math.min(run.points.length, run.i + 1);
    }
    const secs = Math.max(1, Math.ceil(run.life));
    const verb = this.layoutMode === 'port' || this.layoutMode === 'land' ? '按互动截下' : '按 E 截下';
    this.showMarker({ x: car.x, z: car.z, name: run.whale ? '清算车' : '爆仓车' }, `${run.whale ? '巨鲸清算' : '爆仓车'} ${secs}s · ${verb}`);
  }

  liqPrompt() {
    if (!this.liq || !this.liqCar) return '';
    const here = this.focus();
    const reach = this.quality === 'low' ? 11 : 8.5;
    if (Math.hypot(this.liqCar.x - here.x, this.liqCar.z - here.z) > reach) return '';
    return this.layoutMode === 'port' || this.layoutMode === 'land' ? '按互动截下爆仓车' : '按 E 截下爆仓车';
  }

  tryLiq() {
    if (!this.liq || !this.liqCar) return false;
    const here = this.focus();
    const reach = this.quality === 'low' ? 10 : 7.5;
    if (Math.hypot(this.liqCar.x - here.x, this.liqCar.z - here.z) > reach) return false;
    if (this.liq.whale) {
      this.usd += 600;
      this.bal.VICE = (this.bal.VICE || 0) + 6;
      this.bal.ORNG += 700;
      this.rep += 12;
      this.walletSig = '';
      this.addWanted(1, '截下清算车');
      this.audio.success();
      this.ui.toast('截下巨鲸清算车，+$600，维斯链 +6，ORNG +700');
      this.noteTrack('whale', 1);
      this.noteTrack('liq', 1);
    } else {
      this.usd += 980;
      this.bal.PEEL = Math.round((this.bal.PEEL || 0) + 8000);
      this.rep += 10;
      this.walletSig = '';
      this.addWanted(1, '截下爆仓车');
      this.audio.success();
      this.ui.toast('截下爆仓车，+$980，剥了 +8000');
      this.noteTrack('liq', 1);
    }
    this.noteTrack('job', 1);
    this.endLiq('caught');
    return true;
  }

  endLiq(why) {
    this.liq = null;
    if (this.liqCar) {
      this.liqCar.liqRun = false;
      this.liqCar.speed = 0;
      this.liqCar.x = 0;
      this.liqCar.z = -520;
      this.liqCar.mesh.visible = false;
    }
    this.objectiveSig = '';
    if (why === 'house') {
      this.liqClock = this.time + 16;
      this.ui.toast('交易所先把仓平了');
    } else if (why === 'expire') {
      this.liqClock = this.time + 16;
      this.ui.toast('爆仓车溜了');
    } else if (why === 'caught') {
      this.liqClock = this.time + (this.quality === 'low' ? 18 : 22);
    }
    if (this.shock?.kind === 'whale' && why !== 'quiet') this.endShock(why === 'caught' ? 'claimed' : 'expire');
  }

  beginSeed() {
    if (this.seed) {
      this.ui.toast(this.seed.phase === 'drop' ? '短语还在你手上，先送回安全屋' : '种子车还在路上');
      return false;
    }
    if (this.liq) {
      this.ui.toast('先把爆仓车截了');
      return false;
    }
    if (this.rug) {
      this.ui.toast('先把跑路账本处理完');
      return false;
    }
    if (this.mission || this.race || this.war || this.raidFight()) {
      this.ui.toast('先把手头的事做完');
      return false;
    }
    if (this.time < this.seedClock) {
      this.ui.toast(`押运还在换路线，${Math.ceil(this.seedClock - this.time)} 秒后再接`);
      return false;
    }
    if (this.fare || this.hail) this.clearFare('这一单先放一放');
    this.fareClock = 90;
    const here = this.focus();
    let points = [];
    let start = null;
    for (let n = 0; n < 6 && points.length < 4; n += 1) {
      start = pickSeedStart(this.rng, here);
      points = routeOnRoads(this.world.roads, start.x, start.z, SEED_RUN.x, SEED_RUN.z);
    }
    if (!start || points.length < 4) {
      this.ui.toast('去机场的路没通，过一会儿再接');
      this.seedClock = this.time + 8;
      return false;
    }
    const cars = this.ensureSeedCars();
    if (!cars?.lead || !cars?.escort) {
      this.ui.toast('押运车还在路上，过一会儿再接');
      this.seedClock = this.time + 8;
      return false;
    }
    const lead = cars.lead;
    lead.x = points[0].x;
    lead.z = points[0].z;
    lead.y = 0;
    lead.speed = 0;
    lead.yaw = Math.atan2(points[1].x - points[0].x, points[1].z - points[0].z);
    lead.convoy = true;
    lead.mesh.visible = true;
    const speed = this.quality === 'low' ? 11 : 13.5;
    let length = 0;
    for (let i = 1; i < points.length; i += 1) {
      length += Math.hypot(points[i].x - points[i - 1].x, points[i].z - points[i - 1].z);
    }
    this.seed = {
      phase: 'chase',
      points,
      i: 1,
      life: Math.max(32, Math.min(72, (length / speed) * 1.4)),
      speed,
      stuck: 0,
    };
    this.placeSeedEscort();
    this.syncRide(lead, 0);
    this.ui.toast('种子车往机场开了。截下短语，再送回安全屋');
    this.audio.resume();
    return true;
  }

  ensureSeedCars() {
    if (this.seedCar && this.seedEscort) return { lead: this.seedCar, escort: this.seedEscort };
    const paint = (car, color, banner) => {
      car.mesh.traverse((obj) => {
        if (!obj.isMesh || !obj.material) return;
        obj.castShadow = false;
        const mat = obj.material.clone();
        mat.color = new THREE.Color(color);
        if (mat.emissive) mat.emissive.setHex(0x140818);
        if ('emissiveIntensity' in mat) mat.emissiveIntensity = 0.28;
        obj.material = mat;
      });
      this.addRoofBanner(car, banner);
      car.convoy = true;
      car.mesh.visible = false;
    };
    const lead = this.makeVehicle('suv', 40, -540, 0, {});
    if (!lead) return null;
    paint(lead, 0x241018, '种子');
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(2.3, 0.07, 6, 18),
      new THREE.MeshBasicMaterial({ color: 0xd7b4ff }),
    );
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.16;
    lead.mesh.add(ring);
    const escort = this.makeVehicle('sedan', 20, -540, 0, {});
    if (!escort) return null;
    paint(escort, 0x14161c, '押运');
    this.seedCar = lead;
    this.seedEscort = escort;
    return { lead, escort };
  }

  placeSeedEscort() {
    const run = this.seed;
    const escort = this.seedEscort;
    if (!run || run.phase !== 'chase' || !escort) return;
    const behind = Math.max(0, run.i - 3);
    const point = run.points[behind];
    const next = run.points[Math.min(run.points.length - 1, behind + 1)];
    escort.x = point.x;
    escort.z = point.z;
    escort.y = 0;
    escort.yaw = Math.atan2(next.x - point.x, next.z - point.z);
    escort.convoy = true;
    escort.mesh.visible = true;
    this.syncRide(escort, 0);
  }

  tickSeed(dt) {
    if (!this.seed) return;
    if (this.mission || this.race || this.war || this.raidFight()) {
      this.endSeed('quiet');
      return;
    }
    const run = this.seed;
    run.life -= dt;
    if (run.life <= 0) {
      this.endSeed(run.phase === 'drop' ? 'late' : 'airport');
      return;
    }
    if (run.phase === 'drop') {
      const secs = Math.max(1, Math.ceil(run.life));
      this.showMarker(SEED_DROP, `短语 ${secs}s · 送回安全屋`);
      return;
    }
    const car = this.seedCar;
    if (!car) {
      this.endSeed('quiet');
      return;
    }
    let guard = 0;
    while (guard < 3 && run.i < run.points.length) {
      const point = run.points[run.i];
      if (Math.hypot(point.x - car.x, point.z - car.z) > 6) break;
      run.i += 1;
      guard += 1;
    }
    const home = Math.hypot(car.x - SEED_RUN.x, car.z - SEED_RUN.z);
    if (home < SEED_RUN.r || (run.i >= run.points.length && home < SEED_RUN.r + 12)) {
      this.endSeed('airport');
      return;
    }
    if (run.i >= run.points.length) run.i = run.points.length - 1;
    const point = run.points[Math.min(run.i, run.points.length - 1)];
    car.yaw = Math.atan2(point.x - car.x, point.z - car.z);
    car.speed = run.speed;
    const x0 = car.x;
    const z0 = car.z;
    this.moveRide(car, dt, 'car');
    if (Math.hypot(car.x - x0, car.z - z0) < 0.12) run.stuck += dt;
    else run.stuck = 0;
    if (run.stuck > 0.7) {
      run.stuck = 0;
      run.i = Math.min(run.points.length, run.i + 1);
    }
    this.placeSeedEscort();
    const secs = Math.max(1, Math.ceil(run.life));
    const verb = this.layoutMode === 'port' || this.layoutMode === 'land' ? '按互动截下' : '按 E 截下';
    this.showMarker({ x: car.x, z: car.z, name: '种子车' }, `种子车 ${secs}s · ${verb}`);
  }

  seedPrompt() {
    if (!this.seed) return '';
    const here = this.focus();
    const phone = this.layoutMode === 'port' || this.layoutMode === 'land';
    if (this.seed.phase === 'drop') {
      const reach = this.quality === 'low' ? 16 : 12;
      if (Math.hypot(here.x - SEED_DROP.x, here.z - SEED_DROP.z) > reach) return '';
      return phone ? '按互动把短语送进安全屋' : '按 E 把短语送进安全屋';
    }
    if (!this.seedCar) return '';
    const reach = this.quality === 'low' ? 11 : 8.5;
    if (Math.hypot(this.seedCar.x - here.x, this.seedCar.z - here.z) > reach) return '';
    return phone ? '按互动截下种子短语' : '按 E 截下种子短语';
  }

  trySeed() {
    if (!this.seed) return false;
    const here = this.focus();
    if (this.seed.phase === 'chase') {
      if (!this.seedCar) return false;
      const reach = this.quality === 'low' ? 10 : 7.5;
      if (Math.hypot(this.seedCar.x - here.x, this.seedCar.z - here.z) > reach) return false;
      this.seed.phase = 'drop';
      this.seed.life = this.quality === 'low' ? 62 : 48;
      this.hideSeedCars();
      this.addWanted(2, '截下种子短语');
      this.audio.success();
      this.ui.toast('短语到手。两星。限时送回安全屋');
      return true;
    }
    const reach = this.quality === 'low' ? 14 : 11;
    if (Math.hypot(here.x - SEED_DROP.x, here.z - SEED_DROP.z) > reach) return false;
    if (this.vehicle && Math.abs(this.vehicle.speed) > (this.quality === 'low' ? 16 : 11)) {
      this.ui.toast('慢一点再交货');
      return true;
    }
    this.usd += 1600;
    this.bal.VICE = Math.round(((this.bal.VICE || 0) + 40) * 10) / 10;
    this.rep += 14;
    this.walletSig = '';
    this.audio.success();
    this.ui.toast('短语进了安全屋，+$1600，维斯链 +40');
    this.noteTrack('seed', 1);
    this.noteTrack('job', 1);
    this.endSeed('caught');
    return true;
  }

  hideSeedCars() {
    for (const car of [this.seedCar, this.seedEscort]) {
      if (!car) continue;
      car.convoy = true;
      car.speed = 0;
      car.mesh.visible = false;
    }
    if (this.seedCar) {
      this.seedCar.x = 40;
      this.seedCar.z = -540;
    }
    if (this.seedEscort) {
      this.seedEscort.x = 20;
      this.seedEscort.z = -540;
    }
  }

  endSeed(why) {
    this.seed = null;
    this.hideSeedCars();
    this.objectiveSig = '';
    if (why === 'airport') {
      this.seedClock = this.time + 14;
      this.ui.toast('种子车进了机场，短语飞走了');
    } else if (why === 'late') {
      this.seedClock = this.time + 14;
      this.ui.toast('短语超时，安全屋不收了');
    } else if (why === 'caught') {
      this.seedClock = this.time + (this.quality === 'low' ? 20 : 26);
    }
  }

  spawnOffshoreBoat() {
    if (this.offshoreBoat || !this.templates?.boat) return;
    const boat = this.makeVehicle('boat', BEACH_BOAT.x, BEACH_BOAT.z, BEACH_BOAT.yaw, { personal: true });
    if (!boat) return;
    boat.offshore = true;
    boat.hotwired = true;
    const stripe = new THREE.Mesh(
      new THREE.BoxGeometry(1.7, 0.08, 4.2),
      new THREE.MeshStandardMaterial({ color: 0xff8a1e, emissive: 0xff4f16, emissiveIntensity: 0.55, roughness: 0.4 }),
    );
    stripe.position.set(0, 0.72, 0.2);
    boat.mesh.add(stripe);
    this.offshoreBoat = boat;
  }

  spawnWake() {
    if (this.wake) return;
    const cap = this.quality === 'low' ? 4 : this.quality === 'mid' ? 8 : 12;
    const geo = new THREE.CircleGeometry(1, this.quality === 'low' ? 6 : 10);
    const mat = new THREE.MeshBasicMaterial({
      color: 0xd7f4ff,
      transparent: true,
      opacity: 0.38,
      depthWrite: false,
    });
    this.wake = new THREE.InstancedMesh(geo, mat, cap);
    this.wake.count = 0;
    this.wake.frustumCulled = false;
    this.wake.renderOrder = 2;
    this.wakeDummy = new THREE.Object3D();
    this.wakeTrail = [];
    this.scene.add(this.wake);
  }

  updateWake() {
    if (!this.wake) return;
    const cap = this.quality === 'low' ? 4 : this.quality === 'mid' ? 8 : 12;
    const boat = this.vehicle?.kind === 'boat' ? this.vehicle : null;
    if (boat && Math.abs(boat.speed) > 3 && inWater(boat.x, boat.z)) {
      const back = 3.4;
      this.wakeTrail.unshift({
        x: boat.x - Math.sin(boat.yaw) * back,
        z: boat.z - Math.cos(boat.yaw) * back,
        life: 1,
      });
    }
    const fade = this.quality === 'low' ? 1.6 : 1.15;
    this.wakeTrail = this.wakeTrail
      .map((bit) => ({ ...bit, life: bit.life - 0.045 * fade }))
      .filter((bit) => bit.life > 0)
      .slice(0, cap);
    this.wakeTrail.forEach((bit, i) => {
      const s = 0.7 + (1 - bit.life) * 1.6;
      this.wakeDummy.position.set(bit.x, 0.12, bit.z);
      this.wakeDummy.rotation.set(-Math.PI / 2, 0, 0);
      this.wakeDummy.scale.set(s, s * 0.55, 1);
      this.wakeDummy.updateMatrix();
      this.wake.setMatrixAt(i, this.wakeDummy.matrix);
    });
    this.wake.count = this.wakeTrail.length;
    this.wake.instanceMatrix.needsUpdate = true;
  }

  boatLanding(car) {
    const docks = [
      { x: BEACH_DOCK.x, z: BEACH_DOCK.z },
      { x: SPOTS.marina.x, z: SPOTS.marina.z },
      { x: -400, z: 262 },
      { x: car.x, z: Math.min(car.z, 340) },
    ];
    let best = docks[0];
    let bestD = Infinity;
    for (const dock of docks) {
      if (inWater(dock.x, dock.z) || this.world.blocked(dock.x, dock.z, 0.4, 'walk')) continue;
      const d = Math.hypot(dock.x - car.x, dock.z - car.z);
      if (d < bestD) {
        best = dock;
        bestD = d;
      }
    }
    return best;
  }

  trySalvage() {
    if (this.salvage) return false;
    const here = this.focus();
    const reach = this.phoneLayout() ? BEACH_DOCK.rPhone : BEACH_DOCK.r;
    if (dist2(here.x, here.z, BEACH_DOCK.x, BEACH_DOCK.z) > reach * reach) return false;
    this.beginSalvage();
    return true;
  }

  beginSalvage() {
    if (this.salvage) {
      this.ui.toast('这一轮打捞还没结束');
      return false;
    }
    if (this.mission || this.race || this.war || this.raidFight() || this.rug || this.liq || this.seed || this.heist || this.moto || this.meme || this.arb || this.nye) {
      this.ui.toast('先把手头的事做完');
      return false;
    }
    if (this.guideStep < GUIDE.length) {
      this.ui.toast('先把教程走完');
      return false;
    }
    this.spawnOffshoreBoat();
    if (!this.offshoreBoat) {
      this.ui.toast('快艇还没靠岸，稍后再来');
      return false;
    }
    const phone = this.phoneLayout();
    this.clearSalvageBuoys();
    this.salvageBuoys = SALVAGE.spots.map((spot) => this.makeSalvageBuoy(spot));
    this.salvage = {
      got: 0,
      left: phone ? SALVAGE.lifePhone : SALVAGE.life,
      started: this.time,
    };
    this.objectiveSig = '';
    this.audio.success();
    this.ui.toast('公海空投开始。上离岸快艇，按顺序打捞浮标');
    return true;
  }

  makeSalvageBuoy(spot) {
    const group = new THREE.Group();
    const crate = new THREE.Mesh(
      new THREE.BoxGeometry(1.5, 1.1, 1.5),
      new THREE.MeshStandardMaterial({ color: 0x1c2834, emissive: 0xff8a1e, emissiveIntensity: 0.7, roughness: 0.45 }),
    );
    crate.position.y = 0.7;
    const beacon = new THREE.Mesh(
      new THREE.CylinderGeometry(0.1, 0.1, 3.4, this.quality === 'low' ? 5 : 8),
      new THREE.MeshBasicMaterial({ color: 0x3df0ff }),
    );
    beacon.position.y = 2.3;
    group.add(crate);
    if (this.quality !== 'low') group.add(beacon);
    else {
      const lamp = new THREE.Mesh(
        new THREE.SphereGeometry(0.28, 6, 5),
        new THREE.MeshBasicMaterial({ color: 0x3df0ff }),
      );
      lamp.position.y = 1.5;
      group.add(lamp);
    }
    group.position.set(spot.x, 0.15, spot.z);
    this.scene.add(group);
    return group;
  }

  clearSalvageBuoys() {
    for (const buoy of this.salvageBuoys || []) {
      buoy.traverse((obj) => {
        obj.geometry?.dispose?.();
        obj.material?.dispose?.();
      });
      buoy.removeFromParent();
    }
    this.salvageBuoys = [];
  }

  tickSalvage(dt) {
    if (!this.salvage) return;
    const run = this.salvage;
    run.left -= dt;
    for (const buoy of this.salvageBuoys || []) {
      if (!buoy.visible) continue;
      buoy.position.y = 0.12 + Math.sin(this.time * 2.1 + buoy.position.x) * 0.1;
    }
    if (run.left <= 0) {
      this.failSalvage('超时了，这一轮打捞不算');
      return;
    }
    const phone = this.phoneLayout();
    const reach = phone || this.quality === 'low' ? SALVAGE.reachPhone : SALVAGE.reach;
    const spot = SALVAGE.spots[run.got];
    const here = this.focus();
    if (spot && this.vehicle?.kind === 'boat' && Math.hypot(here.x - spot.x, here.z - spot.z) <= reach) {
      const buoy = this.salvageBuoys?.[run.got];
      if (buoy) buoy.visible = false;
      run.got += 1;
      this.audio.success();
      if (run.got >= SALVAGE.spots.length) {
        this.finishSalvage();
        return;
      }
      this.ui.toast(`打捞 ${run.got}/${SALVAGE.spots.length}`);
    }
    const next = SALVAGE.spots[run.got];
    const secs = Math.max(1, Math.ceil(run.left));
    if (next) this.showMarker({ x: next.x, z: next.z, name: next.name }, `公海打捞 ${run.got}/${SALVAGE.spots.length} · ${secs}s`);
  }

  finishSalvage() {
    const used = Math.max(1, this.time - (this.salvage?.started || this.time));
    const prev = this.salvageBest || 0;
    const record = !prev || used < prev;
    if (record) this.salvageBest = Math.round(used * 10) / 10;
    this.usd += SALVAGE.usd;
    this.bal.ORNG = (this.bal.ORNG || 0) + SALVAGE.orng;
    this.rep += 16;
    this.walletSig = '';
    this.audio.success();
    const best = this.salvageBest ? ` · 最佳 ${formatRaceTime(this.salvageBest)}` : '';
    this.ui.toast(`打捞完成，+USDT ${fmtUsd(SALVAGE.usd)}，ORNG +${SALVAGE.orng}${record ? ' · 新纪录' : ''}${best}`);
    this.noteTrack('salvage', 1);
    this.endSalvage('done');
  }

  failSalvage(msg) {
    if (!this.salvage) return;
    this.ui.toast(msg);
    this.audio.fail();
    this.endSalvage('fail');
  }

  endSalvage() {
    this.salvage = null;
    this.clearSalvageBuoys();
    this.objectiveSig = '';
  }

  placeArbRing(spot, radius, on) {
    if (!this.arbRing) return;
    this.arbRing.visible = !!on;
    if (!on || !spot) return;
    this.arbRing.position.set(spot.x, 0.25, spot.z);
    const scale = Math.max(0.55, radius / 8);
    this.arbRing.scale.set(scale, scale, scale);
  }

  arbHud(prefix, run) {
    const spread = spreadNow(run.left, run.total, run.start);
    const pay = arbPayout({
      spread,
      start: run.start,
      left: run.left,
      total: run.total,
      bike: this.vehicle?.kind === 'bike',
      tuned: tuneLevel(this.customs),
    });
    return `${prefix} · 价差 ${spread.toFixed(1)}% · ${Math.max(0, Math.ceil(run.left))}s · 约 ${fmtUsd(pay)}`;
  }

  updateArbStory(chapter, mission, here, dt) {
    const phone = this.phoneLayout();
    const start = chapter.start;
    const end = chapter.end;
    const startR = phone ? start.rPhone : start.r;
    const endR = phone ? end.rPhone : end.r;
    const holding = mission.phase === 'go' || mission.phase === 'hold';
    if (holding) {
      this.placeArbRing(start, startR, true);
      const inside = dist2(here.x, here.z, start.x, start.z) < startR * startR;
      if (mission.phase === 'go' && inside) {
        mission.phase = 'hold';
        mission.held = mission.held || 0;
        this.ui.toast('站在圈里，闪贷凭证会提出来');
      }
      if (mission.phase === 'hold') {
        if (inside) mission.held = (mission.held || 0) + dt;
        const need = phone ? chapter.holdPhone : chapter.hold;
        const left = Math.max(0, Math.ceil(need - (mission.held || 0)));
        const text = inside
          ? `故事 13/14 · 提取凭证 ${left}s，别出圈`
          : '故事 13/14 · 回到交易所圈里，接着提';
        if ((mission.held || 0) >= need) {
          mission.phase = 'run';
          mission.left = phone ? chapter.limitPhone : chapter.limit;
          mission.total = mission.left;
          mission.start = chapter.spread || ARB.startSpread;
          this.wanted = Math.max(this.wanted, 3);
          this.ensurePolice(true);
          this.placeArbRing(end, endR, true);
          this.ui.toast('窗口开了。上车或骑摩托，夹子帮来了');
          return {
            target: end,
            text: this.arbHud('故事 13/14', mission),
            done: false,
          };
        }
        return { target: start, text, done: false };
      }
      return { target: start, text: chapter.objective, done: false };
    }
    mission.left = (mission.left ?? (phone ? chapter.limitPhone : chapter.limit)) - dt;
    mission.total = mission.total || (phone ? chapter.limitPhone : chapter.limit);
    mission.start = mission.start || chapter.spread || ARB.startSpread;
    if (mission.left <= 0) {
      this.placeArbRing(null, 0, false);
      this.failMission('价差归零了。再去找汪言');
      return { failed: true };
    }
    this.placeArbRing(end, endR, true);
    const arrived = dist2(here.x, here.z, end.x, end.z) < endR * endR;
    if (arrived && !rideReady(this.vehicle)) {
      if (this.time > (this.arbRideTold || 0)) {
        this.arbRideTold = this.time + 3;
        this.ui.toast('先上车或骑链轮摩托，再平仓');
      }
      return { target: end, text: this.arbHud('故事 13/14 · 先上车', mission), done: false };
    }
    return {
      target: end,
      text: this.arbHud('故事 13/14', mission),
      done: arrived && rideReady(this.vehicle),
    };
  }

  beginArb() {
    if (this.arb) {
      this.ui.toast('这一单搬砖还没平仓');
      return false;
    }
    if (this.mission || this.race || this.war || this.raidFight() || this.rug || this.liq || this.seed || this.heist || this.moto || this.meme || this.salvage || this.nye) {
      this.ui.toast('先把手头的事做完');
      return false;
    }
    if (this.guideStep < GUIDE.length) {
      this.ui.toast('先把教程走完');
      return false;
    }
    if (this.time < (this.arbClock || 0)) {
      this.ui.toast(`下一单还在报价，${Math.ceil(this.arbClock - this.time)} 秒后再来`);
      return false;
    }
    const phone = this.phoneLayout();
    const route = pickRoute(this.rng);
    this.arb = {
      phase: 'go',
      held: 0,
      from: route.from,
      to: route.to,
      left: 0,
      total: phone ? ARB.windowPhone : ARB.window,
      start: ARB.startSpread,
    };
    this.objectiveSig = '';
    this.audio.resume();
    this.ui.toast(`闪贷搬砖：先去${route.from.name}提取凭证，再冲到${route.to.name}`);
    return true;
  }

  failArb(reason) {
    if (!this.arb && reason !== 'quiet') {
      this.endArb('quiet');
      return;
    }
    const gas = Math.min(this.usd, ARB.gas);
    if (gas > 0 && reason && reason !== 'quiet') {
      this.usd -= gas;
      this.walletSig = '';
    }
    this.arbClock = this.time + ARB.cool;
    this.endArb('fail');
    this.audio.fail();
    if (reason && reason !== 'quiet') {
      this.ui.toast(gas > 0 ? `${reason} · Gas ${fmtUsd(gas)}` : reason);
    }
  }

  endArb() {
    this.arb = null;
    if (this.arbRing && this.mission?.id !== 'story-arb') this.arbRing.visible = false;
    this.objectiveSig = '';
  }

  finishArb() {
    const run = this.arb;
    if (!run) return;
    const spread = spreadNow(run.left, run.total, run.start);
    const pay = arbPayout({
      spread,
      start: run.start,
      left: run.left,
      total: run.total,
      bike: this.vehicle?.kind === 'bike',
      tuned: tuneLevel(this.customs),
    });
    this.usd += pay;
    this.rep += 14;
    this.arbRuns = (this.arbRuns || 0) + 1;
    this.wanted = 0;
    this.ensurePolice(true);
    this.walletSig = '';
    this.arbClock = this.time + ARB.cool;
    this.endArb('done');
    this.audio.success();
    this.ui.toast(`平仓完成，+${fmtUsd(pay)} · 第 ${this.arbRuns} 单`);
    this.noteTrack('arb', 1);
    this.save();
  }

  tickArb(dt) {
    if (!this.arb) return;
    if (this.mission?.id === 'story-arb') {
      this.endArb('quiet');
      return;
    }
    const phone = this.phoneLayout();
    const run = this.arb;
    const fromR = phone ? ARB.desk.rPhone : ARB.desk.r;
    const toR = phone ? 12 : 8;
    const here = this.focus();
    if (run.phase === 'go' || run.phase === 'hold') {
      this.placeArbRing(run.from, fromR, true);
      const inside = dist2(here.x, here.z, run.from.x, run.from.z) < fromR * fromR;
      if (run.phase === 'go' && inside) {
        run.phase = 'hold';
        run.held = 0;
        this.ui.toast('站在圈里提取闪贷凭证');
      }
      if (run.phase === 'hold') {
        if (inside) run.held = (run.held || 0) + dt;
        const need = phone ? ARB.holdPhone : ARB.hold;
        if ((run.held || 0) >= need) {
          run.phase = 'run';
          run.left = run.total;
          this.wanted = Math.max(this.wanted, 2);
          this.ensurePolice(true);
          this.ui.toast(`凭证到手。价差 ${run.start.toFixed(1)}%，冲到${run.to.name}`);
        } else {
          const left = Math.max(0, Math.ceil(need - (run.held || 0)));
          const text = inside ? `搬砖 · 提取凭证 ${left}s` : `搬砖 · 回${run.from.name}提取凭证`;
          this.showMarker(run.from, text);
          return;
        }
      } else {
        this.showMarker(run.from, `搬砖 · 去${run.from.name}提取凭证`);
        return;
      }
    }
    run.left -= dt;
    if (run.left <= 0) {
      this.failArb('价差归零，这一单没做成');
      return;
    }
    this.placeArbRing(run.to, toR, true);
    const arrived = dist2(here.x, here.z, run.to.x, run.to.z) < toR * toR;
    if (arrived && !rideReady(this.vehicle)) {
      if (this.time > (this.arbRideTold || 0)) {
        this.arbRideTold = this.time + 3;
        this.ui.toast('先上车或骑链轮摩托，再平仓');
      }
      this.showMarker(run.to, this.arbHud('搬砖 · 先上车', run));
      return;
    }
    if (arrived && rideReady(this.vehicle)) {
      this.finishArb();
      return;
    }
    this.showMarker(run.to, this.arbHud('搬砖', run));
  }

  placeNyeRing(spot, radius, on) {
    if (!this.nyeRing) return;
    this.nyeRing.visible = !!on;
    if (!on || !spot) return;
    this.nyeRing.position.set(spot.x, 0.25, spot.z);
    const scale = Math.max(0.55, radius / 8);
    this.nyeRing.scale.set(scale, scale, scale);
  }

  showNyeCrate(spot, on) {
    if (!this.crate) return;
    if (this.shock?.kind === 'drop' || (this.shock?.kind === 'nye' && this.shock.dumped && !this.shock.taken)) return;
    this.crate.visible = !!on;
    if (on && spot) this.crate.position.set(spot.x, 0, spot.z);
  }

  updateNyeStory(chapter, mission, here, dt) {
    const phone = this.phoneLayout();
    const bellR = phone ? chapter.bell.rPhone : chapter.bell.r;
    const dropR = phone ? chapter.drop.rPhone : chapter.drop.r;
    const backR = phone ? chapter.back.rPhone : chapter.back.r;
    const holding = mission.phase === 'go' || mission.phase === 'hold';
    if (holding) {
      this.placeNyeRing(chapter.bell, bellR, true);
      this.showNyeCrate(null, false);
      const inside = dist2(here.x, here.z, chapter.bell.x, chapter.bell.z) < bellR * bellR;
      if (mission.phase === 'go' && inside) {
        mission.phase = 'hold';
        mission.held = mission.held || 0;
        this.ui.toast('站在圈里，跨年倒计时才会走');
      }
      if (mission.phase === 'hold') {
        if (inside) mission.held = (mission.held || 0) + dt;
        const need = phone ? chapter.holdPhone : chapter.hold;
        const left = Math.max(0, Math.ceil(need - (mission.held || 0)));
        const text = inside
          ? `故事 14/14 · 跨年倒计时 ${left}s，别出圈`
          : '故事 14/14 · 回到交易所金圈，接着倒计时';
        if ((mission.held || 0) >= need) {
          mission.phase = 'grab';
          mission.left = phone ? chapter.limitPhone : chapter.limit;
          setOrngMult(1.85);
          this.wanted = Math.max(this.wanted, 2);
          this.ensurePolice(true);
          this.placeNyeRing(chapter.drop, dropR, true);
          this.showNyeCrate(chapter.drop, true);
          this.ui.toast('倒计时结束。盘先拉后砸，交易所宕机，去抢跨年空投');
          return {
            target: chapter.drop,
            text: `故事 14/14 · 抢跨年空投 · ${Math.ceil(mission.left)}s`,
            done: false,
          };
        }
        return { target: chapter.bell, text, done: false };
      }
      return { target: chapter.bell, text: chapter.objective, done: false };
    }
    mission.left = (mission.left ?? (phone ? chapter.limitPhone : chapter.limit)) - dt;
    if (mission.left <= 0) {
      this.placeNyeRing(null, 0, false);
      this.showNyeCrate(null, false);
      this.failMission('跨年窗口关了。再去找汪言');
      return { failed: true };
    }
    if (mission.phase === 'grab') {
      this.placeNyeRing(chapter.drop, dropR, true);
      this.showNyeCrate(chapter.drop, true);
      if (dist2(here.x, here.z, chapter.drop.x, chapter.drop.z) < dropR * dropR) {
        mission.phase = 'run';
        this.showNyeCrate(null, false);
        this.placeNyeRing(chapter.back, backR, true);
        this.ui.toast('空投到手。窗口关之前送回海滩的汪言');
        return {
          target: chapter.back,
          text: `故事 14/14 · 送回汪言 · ${Math.ceil(mission.left)}s`,
          done: false,
        };
      }
      return {
        target: chapter.drop,
        text: `故事 14/14 · 抢跨年空投 · ${Math.ceil(mission.left)}s`,
        done: false,
      };
    }
    this.placeNyeRing(chapter.back, backR, true);
    this.showNyeCrate(null, false);
    return {
      target: chapter.back,
      text: `故事 14/14 · 送回汪言 · ${Math.ceil(mission.left)}s`,
      done: dist2(here.x, here.z, chapter.back.x, chapter.back.z) < backR * backR,
    };
  }

  beginNye() {
    if (this.nye) {
      this.ui.toast('这一轮跨年行情还没做完');
      return false;
    }
    if (this.mission || this.race || this.war || this.raidFight() || this.rug || this.liq || this.seed || this.heist || this.moto || this.meme || this.arb || this.salvage) {
      this.ui.toast('先把手头的事做完');
      return false;
    }
    if (this.guideStep < GUIDE.length) {
      this.ui.toast('先把教程走完');
      return false;
    }
    if (this.storyChapter < 14) {
      this.ui.toast('先把第十四章走完，再接跨年行情');
      return false;
    }
    if (this.time < (this.nyeClock || 0)) {
      this.ui.toast(`下一轮还在报价，${Math.ceil(this.nyeClock - this.time)} 秒后再来`);
      return false;
    }
    this.nye = { phase: 'go', held: 0, left: 0 };
    this.objectiveSig = '';
    this.audio.resume();
    this.ui.toast('跨年行情开始。站进金圈等倒计时，再去抢空投');
    return true;
  }

  failNye(reason) {
    if (!this.nye && reason !== 'quiet') {
      this.endNye('quiet');
      return;
    }
    const fee = Math.min(this.usd, 40);
    if (fee > 0 && reason && reason !== 'quiet') {
      this.usd -= fee;
      this.walletSig = '';
    }
    this.nyeClock = this.time + NYE.cool;
    setOrngMult(1);
    this.endNye('fail');
    this.audio.fail();
    if (reason && reason !== 'quiet') {
      this.ui.toast(fee > 0 ? `${reason} · 手续费 ${fmtUsd(fee)}` : reason);
    }
  }

  endNye() {
    this.nye = null;
    if (this.nyeRing && this.mission?.id !== 'story-nye') this.nyeRing.visible = false;
    if (this.crate && this.shock?.kind !== 'drop' && !(this.shock?.kind === 'nye' && this.shock.dumped && !this.shock.taken)) {
      this.crate.visible = false;
    }
    this.objectiveSig = '';
  }

  finishNye() {
    if (!this.nye) return;
    this.usd += NYE.prize;
    this.bal.ORNG += NYE.orng;
    this.rep += 16;
    this.nyeRuns = (this.nyeRuns || 0) + 1;
    this.wanted = 0;
    this.ensurePolice(true);
    this.walletSig = '';
    this.nyeClock = this.time + NYE.cool;
    setOrngMult(1);
    this.endNye('done');
    this.audio.success();
    this.ui.toast(`跨年行情做完，+${fmtUsd(NYE.prize)}，+${NYE.orng} ORNG · 第 ${this.nyeRuns} 轮`);
    this.noteTrack('nye', 1);
    this.save();
  }

  tickNye(dt) {
    if (!this.nye) return;
    if (this.mission?.id === 'story-nye') {
      this.endNye('quiet');
      return;
    }
    const phone = this.phoneLayout();
    const run = this.nye;
    const deskR = phone ? NYE.desk.rPhone : NYE.desk.r;
    const dropR = phone ? NYE.drop.rPhone : NYE.drop.r;
    const here = this.focus();
    if (run.phase === 'go' || run.phase === 'hold') {
      this.placeNyeRing(NYE.desk, deskR, true);
      this.showNyeCrate(null, false);
      const inside = dist2(here.x, here.z, NYE.desk.x, NYE.desk.z) < deskR * deskR;
      if (run.phase === 'go' && inside) {
        run.phase = 'hold';
        run.held = 0;
        this.ui.toast('站在圈里，跨年倒计时才会走');
      }
      if (run.phase === 'hold') {
        if (inside) run.held = (run.held || 0) + dt;
        const need = phone ? NYE.holdPhone : NYE.hold;
        if ((run.held || 0) >= need) {
          run.phase = 'grab';
          run.left = phone ? NYE.windowPhone : NYE.window;
          setOrngMult(1.7);
          this.wanted = Math.max(this.wanted, 2);
          this.ensurePolice(true);
          this.ui.toast('倒计时结束。去抢跨年空投，再送回金灯');
        } else {
          const left = Math.max(0, Math.ceil(need - (run.held || 0)));
          const text = inside ? `跨年行情 · 倒计时 ${left}s` : '跨年行情 · 回金灯圈里接着倒计时';
          this.showMarker(NYE.desk, text);
          return;
        }
      } else {
        this.showMarker(NYE.desk, '跨年行情 · 去金灯圈里等倒计时');
        return;
      }
    }
    run.left -= dt;
    if (run.left <= 0) {
      this.failNye('跨年窗口关了，这一轮没做成');
      return;
    }
    if (run.phase === 'grab') {
      this.placeNyeRing(NYE.drop, dropR, true);
      this.showNyeCrate(NYE.drop, true);
      if (dist2(here.x, here.z, NYE.drop.x, NYE.drop.z) < dropR * dropR) {
        run.phase = 'run';
        this.showNyeCrate(null, false);
        this.ui.toast('空投到手。送回交易所南边的金灯');
      } else {
        this.showMarker(NYE.drop, `跨年行情 · 抢空投 · ${Math.ceil(run.left)}s`);
        return;
      }
    }
    this.placeNyeRing(NYE.desk, deskR, true);
    this.showNyeCrate(null, false);
    if (dist2(here.x, here.z, NYE.desk.x, NYE.desk.z) < deskR * deskR) {
      this.finishNye();
      return;
    }
    this.showMarker(NYE.desk, `跨年行情 · 送回金灯 · ${Math.ceil(run.left)}s`);
  }
}
