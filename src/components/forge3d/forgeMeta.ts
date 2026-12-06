/**
 * Where the forge's mouth is, measured off the model rather than guessed.
 * Units are fractions of the model's longest side, so multiply by whatever
 * scale the scene applies. Written by tools/brand/build-forge-model.py.
 */
export const FORGE_BOWL = {
  centre: [0.0144, 0.2433, 0.1965] as [number, number, number],
  axis: [-0.0836, 0.3883, 0.9177] as [number, number, number],
  radius: 0.1316,
};
