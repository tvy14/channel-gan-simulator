export interface Vec2 { x: number; y: number; }

export interface User {
  id: number;
  pos: Vec2;
  target: Vec2;
  speed: number;         // pixels per second
  bsId: number;          // assigned base station
  channelMag: number;    // |h| — updated each tick
  snr: number;           // dB
  trail: Vec2[];         // last N positions for trail effect
}

export interface BaseStation {
  id: number;
  pos: Vec2;
  color: string;
}

export interface GANState {
  epoch: number;
  maxEpochs: number;
  gLoss: number[];       // generator loss history (last 200)
  dLoss: number[];       // discriminator loss history (last 200)
  realMags: number[];    // real |h| samples (last 80)
  fakeMags: number[];    // generated |h| samples (last 80)
  isTraining: boolean;
  speed: number;         // epochs per animation frame
}

export interface SimConfig {
  numUsers: number;
  snrDb: number;
  pathLossExp: number;
  mobilitySpeed: number; // pixels/s multiplier
  ganSpeed: number;      // epochs per frame
}

export interface SimState {
  users: User[];
  baseStations: BaseStation[];
  gan: GANState;
  config: SimConfig;
  time: number;          // seconds elapsed
  canvasW: number;
  canvasH: number;
}
