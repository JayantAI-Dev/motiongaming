// How the jeep and the lorry look
export const CAR = {
  dust: .80, mud: .85, scratch: .55, dent: .0035,   // how much dust, mud splashes and scratches (0 to 1), and how uneven the panels are (m)
  dustC: [.300, .215, .135], mudC: [.105, .070, .042],
  paint: .36, glass: .40,                          // how matt the paint is, and how dark the glass is
  wheel: { r: .405, y: .405, z: [-1.125, 1.305], x: .66 },   // the wheels of the jeep: radius and places
};
