import { SimState, SimConfig, BaseStation } from '../types';
import { makeUser } from '../model/mobility';
import { GANSimulator } from '../model/gan';

const BS_COLORS = ['#58a6ff', '#3fb950', '#f0883e', '#d2a8ff'];

export function makeBaseStations(w: number, h: number): BaseStation[] {
  // Place 4 BSs in a roughly symmetric pattern
  return [
    { id: 0, pos: { x: w * 0.25, y: h * 0.28 }, color: BS_COLORS[0] },
    { id: 1, pos: { x: w * 0.72, y: h * 0.25 }, color: BS_COLORS[1] },
    { id: 2, pos: { x: w * 0.22, y: h * 0.73 }, color: BS_COLORS[2] },
    { id: 3, pos: { x: w * 0.70, y: h * 0.72 }, color: BS_COLORS[3] },
  ];
}

export function makeInitialState(
  canvasW: number,
  canvasH: number
): { state: SimState; gan: GANSimulator } {
  // Network map occupies left half of canvas
  const mapW = canvasW * 0.48;
  const mapH = canvasH;

  const config: SimConfig = {
    numUsers: 30,
    snrDb: 20,
    pathLossExp: 3.0,
    mobilitySpeed: 1.0,
    ganSpeed: 3,
  };

  const baseStations = makeBaseStations(mapW, mapH);

  const users = Array.from({ length: config.numUsers }, (_, i) => {
    const bsId = i % baseStations.length;
    return makeUser(i, bsId, { w: mapW, h: mapH });
  });

  const gan = new GANSimulator();

  const state: SimState = {
    users,
    baseStations,
    config,
    gan: {
      epoch: 0,
      maxEpochs: 600,
      gLoss: [],
      dLoss: [],
      realMags: [],
      fakeMags: [],
      isTraining: true,
      speed: config.ganSpeed,
    },
    time: 0,
    canvasW,
    canvasH,
  };

  return { state, gan };
}

export function rebuildUsers(state: SimState): void {
  const mapW = state.canvasW * 0.48;
  const mapH = state.canvasH;
  const n = state.config.numUsers;
  const bsCount = state.baseStations.length;
  state.users = Array.from({ length: n }, (_, i) =>
    makeUser(i, i % bsCount, { w: mapW, h: mapH })
  );
}
