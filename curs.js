/*
 * Catàleg del curs: apartats, teoria i activitats.
 *
 * Aquí només es diu QUÈ hi ha. Què està obert ho decideix el professor des de professor.html
 * (es desa al repositori privat). Un element nou surt tancat fins que l'obris.
 *
 * Cada element de teoria o d'activitats:
 *   { id: 'nom-curt', titol: '...', desc: '...', url: 'carpeta/' }
 *   id: minúscules, números i guions; únic dins del seu subapartat. No el canviïs un cop obert.
 *   url: relativa a l'arrel del lloc (per exemple 'hotel-sql/' o 'teoria/u1/index.html').
 */
self.CURS = {
  titol: 'Bases de dades',
  subtitol: 'DAW · Curs 2026-27',
  apartats: [
    { id: 'u1', titol: 'Introducció a les bases de dades i model entitat-relació', teoria: [], activitats: [] },
    { id: 'u2', titol: 'Model relacional. Transformació del model entitat-relació a relacional', teoria: [], activitats: [] },
    { id: 'u3', titol: 'Llenguatge SQL per a la definició de dades', teoria: [], activitats: [] },
    { id: 'u4', titol: 'Llenguatge SQL per a la manipulació de dades', teoria: [], activitats: [] },
    {
      id: 'u5', titol: 'Llenguatge SQL, consultes i manipulació amb consultes', teoria: [],
      activitats: [
        { id: 'hotel-sql', titol: 'Hotel SQL', desc: '287 consultes SELECT sobre la base de dades d\'una cadena hotelera, amb pistes, rangs i insígnies.', url: 'hotel-sql/' }
      ]
    },
    { id: 'u6', titol: 'Normalització i importació / exportació', teoria: [], activitats: [] },
    { id: 'u7', titol: 'Programació de bases de dades relacionals', teoria: [], activitats: [] },
    { id: 'u8', titol: 'Bases de dades no relacionals', teoria: [], activitats: [] }
  ]
};

// Un element és accessible només si ho estan ell, el seu subapartat i el seu apartat.
self.CURS_OBERT = function (obert, apartat, sub, element) {
  if (!obert || !obert[apartat]) return false;
  if (sub && !obert[apartat + '/' + sub]) return false;
  if (element && !obert[apartat + '/' + sub + '/' + element]) return false;
  return true;
};
