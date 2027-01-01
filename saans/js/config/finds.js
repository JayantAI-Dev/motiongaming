// Cases hidden in the valley. Each holds a piece for the guns: { find: id } in attachments.js. x, z, where: said in the workbench
export const FINDS = [
  { id: 'station', x: -60, z: -262, where: 'near the station' }, { id: 'yard', x: 186, z: -210, where: 'behind the timber yard' }, { id: 'fort', x: 206, z: 40, where: 'below the fort' },
  { id: 'mast', x: 246, z: 236, where: 'on the ridge of the mast' }, { id: 'boat', x: -148, z: 280, where: 'near the boathouse' }, { id: 'fields', x: -264, z: 250, where: 'in the far fields' },
];
// Guns that lie on a crate in the valley, mission by mission (0: walking free). Whoever takes one keeps it. [gun, x, z]
export const LOOT = {
  0: [['bijli', -262, 102], ['garaj', -124, 46], ['cheel', 33, 54], ['toofan', 262, 212]],
  1: [['bijli', -226, 88], ['garaj', -124, 46]], 2: [['garaj', -70, 80], ['cheel', 33, 54]], 3: [['bijli', -46, -150], ['garaj', -94, -258]], 4: [['bijli', -158, -12], ['garaj', -112, 16]],
  5: [['cheel', 150, 112], ['toofan', 262, 212]], 6: [['bijli', -182, 222], ['garaj', -126, 297]], 7: [['cheel', -240, 204], ['garaj', -214, 226]], 8: [['toofan', 150, 40], ['garaj', 212, 4]],
};
// what the men carry and leave behind: a marksman, and everybody else
export const LEAVE = { mark: 'cheel', man: 'toofan' };
