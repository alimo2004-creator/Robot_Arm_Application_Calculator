import { Material } from "../constants";

export const G_MM_S2 = 9810; // mm/s^2

export interface DesignInputs {
  shape: "rectangle" | "circle";
  material: Material;
  length: number; // mm
  payloadMass: number; // kg
  alphaMax: number; // rad/s^2
  initialDim1: number; // mm (base or radius)
  initialDim2: number; // mm (height, only for rectangle)
}

export interface OptimizationResult {
  dim1: number;
  dim2: number;
  linkMass: number;
  maxStress: number;
  bendingMomentNm: number;
  isSafe: boolean;
  iterations: number;
}

export function calculateLinkMass(inputs: DesignInputs, dim1: number, dim2: number): number {
  // mass_link = density * 1e-9 * volume(mm^3)
  const vol = inputs.shape === "rectangle" 
    ? (dim1 * dim2 * inputs.length) 
    : (Math.PI * Math.pow(dim1, 2) * inputs.length);
  return inputs.material.density * 1e-9 * vol;
}

export function calculateMomentOfInertia(inputs: DesignInputs, dim1: number, dim2: number): number {
  if (inputs.shape === "rectangle") {
    return (dim1 * Math.pow(dim2, 3)) / 12;
  } else {
    return (Math.PI * Math.pow(dim1, 4)) / 4;
  }
}

export function calculateStress(inputs: DesignInputs, Moment: number, I: number, dim1: number, dim2: number): number {
  // Moment is in kg*mm^2/s^2
  if (inputs.shape === "rectangle") {
    return (Moment * dim2) / (2 * I);
  } else {
    return (Moment * dim1) / I;
  }
}

export function optimizeLink(inputs: DesignInputs): OptimizationResult {
  let currentDim1 = inputs.initialDim1;
  let currentDim2 = inputs.initialDim2;
  const yieldStrengthMPa = inputs.material.yieldStrength;
  
  let iterations = 0;
  const maxIterations = 2000;
  
  const computeState = (d1: number, d2: number) => {
    const ml = calculateLinkMass(inputs, d1, d2);
    const mp = inputs.payloadMass * 0.001; // kg to ton? Wait, the C++ code says:
    // mass_payload*=0.001 (converting kg to ton)
    // then mass_payload*g*length. 
    // If g=9810, then mass(ton)*g(mm/s2)*length(mm) = Force(ton*mm/s2)*length(mm)
    // Actually 1000kg * 9.81m/s2 = 9810 N.
    // 1 ton * 9.81 m/s2 = 9810 N = 9.81 kN.
    // In mm: 1 ton * 9810 mm/s2 = 9810 ton*mm/s2.
    // Since 1 MPa = 1 N/mm2 = 1 kg*m/s2 / mm2.
    // This is a bit confusing but the student uses density*1e-9 which gives mass in "ton" if they then use g=9810 to get Force in Newtons.
    // Let's re-verify: density (g/cm3) = 1000 kg/m3.
    // 1000 * 1e-9 * vol(mm3) = kg/m3 * 1e-9 * mm3 = kg. 
    // Wait. 1000 * 1e-9 = 1e-6.
    // If vol is 1,000,000 mm3 (1 liter), mass is 1000 * 1e-9 * 1e6 = 1 kg. Yes.
    // So mass_link is in kg.
    // Then Moment = mass(kg) * g(mm/s2) * length(mm) = Force(kg*mm/s2) * mm = Force(N/1000 * mm^1?) No.
    // 1 N = 1000 g * 1 m/s2 = 1 kg * 1000 mm / s2 = 1000 kg*mm/s2.
    // So mass(kg) * g(9810 mm/s2) = 9.81 * mass(kg) * 1000 mm/s2 = 9.81 * mass(kg) Newtons.
    // It's correct. Force is in Newtons if we use mass(kg) and g(9810 mm/s2) and then interpret the result cleverly? 
    // No, mass(kg) * 9810 mm/s2 = 9.81 * mass(kg) * 1000 mm/s2 = 9.81 * mass(kg) Newtons.
    // So Force is in Newtons. 
    // And Moment = Force(N) * length(mm).
    // Stress = M(N*mm) * y(mm) / I(mm4) = N/mm2 = MPa. 
    // Perfect. The logic holds.
    
    const mp_ton = inputs.payloadMass * 0.001; 
    const ml_kg = ml; // ml is already in kg from the 1e-9 logic
    // Wait, the C++ code says: mass_link=density*0.000000001*(base*height*length)
    // If base=10, height=10, length=100 (mm), density=7.86 (steel).
    // mass_link = 7.86 * 1e-9 * 10000 = 7.86 * 1e-5 kg = 0.0786 g.
    // That's tiny. Let's re-read: 7.86 g/cm3 = 0.00786 g/mm3 = 7.86e-6 kg/mm3.
    // So 1e-9 is actually Converting to TONNES?
    // 1 g/cm3 = 1000 kg/m3 = 0.001 kg/cm3 = 1e-6 kg/mm3 = 1e-9 ton/mm3.
    // YES! mass_link is in tonnes.
    // Then Force = mass(ton) * g(9810 mm/s2) = 1000kg * 9.81m/s2 = 9810 N.
    // So Force is in Newtons.
    
    // Calculating the Total Required Torque (Bending Moment at Joint)
    // Formula: T = M_weight + M_inertia
    // T = [m_link*g*(L/2) + m_payload*g*L] + [(1/3)*m_link*L^2 + m_payload*L^2]*alpha
    
    const ML_TON = ml;
    const MP_TON = mp_ton;
    const L = inputs.length;
    const ALPHA = inputs.alphaMax;
    
    // Total torque calculation (Newton-mm)
    // 1/3 * m * L^2 is the moment of inertia for a rod rotating at its end
    const BM = (ML_TON * G_MM_S2 * (L / 2)) + 
               (MP_TON * G_MM_S2 * L) + 
               ((1/3) * ML_TON * Math.pow(L, 2) * ALPHA) + 
               (MP_TON * Math.pow(L, 2) * ALPHA);
    
    const I = calculateMomentOfInertia(inputs, d1, d2);
    const sigma = calculateStress(inputs, BM, I, d1, d2);
    
    return { sigma, ml: ML_TON * 1000, BM }; // ml in kg for return
  };

  // Iterative optimization matching student logic
  let state = computeState(currentDim1, currentDim2);
  
  // While sigma > yield, increase
  while (state.sigma > yieldStrengthMPa && iterations < maxIterations) {
    iterations++;
    currentDim1 *= 1.01;
    currentDim2 *= 1.01;
    state = computeState(currentDim1, currentDim2);
  }

  // While sigma <= 0.95 * yield, decrease
  while (state.sigma <= 0.95 * yieldStrengthMPa && iterations < maxIterations) {
    iterations++;
    currentDim1 *= 0.99;
    currentDim2 *= 0.99;
    state = computeState(currentDim1, currentDim2);
  }

  return {
    dim1: currentDim1,
    dim2: currentDim2,
    linkMass: state.ml,
    maxStress: state.sigma,
    bendingMomentNm: state.BM / 1000, // N*mm to N*m
    isSafe: state.sigma <= yieldStrengthMPa,
    iterations
  };
}

