// The rifle and the hands that hold it. Lengths in metres, the muzzle looks along -z, the axis of the barrel is y = 0
export const STOCK = [ // z, top, bottom, half width: the wood is drawn smoothly from one to the next
  [-.475, -.016, -.030, .0100], [-.462, -.011, -.040, .0155], [-.40, -.008, -.049, .0190], [-.28, -.008, -.056, .0215], [-.16, -.008, -.062, .0225], [-.04, -.008, -.066, .0225], [.035, -.009, -.064, .0215], [.062, -.013, -.068, .0200],
  [.085, -.026, -.086, .0180], [.105, -.033, -.106, .0175], [.128, -.038, -.114, .0175], [.150, -.040, -.106, .0170], [.175, -.039, -.090, .0168], [.21, -.034, -.086, .0180], [.27, -.026, -.103, .0200], [.34, -.021, -.127, .0208], [.405, -.019, -.146, .0205], [.420, -.020, -.147, .0200] ];
export const LOOK = {
  dark: [.050, .021, .009], light: [.215, .100, .040], oil: .46,  // walnut, and how matt its oil is
  blued: [.040, .047, .060], black: [.020, .021, .023], bright: [.20, .20, .21],
  skin: [.80, .60, .47], cloth: [132, 44, 34],
};
// while running: where the rifle goes and how it turns. Low and across the body, the butt stays out of the picture
export const RUN = { p: [.128, -.262, -.315], r: [-.10, .16, .16], pace: 6.5 };
export const ELBOW = { left: [-.20, -.40, .16], right: [.17, -.26, .10] };   // the shoulders the arms hang from: low enough that no sleeve ends in the picture
