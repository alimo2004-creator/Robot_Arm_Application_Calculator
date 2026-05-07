export interface Material {
  name: string;
  yieldStrength: number; // MPa
  density: number; // g/cm^3
}

export interface Motor {
  name: string;
  mass: number; // kg
  torque: number; // Nm
  diameter: number; // mm
  width: number; // mm
  speed: number; // RPM (omega in the C++ code is RPM, converted later)
}

export interface Gearbox {
  name: string;
  ratio: number;
  mass: number; // kg
  diameter: number; // mm
  efficiency: number; // eff
  width: number; // mm
}

export const MATERIALS: Material[] = [
  { name: "Cast Iron", yieldStrength: 130, density: 7.3 },
  { name: "Copper nickel", yieldStrength: 130, density: 8.94 },
  { name: "Brass", yieldStrength: 200, density: 8.73 },
  { name: "Aluminum", yieldStrength: 241, density: 2.7 },
  { name: "Steel", yieldStrength: 247, density: 7.58 },
  { name: "Acrylic", yieldStrength: 1.16, density: 72 }, // Fixed a density/yield swap in user code? Actually let me double check user code.
  // User code: {72, 1.16, "Acrylic"}, {70, 8.92, "Copper"}, ...
  // Order in class: yield, density, name
  { name: "Acrylic", yieldStrength: 72, density: 1.16 },
  { name: "Copper", yieldStrength: 70, density: 8.92 },
  { name: "Stainless steel", yieldStrength: 275, density: 7.86 },
  { name: "Tungsten", yieldStrength: 941, density: 19.25 },
];

export const MOTORS: Motor[] = [
  { name: "EC-max 22 25W (283856)", mass: 0.11, torque: 0.023, diameter: 22, width: 48.5, speed: 9800 },
  { name: "EC-max 22 25W High Speed", mass: 0.11, torque: 0.0218, diameter: 22, width: 48.5, speed: 12900 },
  { name: "EC-max 22 25W Variant B", mass: 0.11, torque: 0.0227, diameter: 22, width: 48.5, speed: 12900 },
  { name: "EC-max 22 25W Low Speed", mass: 0.09, torque: 0.027, diameter: 22, width: 48.5, speed: 4390 },
  { name: "EC-max 22 15W Compact", mass: 0.08, torque: 0.0106, diameter: 22, width: 32, speed: 12100 },
  { name: "EC-max 22 15W Compact B", mass: 0.08, torque: 0.0108, diameter: 22, width: 32, speed: 12100 },
  { name: "EC-max 30 40W", mass: 0.15, torque: 0.0334, diameter: 30, width: 42, speed: 9250 },
  { name: "EC-max 30 60W High Speed", mass: 0.20, torque: 0.0734, diameter: 30, width: 47, speed: 17500 },
  { name: "EC-max 30 90W", mass: 0.25, torque: 0.111, diameter: 30, width: 65, speed: 17200 },
  { name: "EC-max 30 90W Low Speed", mass: 0.25, torque: 0.118, diameter: 30, width: 65, speed: 13100 },
  { name: "EC-max 22 25W No-Load", mass: 0.12, torque: 0.023, diameter: 22, width: 48.5, speed: 12400 },
  { name: "EC-max 22 25W Max Speed", mass: 0.12, torque: 0.023, diameter: 22, width: 48.5, speed: 18000 },
  { name: "EC-max 16 8W", mass: 0.042, torque: 0.0084, diameter: 16, width: 34, speed: 10200 },
  { name: "EC-max 16 8W High Speed", mass: 0.042, torque: 0.008, diameter: 16, width: 34, speed: 13500 },
  { name: "EC-max 40 70W", mass: 0.310, torque: 0.085, diameter: 40, width: 70, speed: 7800 },
  { name: "EC-max 40 120W", mass: 0.460, torque: 0.130, diameter: 40, width: 100, speed: 8200 },
  { name: "RE 25 20W", mass: 0.130, torque: 0.026, diameter: 25, width: 54, speed: 9500 },
  { name: "RE 30 60W", mass: 0.238, torque: 0.088, diameter: 30, width: 68, speed: 8700 },
  { name: "RE 40 150W", mass: 0.480, torque: 0.170, diameter: 40, width: 71, speed: 6900 },
  { name: "EC-max 22 25W 12V (283856)", mass: 0.110, torque: 0.0230, diameter: 22, width: 48.5, speed: 12400 },
  { name: "EC-max 22 25W 18V (283857)", mass: 0.110, torque: 0.0218, diameter: 22, width: 48.5, speed: 12900 },
  { name: "EC-max 22 25W 24V (283858)", mass: 0.110, torque: 0.0227, diameter: 22, width: 48.5, speed: 12900 },
  { name: "EC-max 22 25W 36V (283859)", mass: 0.110, torque: 0.0225, diameter: 22, width: 48.5, speed: 12200 },
  { name: "EC-max 22 25W 48V (283860)", mass: 0.110, torque: 0.0232, diameter: 22, width: 48.5, speed: 12900 }
];

export const GEARBOXES: Gearbox[] = [
  { name: "GPX22 3.9:1", ratio: 3.9, mass: 0.056, diameter: 22, efficiency: 0.96, width: 21.6 },
  { name: "GPX22 6.6:1", ratio: 6.6, mass: 0.045, diameter: 22, efficiency: 0.90, width: 19.9 },
  { name: "GPX22 10:1", ratio: 10, mass: 0.050, diameter: 22, efficiency: 0.92, width: 22 },
  { name: "GPX22 16:1", ratio: 16, mass: 0.055, diameter: 22, efficiency: 0.88, width: 24 },
  { name: "GPX22 44:1 (SP)", ratio: 44, mass: 0.106, diameter: 22, efficiency: 0.80, width: 48.6 },
  { name: "GPX22 44:1 (Ceramic)", ratio: 44, mass: 0.058, diameter: 22, efficiency: 0.81, width: 26.4 },
  { name: "GPX22 64:1", ratio: 64, mass: 0.060, diameter: 22, efficiency: 0.78, width: 30 },
  { name: "GPX22 100:1", ratio: 100, mass: 0.065, diameter: 22, efficiency: 0.75, width: 32 },
  { name: "GP22 333:1 HD", ratio: 333, mass: 0.070, diameter: 22, efficiency: 0.65, width: 45 },
  { name: "GPX22 439:1", ratio: 439, mass: 0.089, diameter: 22, efficiency: 0.66, width: 43 },
  { name: "GPX22 734:1", ratio: 734, mass: 0.090, diameter: 22, efficiency: 0.66, width: 43 },
  { name: "GP22 4.4:1 HP", ratio: 4.4, mass: 0.060, diameter: 22, efficiency: 0.84, width: 25.25 },
  { name: "GPX16 5.4:1", ratio: 5.4, mass: 0.018, diameter: 16, efficiency: 0.89, width: 14.5 },
  { name: "GPX16 29:1", ratio: 29, mass: 0.021, diameter: 16, efficiency: 0.80, width: 18.2 },
  { name: "GPX16 118:1", ratio: 118, mass: 0.025, diameter: 16, efficiency: 0.73, width: 21.9 },
  { name: "GPX32 14:1", ratio: 14, mass: 0.145, diameter: 32, efficiency: 0.85, width: 35.8 },
  { name: "GPX32 33:1", ratio: 33, mass: 0.180, diameter: 32, efficiency: 0.75, width: 42.5 },
  { name: "GPX32 190:1", ratio: 190, mass: 0.215, diameter: 32, efficiency: 0.65, width: 49.2 },
  { name: "GPX32 456:1", ratio: 456, mass: 0.220, diameter: 32, efficiency: 0.65, width: 49.2 },
  { name: "GP 32 A 33:1", ratio: 33, mass: 0.165, diameter: 32, efficiency: 0.75, width: 43.1 },
  { name: "GP 32 A 190:1", ratio: 190, mass: 0.205, diameter: 32, efficiency: 0.65, width: 49.8 },
  { name: "GP 32 C 456:1", ratio: 456, mass: 0.210, diameter: 32, efficiency: 0.65, width: 49.8 }
];

