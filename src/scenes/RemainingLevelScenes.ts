import {
  MOON_RESCUE_LEVEL,
  ORBIT_ALTITUDE_LEVEL,
  PLANET_CREATOR_LEVEL,
  SYSTEM_DESIGN_LEVEL,
} from '../levels/DiscoveryLevels';
import { DiscoveryLevelScene } from './DiscoveryLevelScene';

export class OrbitAltitudeScene extends DiscoveryLevelScene {
  constructor() { super(ORBIT_ALTITUDE_LEVEL); }
}

export class MoonRescueScene extends DiscoveryLevelScene {
  constructor() { super(MOON_RESCUE_LEVEL); }
}

export class SystemDesignerScene extends DiscoveryLevelScene {
  constructor() { super(SYSTEM_DESIGN_LEVEL); }
}

export class PlanetCreatorScene extends DiscoveryLevelScene {
  constructor() { super(PLANET_CREATOR_LEVEL); }
}
