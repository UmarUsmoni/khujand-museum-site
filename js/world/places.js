/* Where the stories of the maquette happen: pin = the point under the name, the rest is the way the camera looks at it
   (the middle of the picture, distance, angles as in tour.js, turn = how far it drifts while the text is read).
   Names as in the texts (data/i18n: era.<epoch>.<name>). */
export const PLACES = [
  { // Sogdiana
    wall: { pin: [2, 9, -14], at: [12, 3, -12], dist: 61, az: 118, el: 14 }, // round the corner: one side in the sun, the northern one along the river
    rampart: { pin: [-40, 5, 20], at: [-36, 1, 18], dist: 66, az: -38, el: 21 },
    jars: { pin: [18.6, 5, -6], at: [17, 3, -4], dist: 42, az: 24, el: 36 },
    saka: { pin: [34, 5, -43], at: [33, 2, -41], dist: 52, az: 42, el: 15 }
  },
  { // Alexandria
    gate: { pin: [14, 13, 18], at: [12, 5, 14], dist: 66, az: 16, el: 13 },
    works: { pin: [-24, 9, 8], at: [-22, 3, 5], dist: 54, az: -58, el: 21 },
    settlers: { pin: [-30, 5, 33], at: [-26, 1, 30], dist: 58, az: -28, el: 24 },
    engines: { pin: [-8, 6, -24], at: [-10, 2, -25], dist: 46, az: -72, el: 15 },
    crossing: { pin: [-20, 4, -28], at: [-22, 0, -27], dist: 40, az: -30, el: 13 },
    question: { pin: [31, 13, 17], at: [8, 0, 2], dist: 128, az: 38, el: 20 }
  },
  { // the siege
    island: { pin: [-44, 14, -33], at: [-44, 5, -32], dist: 62, az: -30, el: 11 },
    boats: { pin: [-58, 3, -27], at: [-55, 1, -27], dist: 40, az: -58, el: 13 },
    causeway: { pin: [-25, 4, -25], at: [-26, 1, -23], dist: 42, az: -14, el: 20 },
    camp: { pin: [-54, 7, 33], at: [-48, 3, 28], dist: 58, az: -26, el: 18 },
    engines: { pin: [-62, 11, -15], at: [-56, 5, -15], dist: 40, az: -22, el: 15 },
    town: { pin: [3, 21, -2], at: [6, 6, 2], dist: 66, az: 18, el: 34 },
    fate: { pin: [-62, 6, -40], at: [-52, 2, -34], dist: 78, az: 58, el: 16 }
  },
  { // today
    museum: { pin: [14, 14, 18], at: [14, 6, 16], dist: 46, az: 10, el: 9 },
    gate: { pin: [36.5, 10, 8], at: [33, 4, 7], dist: 56, az: 64, el: 20 },
    domes: { pin: [-38, 17, -4], at: [-36, 5, -4], dist: 54, az: -30, el: 18 },
    ark: { pin: [23, 13.5, -6], at: [22, 5, -5], dist: 60, az: 34, el: 26 },
    mahalla: { pin: [-6, 9, -2], at: [-4, 3, -2], dist: 50, az: -12, el: 34 },
    kamol: { pin: [-23, 11, 32], at: [-22, 4, 30], dist: 46, az: -14, el: 14 },
    ridge: { pin: [-10, 20, -58], at: [0, 6, -34], dist: 120, az: 6, el: 11 }
  }
];
