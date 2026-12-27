/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import { EmoteModal } from './components/EmoteModal';
import { GameHUD } from './components/GameHUD';
import { MobileControls } from './components/MobileControls';
import { PauseModal } from './components/PauseModal';
import { PhoneModal } from './components/PhoneModal';
import { TitleScreen } from './components/TitleScreen';
import { TrainerModal } from './components/TrainerModal';
import { ViceHubModal } from './components/ViceHubModal';
import { WeaponWheel } from './components/WeaponWheel';
import { WorldMapModal } from './components/WorldMapModal';
import {
  BharatViceEngine,
  loadPersistedStats,
  savePersistedStats,
} from './game/engine';
import type {
  AtmosphereMode,
  BiomeId,
  CheatAction,
  ControlInput,
  EmoteId,
  HudSnapshot,
  ProtagonistId,
  VehicleKind,
  WeaponId,
} from './game/types';

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<BharatViceEngine | null>(null);

  const [initialStats] = useState(() => loadPersistedStats());
  const [showTouchControls, setShowTouchControls] = useState(
    initialStats.showTouchControls,
  );
  const [touchLayout, setTouchLayout] = useState<'joystick' | 'arrows'>(
    initialStats.touchLayout,
  );
  const [initError, setInitError] = useState<string | null>(null);
  const [profileOpen, setProfileOpen] = useState(false);
  const [phoneOpen, setPhoneOpen] = useState(false);
  const [emoteOpen, setEmoteOpen] = useState(false);

  const [hud, setHud] = useState<HudSnapshot>({
    phase: 'title',
    protagonist: initialStats.protagonist,
    animState: 'idle',
    crouching: false,
    dodging: false,
    wheelOpen: false,
    mapOpen: false,
    trainerOpen: false,
    trainer: {
      godMode: false,
      infiniteAmmo: false,
      infiniteNitro: false,
      neverWanted: false,
      megaJump: false,
      jetpack: false,
      carsFly: false,
      perfectHandling: false,
      riotMode: false,
      gameSpeed: 1.0,
      cheatsUsed: 0,
    },
    eagleEye: false,
    radio: initialStats.radio,
    inventory: {
      traumaKits: 2,
      chai: 3,
      jammers: 2,
      activeWeapon: 'pistol',
      ammo: {
        fists: 999,
        bat: 999,
        pistol: 48,
        smg: 96,
        rifle: 120,
        sniper: 24,
        shotgun: 18,
        rocket: 8,
        jammer: 3,
      },
    },
    activeEvent: null,
    eventDistance: 0,
    cash: initialStats.cash,
    bestCash: initialStats.bestCash,
    health: 100,
    armor: 50,
    nitro: 100,
    speedKmh: 0,
    gear: 'N',
    carDamage: 0,
    bestSpeedKmh: 0,
    wanted: 0,
    inVehicle: false,
    vehicleName: 'On Foot',
    vehicleKind: null,
    nearVehicleName: null,
    slowMo: false,
    slowMoEnergy: 100,
    atmosphere: initialStats.atmosphere,
    cameraMode: 'chase',
    muted: initialStats.muted,
    missionTitle: 'Marine Drive Chai Drop',
    missionReward: 1200,
    missionDistance: 80,
    missionCompleted: initialStats.missions,
    playerX: 0,
    playerZ: 70,
    playerHeading: Math.PI,
    blips: [],
    toast: null,
    repairNearby: false,
    driftScore: 0,
    fps: 60,
    currentBiome: 'mumbai',
    biomeLabel: 'Mumbai Metropolis',
    chunkX: 0,
    chunkZ: 0,
    discoveredCount: 4,
    discoveredChunks: [],
    worldSeed: initialStats.worldSeed ?? 2087,
    activeEmote: null,
    climbPrompt: null,
    orbitTurntable: false,
  });

  useEffect(() => {
    const el = mountRef.current;
    if (!el) return;
    let engine: BharatViceEngine | null = null;
    try {
      engine = new BharatViceEngine(el, initialStats, (snap) => {
        setHud(snap);
      });
      engineRef.current = engine;
      setInitError(null);
    } catch (err) {
      setInitError(err instanceof Error ? err.message : 'Unable to initialize 3D WebGL renderer.');
    }
    return () => {
      engine?.dispose();
      engineRef.current = null;
    };
  }, [initialStats]);

  const handleStart = useCallback(() => engineRef.current?.startGame(), []);
  const handlePause = useCallback(() => engineRef.current?.togglePause(), []);
  const handleRespawn = useCallback(() => engineRef.current?.respawnPlayer(), []);
  const handleCycleCamera = useCallback(() => engineRef.current?.cycleCamera(), []);
  const handleSlowMo = useCallback(() => engineRef.current?.toggleSlowMo(), []);
  const handleEnterExit = useCallback(() => engineRef.current?.triggerEnterExit(), []);
  const handleJump = useCallback(() => engineRef.current?.triggerJump(), []);
  const handleSwitchProtagonist = useCallback(() => engineRef.current?.switchProtagonist(), []);
  const handleOpenWheel = useCallback(() => engineRef.current?.setWheelOpen(true), []);
  const handleCloseWheel = useCallback(() => engineRef.current?.setWheelOpen(false), []);
  const handleOpenMap = useCallback(() => engineRef.current?.setMapOpen(true), []);
  const handleCloseMap = useCallback(() => engineRef.current?.setMapOpen(false), []);
  const handleOpenTrainer = useCallback(() => engineRef.current?.setTrainerOpen(true), []);
  const handleCloseTrainer = useCallback(() => engineRef.current?.setTrainerOpen(false), []);
  const handleApplyCheat = useCallback((action: CheatAction) => engineRef.current?.applyCheat(action), []);
  const handleSpawnVehicle = useCallback((kind: VehicleKind) => engineRef.current?.spawnVehicle(kind), []);
  const handleSetGameSpeed = useCallback((speed: number) => engineRef.current?.setGameSpeed(speed), []);
  const handleWarpBiome = useCallback((biome: BiomeId) => engineRef.current?.warpToBiome(biome), []);
  const handleWarpChunk = useCallback((cx: number, cz: number) => engineRef.current?.warpToChunk(cx, cz), []);
  const handleFastTravel = useCallback(
    (x: number, z: number, label: string) => engineRef.current?.fastTravel(x, z, label),
    [],
  );
  const handleDodge = useCallback(() => engineRef.current?.triggerDodge(), []);
  const handleCrouch = useCallback(() => engineRef.current?.toggleCrouch(), []);
  const handleCycleRadio = useCallback(() => engineRef.current?.cycleRadio(), []);
  const handleToggleEagleEye = useCallback(() => engineRef.current?.triggerEagleEye(), []);
  const handleSelectWeapon = useCallback((w: WeaponId) => engineRef.current?.selectWeapon(w), []);
  const handleUseItem = useCallback((k: 'trauma' | 'chai' | 'jammer') => engineRef.current?.useConsumable(k), []);
  const handleSelectProtagonist = useCallback((id: ProtagonistId) => {
    const engine = engineRef.current;
    if (!engine) return;
    // Cycle until matching protagonist id (3 total protagonists)
    if (hud.protagonist === id) return;
    engine.switchProtagonist();
    const order: ProtagonistId[] = ['aarav', 'meera', 'cyber'];
    const curIdx = order.indexOf(hud.protagonist);
    const targetIdx = order.indexOf(id);
    if ((curIdx + 2) % 3 === targetIdx) {
      engine.switchProtagonist();
    }
  }, [hud.protagonist]);

  const handleSelectEmote = useCallback((em: EmoteId | null) => engineRef.current?.setEmote(em), []);
  const handleToggleOrbit = useCallback(() => engineRef.current?.toggleOrbitCamera(), []);
  const handleToggleTurntable = useCallback(() => engineRef.current?.toggleOrbitTurntable(), []);
  const handleOrbitPreset = useCallback((deg: number) => engineRef.current?.setOrbitPreset(deg), []);

  useEffect(() => {
    if (hud.phase !== 'playing') return;
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      const k = e.key.toLowerCase();
      if (k === 'p') {
        e.preventDefault();
        setPhoneOpen(false);
        setEmoteOpen(false);
        setProfileOpen((v) => !v);
      } else if (k === 'f') {
        e.preventDefault();
        setProfileOpen(false);
        setEmoteOpen(false);
        setPhoneOpen((v) => !v);
      } else if (k === 'b') {
        e.preventDefault();
        setProfileOpen(false);
        setPhoneOpen(false);
        setEmoteOpen((v) => !v);
      } else if (k === 'escape' && (profileOpen || phoneOpen || emoteOpen)) {
        e.stopPropagation();
        e.preventDefault();
        setProfileOpen(false);
        setPhoneOpen(false);
        setEmoteOpen(false);
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [hud.phase, profileOpen, phoneOpen, emoteOpen]);

  const handleTouchInput = useCallback((partial: Partial<ControlInput>) => {
    engineRef.current?.setTouchInput(partial);
  }, []);

  const handleToggleMute = useCallback(() => {
    const next = !hud.muted;
    engineRef.current?.setMuted(next);
    const cur = loadPersistedStats();
    savePersistedStats({ ...cur, muted: next });
  }, [hud.muted]);

  const handleAtmosphere = useCallback((mode: AtmosphereMode) => {
    engineRef.current?.applyAtmosphere(mode);
    const cur = loadPersistedStats();
    savePersistedStats({ ...cur, atmosphere: mode });
  }, []);

  const handleToggleTouch = useCallback(() => {
    setShowTouchControls((prev) => {
      const next = !prev;
      const cur = loadPersistedStats();
      savePersistedStats({ ...cur, showTouchControls: next });
      return next;
    });
  }, []);

  const handleSetTouchLayout = useCallback((layout: 'joystick' | 'arrows') => {
    setTouchLayout(layout);
    const cur = loadPersistedStats();
    savePersistedStats({ ...cur, touchLayout: layout });
  }, []);

  return (
    <div className="relative h-full w-full overflow-hidden bg-[#12100e]">
      {/* Isolated WebGL canvas host — never re-rendered by HUD state changes */}
      <div ref={mountRef} className="absolute inset-0 h-full w-full" />

      {initError && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#12100e] p-6 text-center text-[#f7efe0]">
          <div className="gta-panel max-w-md rounded-lg p-6">
            <h2 className="font-display text-2xl font-bold text-[#fbbf24]">WebGL Unavailable</h2>
            <p className="mt-2 text-sm text-[#e8d6b8]/85">{initError}</p>
            <p className="mt-3 text-xs text-[#e8d6b8]/65">
              Enable hardware acceleration or try opening the app in a modern browser.
            </p>
          </div>
        </div>
      )}

      {!initError && hud.phase === 'title' && (
        <TitleScreen
          bestCash={hud.bestCash}
          atmosphere={hud.atmosphere}
          onSelectAtmosphere={handleAtmosphere}
          onStart={handleStart}
        />
      )}

      {hud.phase === 'playing' && (
        <>
          <GameHUD
            hud={hud}
            showTouchControls={showTouchControls}
            onToggleTouchControls={handleToggleTouch}
            onToggleMute={handleToggleMute}
            onPause={handlePause}
            onCycleCamera={handleCycleCamera}
            onCycleAtmosphere={handleAtmosphere}
            onSwitchProtagonist={handleSwitchProtagonist}
            onOpenWheel={handleOpenWheel}
            onOpenMap={handleOpenMap}
            onOpenTrainer={handleOpenTrainer}
            onOpenProfile={() => {
              setPhoneOpen(false);
              setProfileOpen(true);
            }}
            onOpenPhone={() => {
              setProfileOpen(false);
              setEmoteOpen(false);
              setPhoneOpen(true);
            }}
            onOpenEmotes={() => {
              setProfileOpen(false);
              setPhoneOpen(false);
              setEmoteOpen(true);
            }}
            onToggleOrbit={handleToggleOrbit}
            onToggleTurntable={handleToggleTurntable}
            onOrbitPreset={handleOrbitPreset}
            onCycleRadio={handleCycleRadio}
            onToggleEagleEye={handleToggleEagleEye}
          />
          {showTouchControls && !hud.wheelOpen && !hud.mapOpen && !hud.trainerOpen && !profileOpen && !phoneOpen && !emoteOpen && (
            <MobileControls
              inVehicle={hud.inVehicle}
              nearVehicleName={hud.nearVehicleName}
              slowMo={hud.slowMo}
              crouching={hud.crouching}
              layout={touchLayout}
              jetpack={hud.trainer.jetpack}
              carsFly={hud.trainer.carsFly}
              onInput={handleTouchInput}
              onEnterExit={handleEnterExit}
              onJump={handleJump}
              onDodge={handleDodge}
              onCrouch={handleCrouch}
              onSlowMo={handleSlowMo}
              onOpenWheel={handleOpenWheel}
            />
          )}
          {hud.wheelOpen && (
            <WeaponWheel
              inventory={hud.inventory}
              health={hud.health}
              eagleEye={hud.eagleEye}
              infiniteAmmo={hud.trainer.infiniteAmmo}
              onSelectWeapon={handleSelectWeapon}
              onUseItem={handleUseItem}
              onToggleEagleEye={handleToggleEagleEye}
              onSpawnVehicle={handleSpawnVehicle}
              onClose={handleCloseWheel}
            />
          )}
          {hud.mapOpen && (
            <WorldMapModal
              hud={hud}
              onClose={handleCloseMap}
              onFastTravel={handleFastTravel}
              onWarpBiome={handleWarpBiome}
              onWarpChunk={handleWarpChunk}
            />
          )}
          {hud.trainerOpen && (
            <TrainerModal
              trainer={hud.trainer}
              atmosphere={hud.atmosphere}
              inVehicle={hud.inVehicle}
              onApplyCheat={handleApplyCheat}
              onSpawnVehicle={handleSpawnVehicle}
              onSetAtmosphere={handleAtmosphere}
              onSetGameSpeed={handleSetGameSpeed}
              onClose={handleCloseTrainer}
            />
          )}
          {profileOpen && (
            <ViceHubModal
              hud={hud}
              showTouchControls={showTouchControls}
              onSelectProtagonist={handleSelectProtagonist}
              onSwitchProtagonist={handleSwitchProtagonist}
              onUseTrauma={() => handleUseItem('trauma')}
              onOpenMap={handleOpenMap}
              onOpenTrainer={handleOpenTrainer}
              onSelectAtmosphere={handleAtmosphere}
              onToggleTouchControls={handleToggleTouch}
              onToggleMute={handleToggleMute}
              onClose={() => setProfileOpen(false)}
            />
          )}
          {phoneOpen && (
            <PhoneModal
              hud={hud}
              onOpenMap={handleOpenMap}
              onOpenProfile={() => setProfileOpen(true)}
              onOpenTrainer={handleOpenTrainer}
              onUseTrauma={() => handleUseItem('trauma')}
              onCycleRadio={handleCycleRadio}
              onCycleAtmosphere={handleAtmosphere}
              onSpawnVehicle={handleSpawnVehicle}
              onSwitchProtagonist={handleSwitchProtagonist}
              onClose={() => setPhoneOpen(false)}
            />
          )}
          {emoteOpen && (
            <EmoteModal
              activeEmote={hud.activeEmote}
              onSelectEmote={handleSelectEmote}
              onClose={() => setEmoteOpen(false)}
            />
          )}
        </>
      )}

      {(hud.phase === 'paused' || hud.phase === 'wasted') && (
        <PauseModal
          hud={hud}
          showTouchControls={showTouchControls}
          touchLayout={touchLayout}
          onResume={handlePause}
          onRespawn={handleRespawn}
          onSelectAtmosphere={handleAtmosphere}
          onToggleTouchControls={handleToggleTouch}
          onSetTouchLayout={handleSetTouchLayout}
        />
      )}
    </div>
  );
}
